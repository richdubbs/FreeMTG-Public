/**
 * Four-player Commander games between the built-in Commander decks that hold Signets or other mana rocks, computer players in every seat. One game per
 * process run; prints a result line. A move that throws (a stack overflow included) is recorded with the decision index, and the state before it is written.
 *   npx tsx scripts/signet-games.ts --game N [--out DIR] [--stop-at K] [--first <deck name start>] [--decks a,b,c,d]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CardDatabase } from '../packages/cards/src/database';
import { applyAction, commanderOptions, compileCard, createGame, viewFor, type Action, type CardDef, type GameConfig, type GameState } from '../packages/engine/src/index';
import { AI_STOPS, chooseAction } from '../packages/ai/src/index';

interface Deck { name: string; format: string; commander: [number, string][]; main: [number, string][] }

function arg(name: string, def: string): string { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1]! : def; }

async function main(): Promise<void> {
  const g = Number(arg('--game', '0'));
  const out = arg('--out', '.cache/signet-games');
  const stopAt = Number(arg('--stop-at', '-1'));
  const moveLimit = Number(arg('--move-ms', '20000'));
  mkdirSync(out, { recursive: true });
  const all = (JSON.parse(readFileSync('packages/client/src/game/curatedDecks.generated.json', 'utf8')) as { decks: Deck[] }).decks
    .filter((d) => d.format === 'commander' && d.main.some(([, n]) => /Signet$/.test(n) && n !== 'Arcane Signet'));
  // rotate through the Signet decks; Izzet / Gruul Signet decks take a seat in every game
  const izGr = all.filter((d) => d.main.some(([, n]) => n === 'Izzet Signet' || n === 'Gruul Signet'));
  const first = arg('--first', '');
  const named = arg('--decks', '');
  const precons = (JSON.parse(readFileSync('packages/client/src/game/precons.generated.json', 'utf8')) as { decks: Deck[] }).decks;
  const byName = (n: string): Deck => all.find((d) => d.name.startsWith(n)) ?? precons.find((d) => d.name === n) ?? (() => { throw new Error(`no deck ${n}`); })();
  const seats = named ? named.split(',').map(byName) : [first ? all.find((d) => d.name.startsWith(first))! : izGr[g % izGr.length]!, all[(g * 3 + 1) % all.length]!, izGr[(g + 2) % izGr.length]!, all[(g * 5 + 7) % all.length]!];
  const db = await CardDatabase.open();
  const defs = new Map<string, CardDef>();
  const idOf = (n: string): string => {
    const hit = defs.get(n);
    if (hit) return hit.id;
    const c = db.lookup(n);
    if (!c) throw new Error(`missing card ${n}`);
    const d = compileCard(c);
    defs.set(n, d);
    return d.id;
  };
  const cfg: GameConfig = {
    seed: `sig-${g}`,
    players: seats.map((d, i) => ({
      name: `${i + 1}:${d.name}`,
      deck: d.main.flatMap(([c, n]) => Array<string>(c).fill(idOf(n))),
      commanders: d.commander.map(([, n]) => idOf(n)),
      stops: AI_STOPS,
    })),
    defs: [...new Map([...defs.values()].map((d) => [d.id, d])).values()],
    options: { commander: commanderOptions('commander'), multiplayer: { variant: 'freeForAll', attack: 'multiple' } },
  };
  let s: GameState = createGame(cfg);
  let rejected = 0;
  let max = 0;
  let k = 0;
  let stop = '';
  const lines: string[] = [];
  let logSeen = 0;
  for (; k < 20000 && !s.result; k++) {
    if (k === stopAt) { writeFileSync(`${out}/state-${g}-${k}.json`, JSON.stringify(s)); break; }
    const d = s.pending!;
    const t0 = performance.now();
    let act: Action;
    try {
      const view = viewFor(s, d.player);
      act = chooseAction(view, view.pending!, `s${g}-${d.player}-${k}`);
    } catch (e) {
      stop = `AI/VIEW THREW at decision ${k} (${d.kind} for ${d.player}, turn ${s.turn.number}): ${(e as Error).name}: ${(e as Error).message}`;
      writeFileSync(`${out}/state-${g}-${k}.json`, JSON.stringify(s));
      writeFileSync(`${out}/stack-${g}-${k}.txt`, String((e as Error).stack).slice(0, 20000));
      break;
    }
    let r;
    try { r = applyAction(s, act); } catch (e) {
      stop = `ENGINE THREW at decision ${k} (${d.kind} for ${d.player}, turn ${s.turn.number}) on ${JSON.stringify(act).slice(0, 200)}: ${(e as Error).name}: ${(e as Error).message}`;
      writeFileSync(`${out}/state-${g}-${k}.json`, JSON.stringify(s));
      writeFileSync(`${out}/action-${g}-${k}.json`, JSON.stringify(act));
      writeFileSync(`${out}/stack-${g}-${k}.txt`, String((e as Error).stack).slice(0, 20000));
      break;
    }
    const ms = performance.now() - t0;
    max = Math.max(max, ms);
    if (ms > moveLimit) { stop = `SLOW MOVE ${ms.toFixed(0)}ms at decision ${k} (${d.kind}, turn ${s.turn.number})`; writeFileSync(`${out}/state-${g}-${k}.json`, JSON.stringify(s)); break; }
    if (r.error) {
      rejected++;
      lines.push(`!! REJECTED ${JSON.stringify(act).slice(0, 200)}: ${r.error.message}`);
      if (rejected > 40) { stop = 'TOO MANY REJECTED'; break; }
      const p = applyAction(s, d.cancellable ? { type: 'cancel', player: d.player } : { type: 'pass', player: d.player });
      if (!p.error) s = p.state;
      continue;
    }
    s = r.state;
    for (; logSeen < s.log.length; logSeen++) { const e = s.log[logSeen]!; lines.push(`[${e.turn}] ${e.text}`); }
    if (k % 200 === 0) process.stderr.write(`g${g} k${k} t${s.turn.number}\n`);
  }
  const signetLines = lines.filter((l) => /Signet|Talisman|Mind Stone/.test(l)).length;
  const res = `game ${g}: ${seats.map((d) => d.name).join(' | ')} :: ${stop || (s.result ? `winner ${s.result.winner} (${s.result.reason})` : 'NO RESULT (cap)')} turn ${s.turn.number}, decisions ${k}, max ${max.toFixed(0)}ms, rejected ${rejected}, rock log lines ${signetLines}`;
  writeFileSync(`${out}/game-${g}.log`, [...lines, res].join('\n'));
  console.log(res);
}
void main();
