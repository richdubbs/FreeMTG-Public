/**
 * Computer-vs-computer soak run that looks for crashes, freezes and endless loops. The parent splits the games over child processes and kills a child
 * whose game makes no move for `--hang` seconds (a freeze inside one decision or one engine step); the child records a game that throws (a stack
 * overflow included), and a game that loops (more than `--turn-moves` moves in one turn, or the same position seen `--repeat` times in one turn).
 * Game kinds, by game number: 0 two-player ready-made 60-card decks, 1 two-player random 60-card decks (two colors, full cards, mana value 1-5),
 * 2 two-player Commander precons, 3 four-player Commander precons.
 *   npx tsx scripts/ai-crash-hunt.ts [--games N] [--from K] [--jobs J] [--hang S] [--seed P] [--kinds 0,1,2,3] [--out DIR]
 * Each problem is written to DIR/problems.jsonl with its game number, seed, decks, turn, move and the error; `--from K --games 1` reruns one game.
 */
import { fork } from 'node:child_process';
import { createReadStream, mkdirSync, readFileSync, appendFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { CardDatabase } from '../packages/cards/src/database';
import {
  applyAction, commanderOptions, compileCard, createGame, decidingPlayer, randomInt, seedRng, viewFor, type Action, type CardDef, type GameConfig, type GameState,
  type OracleCard, type RngState,
} from '../packages/engine/src/index';
import { AI_STOPS, chooseAction } from '../packages/ai/src/index';

const argv = process.argv.slice(2);
const arg = (name: string, def: string): string => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1]! : def; };
const OUT = arg('--out', '.cache/ai-crash-hunt');
const SEED = arg('--seed', 'hunt');
const HANG_S = Number(arg('--hang', '20'));
const TURN_MOVES = Number(arg('--turn-moves', '1500'));
const REPEAT = Number(arg('--repeat', '40'));
const MAX_TURNS = Number(arg('--max-turns', '60'));
const KINDS = arg('--kinds', '0,1,2,3').split(',').map(Number);

interface Spec { game: number; kind: number; seed: string; players: { name: string; deck: string[]; commanders?: string[] }[] }
type Msg =
  | { t: 'start'; game: number; desc: string }
  | { t: 'move'; game: number; turn: number; move: number; last: string }
  | { t: 'problem'; game: number; what: string; turn: number; move: number; error: string; last: string; desc: string }
  | { t: 'end'; game: number; desc: string; result: string; turns: number; moves: number; maxMs: number; slow: string }
  | { t: 'done' };

