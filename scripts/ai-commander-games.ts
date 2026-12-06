/**
 * Four-player Commander games, computer against computer, with the built-in precon decks (packages/client/src/game/precons.generated.json). Writes one log
 * per game (each turn starts with every board and hand) and summary.txt: the result, turns, real time, how often each commander was cast, commander damage
 * dealt, who attacked whom, players knocked out (by whom and how), the slowest decision and rejected actions.
 *   npx tsx scripts/ai-commander-games.ts [--games N] [--out DIR] [--seed PREFIX] [--decks id,id,...] [--turns N]     (input: .cache/scryfall)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CardDatabase } from '../packages/cards/src/database';
import { applyAction, commanderOptions, compileCard, createGame, viewFor, type Action, type CardDef, type GameConfig, type GameState } from '../packages/engine/src/index';
import { AI_STOPS, chooseAction } from '../packages/ai/src/index';

interface Precon { id: string; name: string; set: string; colors: string; commander: [number, string][]; main: [number, string][] }

const DEFAULT_DECKS = [
  'precon:calling-all-angels-fdc', 'precon:keen-engineering-fdc', 'precon:reign-of-dragons-fdc', 'precon:tramplesaurus-rex-fdc', 'precon:wretched-ranks-fdc',
];

function arg(name: string, def: string): string { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1]! : def; }

async function main(): Promise<void> {
  const games = Number(arg('--games', '20'));
  const out = arg('--out', '.cache/ai-commander-games');
  const maxTurns = Number(arg('--turns', '80'));
  const prefix = arg('--seed', 'cg');
  mkdirSync(out, { recursive: true });
  const all = (JSON.parse(readFileSync('packages/client/src/game/precons.generated.json', 'utf8')) as { decks: Precon[] }).decks;
  const pick = arg('--decks', '');
  const ids = pick ? pick.split(',') : DEFAULT_DECKS;
  const decks = ids.map((id) => { const d = all.find((x) => x.id === id || x.id === `precon:${id}`); if (!d) throw new Error(`no precon ${id}`); return d; });
  const db = await CardDatabase.open();
  const defs = new Map<string, CardDef>();
  const notFull: string[] = [];
  for (const deck of decks) for (const [, n] of [...deck.commander, ...deck.main]) {
    if (defs.has(n)) continue;
    const c = db.lookup(n);
    if (!c) { console.log(`MISSING ${deck.name}: ${n}`); continue; }
    const d = compileCard(c);
    if (d.automation.level !== 'full') notFull.push(`${deck.name}: ${n} (${d.automation.level})`);
    defs.set(n, d);
  }
  if (notFull.length) console.log(`not full:\n  ${notFull.join('\n  ')}`);
  const defList = [...new Map([...defs.values()].map((d) => [d.id, d])).values()];
  const summary: string[] = [];
  for (let g = 0; g < games; g++) {
    const seats = [0, 1, 2, 3].map((k) => decks[(g + k * (1 + Math.floor(g / decks.length))) % decks.length]!);
    // four different decks when there are enough
    const used = new Set<string>();
    for (let k = 0; k < 4; k++) { let j = 0; while (used.has(seats[k]!.id) && j < decks.length) { seats[k] = decks[(decks.indexOf(seats[k]!) + 1) % decks.length]!; j++; } used.add(seats[k]!.id); }
    const cfg: GameConfig = {
      seed: `${prefix}-${g}`,
      players: seats.map((d) => ({
        name: d.name, stops: AI_STOPS,
        deck: d.main.flatMap(([c, n]) => Array<string>(c).fill(defs.get(n)?.id ?? n)),
        commanders: d.commander.map(([, n]) => defs.get(n)!.id),
      })),
      defs: defList,
      options: { commander: commanderOptions('commander'), multiplayer: { variant: 'freeForAll', attack: 'multiple' } },
    };
    let s: GameState = createGame(cfg);
    const nm = (st: GameState, id: string) => st.defs[st.objects[id]!.defId]?.name ?? id;
    const snap = (st: GameState) => st.players.map((p) => {
      const mine = st.zones.battlefield.filter((id) => st.objects[id]!.controller === p.id);
      const cd = Object.entries((p as any).commanderDamage ?? {}).map(([k, v]) => `${k}:${JSON.stringify(v)}`).join(' ');
      return `  ${p.id} ${p.name}${p.hasLost ? ' OUT' : ''} life ${p.life} hand ${st.zones.hand[p.id]!.length} lib ${st.zones.library[p.id]!.length} casts ${(p.commanders ?? []).map((c) => c.casts).join('/')} ${cd}\n     bf: ${mine.map((id) => nm(st, id) + (st.objects[id]!.tapped ? '(T)' : '')).join(', ')}\n     hand: ${st.zones.hand[p.id]!.map((id) => nm(st, id)).join(', ')}`;
    }).join('\n');
    const lines: string[] = [];
    const times: number[] = [];
    let rejected = 0, lastTurn = 0, logSeen = 0;
    const attacks: Record<string, Record<string, number>> = {};
    const cmdAttacks: Record<string, number> = {};
    const outs: string[] = [];
    const t0 = performance.now();
    let threw = '';
    for (let k = 0; k < 60000 && !s.result; k++) {
      if (s.turn.number !== lastTurn) {
        lastTurn = s.turn.number;
        lines.push(`=== TURN ${s.turn.number} (${s.turn.activePlayer}) ===`, snap(s));
        if (s.turn.number > maxTurns) break;
      }
      const d = s.pending!;
      const view = viewFor(s, d.player);
      const a0 = performance.now();
      let act: Action;
      try { act = chooseAction(view, view.pending!, `c${g}-${d.player}`); } catch (e) { threw = (e as Error).message; lines.push(`!! AI THREW ${threw}`); break; }
      const ms = performance.now() - a0;
      times.push(ms);
      if (ms > 1000) lines.push(`!! SLOW ${ms.toFixed(0)}ms on ${d.kind}`);
      if (act.type === 'answer' && (act as any).answer?.kind === 'declareAttackers') {
        const cmdCards = new Set(s.players.flatMap((p) => (p.commanders ?? []).map((c) => c.card)));
        for (const at of (act as any).answer.attacks as { attacker: string; defender: string }[]) {
          const def = s.objects[at.defender] ? s.objects[at.defender]!.controller : at.defender;
          (attacks[d.player] ??= {})[def] = ((attacks[d.player] ??= {})[def] ?? 0) + 1;
          if (cmdCards.has(s.objects[at.attacker]!.cardId)) cmdAttacks[d.player] = (cmdAttacks[d.player] ?? 0) + 1;
        }
        lines.push(`  >> ${d.player} attacks: ${((act as any).answer.attacks as { attacker: string; defender: string }[]).map((x) => `${nm(s, x.attacker)}->${x.defender}`).join(', ') || 'none'}`);
      }
      const before = s.players.map((p) => p.hasLost);
      const r = applyAction(s, act);
      if (r.error) {
        rejected++; lines.push(`!! REJECTED ${JSON.stringify(act).slice(0, 300)}: ${r.error.message}`); if (rejected > 30) break;
        const p = applyAction(s, d.cancellable ? { type: 'cancel', player: d.player } : { type: 'pass', player: d.player }); if (!p.error) s = p.state; continue;
      }
      s = r.state;
      for (; logSeen < s.log.length; logSeen++) { const e = s.log[logSeen]!; lines.push(`  [${e.turn}] ${e.text}`); }
      s.players.forEach((p, i) => { if (p.hasLost && !before[i]) outs.push(`${p.id} turn ${s.turn.number} (life ${p.life})`); });
    }
    const secs = (performance.now() - t0) / 1000;
    lines.push('=== END ===', snap(s), `result: ${JSON.stringify(s.result)}`);
    const casts = s.players.map((p) => `${p.id}=${(p.commanders ?? []).map((c) => c.casts).join('/')}`).join(' ');
    const atk = Object.entries(attacks).map(([p, m]) => `${p}->{${Object.entries(m).map(([q, n]) => `${q}:${n}`).join(',')}}`).join(' ');
    const res = s.result ? `winner ${(s.result as any).winner ?? '-'} (${(s.result as any).reason})` : threw ? `AI THREW: ${threw}` : `NO RESULT (stopped at turn ${s.turn.number})`;
    const line = `game ${g}: ${seats.map((d, i) => `p${i + 1} ${d.commander.map((c) => c[1]).join('+')}`).join(' | ')}\n   ${res}; turn ${s.turn.number} (round ${Math.ceil(s.turn.number / 4)}); ${secs.toFixed(0)}s; decisions ${times.length}, max ${Math.max(...times).toFixed(0)}ms; rejected ${rejected}\n   commander casts ${casts}; commander attacks ${JSON.stringify(cmdAttacks)}\n   attacks ${atk}\n   out: ${outs.join('; ')}`;
    summary.push(line);
    console.log(line);
    writeFileSync(`${out}/game-${String(g).padStart(2, '0')}.log`, lines.join('\n'));
    writeFileSync(`${out}/summary.txt`, summary.join('\n'));
  }
}
void main();
