/**
 * Computer-vs-computer whole games with the app's built-in decks (the practice decks, the built-in Commander decks and the curated decks): two-player
 * games between the 60-card decks and four-player Commander games. Writes one log per game (each turn starts with every board and hand, creatures with
 * power/toughness) and summary.txt (result, slowest decision, rejected actions, turns ended with lands open and a castable spell in hand).
 *   npx tsx scripts/ai-sample-games.ts [--games2 N] [--games4 N] [--out DIR] [--seed PREFIX] [--only 2-0,4-3]     (input: .cache/scryfall)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CardDatabase } from '../packages/cards/src/database';
import { manaValue } from '../packages/engine/src/types/mana';
import {
  applyAction, commanderOptions, compileCard, createGame, viewFor, type Action, type CardDef, type GameConfig, type GameState,
} from '../packages/engine/src/index';
import { AI_STOPS, chooseAction } from '../packages/ai/src/index';
import { PRACTICE_DECKS } from '../packages/client/src/game/practiceDecks';

interface Deck { name: string; commander: string[]; main: string[] }

function arg(name: string, def: string): string { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1]! : def; }

function decks(): { two: Deck[]; four: Deck[] } {
  const flat = (rows: readonly { count: number; name: string }[] | undefined) => (rows ?? []).flatMap((r) => Array<string>(r.count).fill(r.name));
  const all: (Deck & { format: string })[] = PRACTICE_DECKS.map((d) => ({ name: d.name, format: d.format, commander: flat(d.deck.commander), main: flat(d.deck.main) }));
  const cur = JSON.parse(readFileSync('packages/client/src/game/curatedDecks.generated.json', 'utf8')).decks as
    { name: string; format: string; role?: string; commander: [number, string][]; main: [number, string][] }[];
  const seen = new Set<string>();
  for (const r of cur) {
    const name = r.role ? `${r.name} [${r.role}]` : r.name;
    if (seen.has(name)) continue;
    seen.add(name);
    const f = (rows: [number, string][]) => rows.flatMap(([c, n]) => Array<string>(c).fill(n));
    all.push({ name, format: r.format, commander: f(r.commander), main: f(r.main) });
  }
  return { two: all.filter((d) => d.format !== 'commander'), four: all.filter((d) => d.format === 'commander') };
}

async function main(): Promise<void> {
  Error.stackTraceLimit = 400;
  const out = arg('--out', '.cache/ai-sample-games');
  const n2 = Number(arg('--games2', '16')), n4 = Number(arg('--games4', '16'));
  const prefix = arg('--seed', 'sg');
  const only = arg('--only', '');
  mkdirSync(out, { recursive: true });
  const db = await CardDatabase.open();
  const defs = new Map<string, CardDef>();
  const notFull = new Map<string, string>();
  const defOf = (n: string): CardDef | undefined => {
    if (defs.has(n)) return defs.get(n);
    const c = db.lookup(n);
    if (!c) { console.log(`MISSING ${n}`); return undefined; }
    const d = compileCard(c);
    if (d.automation.level !== 'full') notFull.set(n, d.automation.level);
    defs.set(n, d);
    return d;
  };
  const { two, four } = decks();
  const summary: string[] = [];
  const plan: { key: string; ds: Deck[] }[] = [];
  for (let i = 0; i < n2; i++) plan.push({ key: `2-${i}`, ds: [two[i % two.length]!, two[(i + 1 + Math.floor(i / two.length)) % two.length]!] });
  for (let i = 0; i < n4; i++) plan.push({ key: `4-${i}`, ds: [0, 1, 2, 3].map((k) => four[(i * 4 + k * (1 + (i % 3))) % four.length]!) });
  for (const g of plan) {
    if (only && !only.split(',').includes(g.key)) continue;
    const pcs = g.ds.map((d, k) => {
      const ids = (names: string[]) => names.map((n) => defOf(n)?.id).filter((x): x is string => !!x);
      return { id: `p${k + 1}`, name: d.name, deck: ids(d.main), stops: AI_STOPS, ...(d.commander.length ? { commanders: ids(d.commander) } : {}) };
    });
    const cfg: GameConfig = {
      seed: `${prefix}-${g.key}`,
      players: pcs,
      defs: [...new Map([...defs.values()].map((d) => [d.id, d])).values()],
      options: g.ds.length > 2 ? { multiplayer: { variant: 'freeForAll', attack: 'multiple' }, commander: commanderOptions('commander') } : {},
    };
    let s: GameState;
    try { s = createGame(cfg); } catch (e) { console.log(`game ${g.key}: CREATE FAILED ${(e as Error).message}`); summary.push(`game ${g.key}: CREATE FAILED ${(e as Error).message}`); continue; }
    const name = (st: GameState, id: string) => st.defs[st.objects[id]!.defId]?.name ?? st.objects[id]!.defId;
    const times: { ms: number; kind: string; turn: number }[] = [];
    const lines: string[] = [];
    let rejected = 0;
    const snap = (st: GameState) => st.players.map((p) => {
      const mine = st.zones.battlefield.filter((id) => st.objects[id]!.controller === p.id).map((id) => {
        const o = st.objects[id]! as any;
        const d = st.defs[o.defId];
        const f = d?.faces[o.face ?? 0];
        const isLand = f?.types.includes('Land');
        const pt = f?.types.includes('Creature') && f.power != null ? ` ${f.power}/${f.toughness}` : '';
        return { land: isLand, t: `${name(st, id)}${pt}${o.tapped ? '(T)' : ''}` };
      });
      const lands = mine.filter((m) => m.land).map((m) => m.t), other = mine.filter((m) => !m.land).map((m) => m.t);
      return `  ${p.id} ${p.name}${p.hasLost ? ' LOST' : ''} life ${p.life} hand ${st.zones.hand[p.id]!.length} lib ${st.zones.library[p.id]!.length} gy ${st.zones.graveyard[p.id]!.length}\n     lands(${lands.length}): ${lands.join(', ')}\n     perms: ${other.join(', ')}\n     hand: ${st.zones.hand[p.id]!.map((id) => name(st, id)).join(', ')}`;
    }).join('\n');
    let logSeen = 0, lastTurn = 0, prevActive = s.turn.activePlayer, prev = s;
    const idle: string[] = [];
    const t0g = performance.now();
    for (let k = 0; k < 40000 && !s.result; k++) {
      if (s.turn.number !== lastTurn) {
        if (lastTurn > 0) {
          const ap = prevActive;
          const untapped = s.zones.battlefield.filter((id) => { const o = s.objects[id]!; return o.controller === ap && !o.tapped && s.defs[o.defId]?.faces[0]!.types.includes('Land'); }).length;
          const slow = (d: CardDef) => !d.faces[0]!.types.includes('Instant') && !d.faces[0]!.keywords.some((k) => /flash/i.test(k));
          const castable = s.zones.hand[ap]!.map((id) => s.defs[s.objects[id]!.defId]).filter((d): d is CardDef => !!d && slow(d) && !d.faces[0]!.types.includes('Land') && d.faces[0]!.manaCost != null && manaValue(d.faces[0]!.manaCost) <= untapped && manaValue(d.faces[0]!.manaCost) > 0);
          if (castable.length > 0 && untapped >= 2) idle.push(`turn ${lastTurn} ${ap}: ${untapped} lands open, could cast ${castable.map((d) => d.name).join(', ')}`);
          const pl = prev.players.find((p) => p.id === ap)!;
          const landInHand = prev.zones.hand[ap]!.some((id) => prev.defs[prev.objects[id]!.defId]?.faces[0]!.types.includes('Land'));
          if (pl.landsPlayedThisTurn === 0 && landInHand && !pl.hasLost) idle.push(`turn ${lastTurn} ${ap}: NO LAND PLAYED with a land in hand`);
        }
        prevActive = s.turn.activePlayer;
        lastTurn = s.turn.number;
        lines.push(`=== TURN ${s.turn.number} (${s.turn.activePlayer}) ===`, snap(s));
      }
      if (performance.now() - t0g > 240000) { lines.push('!! GAME TIME LIMIT'); break; }
      const d = s.pending;
      if (!d) { lines.push('!! NO PENDING DECISION'); break; }
      const view = viewFor(s, d.player);
      const t0 = performance.now();
      let act: Action;
      try { act = chooseAction(view, view.pending!, `s${g.key}-${d.player}`); } catch (e) { lines.push(`!! AI THREW ${(e as Error).stack?.split("\n").slice(0, 400).filter((l, i, a) => a.indexOf(l) === i).join("\n")}`); break; }
      const ms = performance.now() - t0;
      times.push({ ms, kind: d.kind, turn: s.turn.number });
      if (ms > 1000) lines.push(`!! SLOW ${ms.toFixed(0)}ms on ${d.kind}`);
      let r;
      try { r = applyAction(s, act); } catch (e) { lines.push(`!! ENGINE THREW ${(e as Error).stack?.split("\n").slice(0, 400).filter((l, i, a) => a.indexOf(l) === i).join("\n")} on ${JSON.stringify(act).slice(0, 200)}`); break; }
      if (r.error) {
        rejected++;
        lines.push(`!! REJECTED ${JSON.stringify(act).slice(0, 200)}: ${r.error.message}`);
        if (rejected > 30) break;
        const p = applyAction(s, d.cancellable ? { type: 'cancel', player: d.player } : { type: 'pass', player: d.player });
        if (!p.error) s = p.state;
        continue;
      }
      prev = s;
      s = r.state;
      for (; logSeen < s.log.length; logSeen++) { const e = s.log[logSeen]!; lines.push(`  [${e.turn}] ${e.text}`); }
    }
    lines.push('=== END ===', snap(s), `result: ${JSON.stringify(s.result)}`);
    const max = times.length ? Math.max(...times.map((t) => t.ms)) : 0;
    const sumLine = `game ${g.key}: ${g.ds.map((d) => d.name).join(' | ')}: ${s.result ? `winner ${JSON.stringify(s.result.winner ?? s.result)} (${(s.result as any).reason})` : 'NO RESULT'} turn ${s.turn.number}, decisions ${times.length}, max ${max.toFixed(0)}ms, rejected ${rejected}, ${((performance.now() - t0g) / 1000).toFixed(0)}s`;
    summary.push(sumLine, ...idle.map((x) => '   idle ' + x));
    console.log(sumLine);
    writeFileSync(`${out}/game-${g.key}.log`, lines.join('\n'));
    writeFileSync(`${out}/summary.txt`, summary.join('\n') + `\n\nnot full: ${[...notFull].map(([n, l]) => `${n} (${l})`).join(', ')}\n`);
  }
}
void main();