// ---------- deck choice (deterministic from the game number) ----------
type Row = [number, string][];
const here = fileURLToPath(new URL('.', import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(`${here}../${p}`, 'utf8'));
const expand = (rows: Row): string[] => rows.flatMap(([n, c]) => Array<string>(n).fill(c));

async function randomPool(): Promise<string[]> {
  const names: string[] = [];
  const rl = createInterface({ input: createReadStream(`${here}../.cache/scryfall/cards.jsonl`) });
  for await (const line of rl) {
    if (!line.trim()) continue;
    const c = JSON.parse(line) as OracleCard & { legalities?: Record<string, string> };
    if (c.layout !== 'normal' || /\bLand\b/.test(c.type_line ?? '') || !c.mana_cost || /\{X\}/.test(c.mana_cost)) continue;
    if ((c.cmc ?? 0) < 1 || (c.cmc ?? 0) > 5) continue;
    if (c.legalities && !Object.values(c.legalities).some((v) => v === 'legal')) continue;
    names.push(c.name);
  }
  return names;
}

function sample<T>(rng: RngState, xs: readonly T[], n: number): T[] {
  const a = [...xs];
  const k = Math.min(n, a.length);
  for (let i = 0; i < k; i++) { const j = i + randomInt(rng, a.length - i); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a.slice(0, k);
}

const BASIC: Record<string, string> = { W: 'Plains', U: 'Island', B: 'Swamp', R: 'Mountain', G: 'Forest' };

function specFor(game: number, db: CardDatabase, pool: () => Promise<string[]>, ready: Row[], precons: { name: string; commander: Row; main: Row }[]): Promise<Spec> | Spec {
  const kind = KINDS[game % KINDS.length]!;
  const seed = `${SEED}-${game}`;
  const rng = seedRng(seed);
  if (kind === 0) {
    const pick = sample(rng, ready.map((_, i) => i), 2);
    return { game, kind, seed, players: pick.map((i, k) => ({ name: `R${k}:${i}`, deck: expand(ready[i]!) })) };
  }
  if (kind === 1) {
    return pool().then((names) => {
      const players = [0, 1].map((k) => {
        const colors = sample(rng, ['W', 'U', 'B', 'R', 'G'], 2);
        const fits = names.filter((n) => { const c = db.lookup(n); return !!c && (c.colors ?? []).length > 0 && (c.colors ?? []).every((x) => colors.includes(x)); });
        const spells: string[] = [];
        for (const n of sample(rng, fits, 200)) {
          if (spells.length >= 36) break;
          const d = compileCard(db.lookup(n)!);
          if (d.automation.level !== 'full') continue;
          spells.push(n, n);
        }
        return { name: `X${k}:${colors.join('')}`, deck: [...spells.slice(0, 36), ...Array<string>(12).fill(BASIC[colors[0]!]!), ...Array<string>(12).fill(BASIC[colors[1]!]!)] };
      });
      return { game, kind, seed, players };
    });
  }
  const n = kind === 2 ? 2 : 4;
  const pick = sample(rng, precons.map((_, i) => i), n);
  return { game, kind, seed, players: pick.map((i, k) => ({ name: `C${k}:${precons[i]!.name}`, deck: expand(precons[i]!.main), commanders: expand(precons[i]!.commander) })) };
}

/** The error and its stack frames, with a repeating run of frames (a recursion) shown once with its count. */
function stackOf(e: unknown): string {
  const lines = String((e as Error).stack ?? e).split('\n');
  const head = lines.filter((l) => !l.startsWith('    at ')).join(' ');
  const frames = lines.filter((l) => l.startsWith('    at ')).map((l) => l.trim().slice(3).replace(/\(?\/home\/user\/digidice-freemtg\//, '(').replace(/:\d+\)?$/, ')'));
  const out: string[] = [];
  for (let i = 0; i < frames.length;) {
    let done = false;
    for (let len = 1; len <= 12 && !done; len++) {
      let reps = 1;
      while (frames.slice(i + reps * len, i + (reps + 1) * len).join() === frames.slice(i, i + len).join() && i + (reps + 1) * len <= frames.length) reps++;
      if (reps >= 3) { out.push(`[${reps}x] ${frames.slice(i, i + len).join(' <- ')}`); i += reps * len; done = true; }
    }
    if (!done) { out.push(frames[i]!); i++; }
  }
  return `${head}\n  ${out.slice(0, 60).join('\n  ')}`;
}

// ---------- one game ----------
function play(spec: Spec, db: CardDatabase, send: (m: Msg) => void): void {
  const defs = new Map<string, CardDef>();
  const id = (n: string): string | undefined => {
    if (!defs.has(n)) { const c = db.lookup(n); if (!c) return undefined; defs.set(n, compileCard(c)); }
    return defs.get(n)!.id;
  };
  const players = spec.players.map((p, i) => ({
    name: p.name, stops: AI_STOPS,
    deck: p.deck.map(id).filter((x): x is string => !!x),
    ...(p.commanders ? { commanders: p.commanders.map(id).filter((x): x is string => !!x) } : {}),
  }));
  const commander = spec.kind >= 2;
  const cfg: GameConfig = {
    seed: spec.seed, players, defs: [...new Map([...defs.values()].map((d) => [d.id, d])).values()],
    options: commander ? { commander: commanderOptions('commander'), ...(players.length > 2 ? { multiplayer: { variant: 'freeForAll', attack: 'multiple' } as const } : {}) } : {},
  };
  const desc = `game ${spec.game} kind ${spec.kind} seed ${spec.seed}: ${spec.players.map((p) => p.name).join(' v ')}`;
  send({ t: 'start', game: spec.game, desc });
  let s: GameState;
  try { s = createGame(cfg); } catch (e) { send({ t: 'problem', game: spec.game, what: 'setup', turn: 0, move: 0, error: String((e as Error).stack ?? e).slice(0, 1500), last: '', desc }); return; }
  let move = 0, turnMoves = 0, turn = 0, maxMs = 0, slow = '', last = '';
  let seen = new Map<string, number>();
  const recent: string[] = [];
  const name = (oid: string) => { const o = s.objects[oid]; return o ? (s as any).defs?.[o.defId]?.name ?? o.defId : oid; };
  const describe = (a: Action): string => {
    const x = a as any;
    return `${a.player} ${a.type}${x.objectId ? ' ' + name(x.objectId) : ''}${x.source ? ' ' + name(x.source) : ''}${x.cardId ? ' ' + name(x.cardId) : ''}${x.abilityIndex !== undefined ? '#' + x.abilityIndex : ''}${x.answer ? ' ' + JSON.stringify(x.answer).slice(0, 120) : ''}`;
  };
  while (!s.result) {
    if (s.turn.number !== turn) { turn = s.turn.number; turnMoves = 0; seen = new Map(); }
    if (turn > MAX_TURNS) break;
    const d = s.pending;
    if (!d) { send({ t: 'problem', game: spec.game, what: 'no decision', turn, move, error: 'no pending decision and no result', last, desc }); return; }
    if (process.env.HUNT_DUMP_MOVE && Number(process.env.HUNT_DUMP_MOVE) === move) writeFileSync(`${process.env.HUNT_DUMP}.at${move}`, JSON.stringify({ state: s }));
    let a: Action;
    const t0 = performance.now();
    try { const who = decidingPlayer(d); const v = viewFor(s, who); a = chooseAction(v, v.pending!, `${spec.seed}-${who}`); } catch (e) {
      send({ t: 'problem', game: spec.game, what: `computer threw (${d.kind})`, turn, move, error: stackOf(e), last, desc }); return;
    }
    const ms = performance.now() - t0;
    if (ms > maxMs) { maxMs = ms; slow = `${d.kind} turn ${turn} move ${move}`; }
    if (ms > Number(arg('--slow', '3000'))) send({ t: 'problem', game: spec.game, what: `slow decision ${Math.round(ms)} ms (${d.kind})`, turn, move, error: `chose ${describe(a)}; board of ${d.player}: ${s.zones.battlefield.filter((b) => s.objects[b]!.controller === d.player).map(name).join(', ')}`, last, desc });
    let r;
    try { r = applyAction(s, a); } catch (e) {
      send({ t: 'problem', game: spec.game, what: `engine threw on ${describe(a)}`, turn, move, error: stackOf(e), last, desc }); return;
    }
    if (r.error) {
      if (process.env.HUNT_DUMP) writeFileSync(process.env.HUNT_DUMP, JSON.stringify({ state: s, action: a }));
      send({ t: 'problem', game: spec.game, what: 'rejected', turn, move, error: `${describe(a)}: ${r.error.message}\n  action ${JSON.stringify(a)}\n  pending ${JSON.stringify(d).slice(0, 1500)}`, last, desc });
      const p = d.cancellable ? { type: 'cancel', player: d.player } as Action : { type: 'pass', player: d.player } as Action;
      const q = applyAction(s, p);
      if (q.error) return;
      s = q.state;
    } else s = r.state;
    last = describe(a);
    recent.push(`${s.turn.step} ${last}`); if (recent.length > 24) recent.shift();
    move++; turnMoves++;
    send({ t: 'move', game: spec.game, turn, move, last });
    if (turnMoves > TURN_MOVES) { send({ t: 'problem', game: spec.game, what: 'loop (moves in one turn)', turn, move, error: `${turnMoves} moves in turn ${turn}; last moves:\n    ${recent.join('\n    ')}`, last, desc }); return; }
    const key = JSON.stringify([(s.turn as any).step, s.zones.stack.length, s.players.map((p) => [p.life, p.manaPool.length]), s.zones.battlefield.map((b) => [b, s.objects[b]!.tapped]), Object.values(s.zones.hand).map((h) => h.length), s.pending?.kind, s.pending?.player]);
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    if (n >= REPEAT) { send({ t: 'problem', game: spec.game, what: 'loop (same position)', turn, move, error: `same position ${n} times in turn ${turn}; last moves:\n    ${recent.join('\n    ')}`, last, desc }); return; }
  }
  send({ t: 'end', game: spec.game, desc, result: s.result ? `${s.result.winner ?? 'draw'} (${s.result.reason})` : `unfinished after turn ${MAX_TURNS}`, turns: s.turn.number, moves: move, maxMs: Math.round(maxMs), slow });
}

async function child(games: number[]): Promise<void> {
  Error.stackTraceLimit = 400;
  const db = await CardDatabase.open();
  let poolP: Promise<string[]> | undefined;
  const pool = () => (poolP ??= randomPool());
  const ready = (json('packages/client/src/game/curatedDecks.generated.json').decks as { main: Row; commander: Row }[])
    .filter((d) => d.commander.length === 0 && d.main.reduce((a, [n]) => a + n, 0) >= 60).map((d) => d.main);
  // the archetype decks of scripts/ai-full-games.ts, read from its source (importing it would run its games)
  const src = readFileSync(`${here}ai-full-games.ts`, 'utf8');
  for (const m of src.slice(src.indexOf('export const DECKS'), src.indexOf('};', src.indexOf('export const DECKS'))).matchAll(/\w+: \[([\s\S]*?)\]\],/g)) {
    ready.push([...m[1]!.matchAll(/\[(\d+), (?:'((?:[^'\\]|\\.)*)'|"([^"]*)")\]/g)].map((x) => [Number(x[1]), (x[2] ?? x[3])!.replace(/\\'/g, "'")] as [number, string]));
  }
  if (argv.includes('--ready-limit')) ready.length = Number(arg('--ready-limit', '3'));
  const precons = [...json('packages/client/src/game/precons.generated.json').decks,
    ...(json('packages/client/src/game/curatedDecks.generated.json').decks as { name: string; commander: Row; main: Row }[]).filter((d) => d.commander.length > 0)];
  const send = (m: Msg) => (process.send ? process.send(m) : (m.t !== "move" || process.env.HUNT_MOVES) && console.log(JSON.stringify(m)));
  for (const g of games) play(await specFor(g, db, pool, ready, precons), db, send);
  send({ t: 'done' });
}

// ---------- parent ----------
function parent(): void {
  const total = Number(arg('--games', '40'));
  const from = Number(arg('--from', '0'));
  const jobs = Number(arg('--jobs', '3'));
  mkdirSync(OUT, { recursive: true });
  const queue = Array.from({ length: total }, (_, i) => from + i);
  const summary: string[] = [];
  const problem = (p: object) => { appendFileSync(`${OUT}/problems.jsonl`, JSON.stringify(p) + '\n'); console.log('PROBLEM', JSON.stringify(p).slice(0, 600)); };
  let running = 0;
  const launch = () => {
    while (running < jobs && queue.length > 0) {
      const batch = queue.splice(0, 1);
      running++;
      const cp = fork(fileURLToPath(import.meta.url), ['--child', batch.join(','), ...argv], { execArgv: ['--import', 'tsx', '--max-old-space-size=4000'] });
      let lastMove = Date.now(), current = batch[0]!, desc = '', lastInfo = '';
      const timer = setInterval(() => {
        if (Date.now() - lastMove > HANG_S * 1000) {
          problem({ game: current, what: `freeze (no move in ${HANG_S} s)`, desc, after: lastInfo });
          cp.kill('SIGKILL');
        }
      }, 1000);
      cp.on('message', (m: Msg) => {
        lastMove = Date.now();
        if (m.t === 'start') { current = m.game; desc = m.desc; lastInfo = 'start'; }
        else if (m.t === 'move') lastInfo = `turn ${m.turn} move ${m.move}: ${m.last}`;
        else if (m.t === 'problem') problem(m);
        else if (m.t === 'end') { const l = `${m.desc} -> ${m.result}, turn ${m.turns}, moves ${m.moves}, slowest ${m.maxMs} ms (${m.slow})`; summary.push(l); console.log(l); }
      });
      cp.on('exit', (code) => {
        clearInterval(timer);
        if (code && code !== 0) problem({ game: current, what: `child exited ${code}`, desc, after: lastInfo });
        running--;
        writeFileSync(`${OUT}/summary.txt`, summary.sort().join('\n'));
        launch();
      });
    }
  };
  launch();
}

const ci = argv.indexOf('--child');
if (ci >= 0) void child(argv[ci + 1]!.split(',').map(Number)).then(() => process.exit(0));
else parent();
