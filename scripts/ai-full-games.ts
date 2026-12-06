/**
 * Computer-vs-computer whole games with six archetype decks compiled from the card index (aggro, control, ramp, tokens, graveyard, midrange). Writes one
 * log per game (each turn starts with both boards and hands) and summary.txt: the result, the slowest decision, rejected actions, and each turn a player
 * ended with lands open and a spell in hand it could have paid for (a lead to read, not always a mistake: instants wait for the right moment).
 *   npx tsx scripts/ai-full-games.ts [--games N] [--out DIR] [--only i,j] [--seed PREFIX] [--decks a,b,...]     (input: .cache/scryfall)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { CardDatabase } from '../packages/cards/src/database';
import { manaValue } from '../packages/engine/src/types/mana';
import { applyAction, compileCard, createGame, viewFor, type Action, type CardDef, type GameConfig, type GameState } from '../packages/engine/src/index';
import { AI_STOPS, chooseAction } from '../packages/ai/src/index';

type D = [number, string][];
export const DECKS: Record<string, D> = {
  redAggro: [[22, 'Mountain'], [4, 'Monastery Swiftspear'], [4, 'Goblin Guide'], [4, 'Jackal Pup'], [4, 'Keldon Raider'], [4, 'Lightning Bolt'], [4, 'Shock'],
    [4, 'Searing Spear'], [4, 'Lava Axe'], [2, 'Hill Giant'], [4, 'Raging Goblin']],
  uwControl: [[12, 'Island'], [12, 'Plains'], [4, 'Counterspell'], [3, 'Cancel'], [3, 'Wrath of God'], [4, 'Swords to Plowshares'], [4, 'Divination'],
    [2, 'Think Twice'], [4, 'Serra Angel'], [3, 'Air Elemental'], [2, 'Opt'], [3, 'Pacifism'], [2, 'Day of Judgment'], [2, 'Sphinx of Jwar Isle']],
  greenRamp: [[22, 'Forest'], [4, 'Llanowar Elves'], [4, 'Elvish Mystic'], [4, 'Rampant Growth'], [3, 'Cultivate'], [3, "Kodama's Reach"], [4, 'Wood Elves'],
    [4, 'Craw Wurm'], [3, 'Colossal Dreadmaw'], [3, 'Pelakka Wurm'], [2, 'Gigantosaurus'], [4, 'Giant Growth']],
  whiteTokens: [[23, 'Plains'], [4, 'Raise the Alarm'], [4, 'Spectral Procession'], [3, 'Glorious Anthem'], [3, 'Intangible Virtue'], [3, 'Captain of the Watch'],
    [4, 'Thraben Inspector'], [4, 'Gather the Townsfolk'], [4, 'Benalish Marshal'], [4, 'Midnight Haunting'], [4, 'Dauntless Bodyguard']],
  bgGraveyard: [[12, 'Swamp'], [11, 'Forest'], [4, "Stitcher's Supplier"], [4, 'Satyr Wayfinder'], [3, 'Mulch'], [4, 'Gravedigger'], [3, 'Raise Dead'],
    [4, 'Golgari Grave-Troll'], [3, 'Gurmag Angler'], [3, 'Murderous Cut'], [3, 'Eternal Witness'], [3, 'Doom Blade'], [3, 'Deadbridge Goliath']],
  blackMidrange: [[24, 'Swamp'], [4, 'Typhoid Rats'], [4, 'Vampire Nighthawk'], [4, 'Gravedigger'], [4, 'Doom Blade'], [3, 'Murder'], [4, 'Sign in Blood'],
    [3, 'Mind Rot'], [4, 'Hypnotic Specter'], [3, 'Phyrexian Rager'], [3, 'Sengir Vampire']],
  urTempo: [[11, 'Island'], [11, 'Mountain'], [4, 'Counterspell'], [3, 'Mana Leak'], [4, 'Lightning Bolt'], [3, 'Shock'], [4, 'Keldon Raider'],
    [4, 'Prodigal Pyromancer'], [4, 'Air Elemental'], [4, 'Opt'], [2, 'Fireball'], [3, 'Lava Axe'], [3, 'Spectral Sailor']],
  gwMidrange: [[11, 'Forest'], [11, 'Plains'], [4, 'Llanowar Elves'], [4, 'Grizzly Bears'], [4, 'Watchwolf'], [4, 'Serra Angel'], [3, 'Pacifism'],
    [3, 'Swords to Plowshares'], [4, 'Giant Growth'], [4, 'Centaur Courser'], [4, 'Thraben Inspector'], [4, 'Vigilant Martyr']],
};

function arg(name: string, def: string): string { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1]! : def; }

async function main(): Promise<void> {
  const games = Number(arg('--games', '24'));
  const out = arg('--out', '.cache/ai-full-games');
  const only = arg('--only', '');
  mkdirSync(out, { recursive: true });
  const db = await CardDatabase.open();
  const defs = new Map<string, CardDef>();
  for (const [deck, list] of Object.entries(DECKS)) for (const [, n] of list) {
    if (defs.has(n)) continue;
    const c = db.lookup(n);
    if (!c) { console.log(`MISSING ${deck}: ${n}`); continue; }
    const d = compileCard(c);
    if (d.automation.level !== 'full') console.log(`NOT FULL ${deck}: ${n} (${d.automation.level})`);
    defs.set(n, d);
  }
  const pick = arg('--decks', '');
  const names = pick ? pick.split(',') : Object.keys(DECKS);
  const prefix = arg('--seed', 'fg');
  const summary: string[] = [];
  for (let i = 0; i < games; i++) {
    if (only && !only.split(',').includes(String(i))) continue;
    const a = names[i % names.length]!, b = names[(i + 1 + Math.floor(i / names.length)) % names.length]!;
    const deckOf = (k: string) => DECKS[k]!.flatMap(([c, n]) => Array<string>(c).fill(n));
    const cfg: GameConfig = {
      seed: `${prefix}-${i}`,
      players: [{ name: a, deck: deckOf(a), stops: AI_STOPS }, { name: b, deck: deckOf(b), stops: AI_STOPS }],
      defs: [...new Map([...defs.values()].map((d) => [d.id, d])).values()],
    };
    let s: GameState = createGame(cfg);
    const times: { ms: number; kind: string; turn: number }[] = [];
    const lines: string[] = [];
    let rejected = 0;
    const lastTurn = { n: 0 };
    const snap = (st: GameState) => {
      const bf = st.zones.battlefield.map((id) => st.objects[id]!);
      return st.players.map((p) => {
        const mine = bf.filter((o) => o.controller === p.id);
        const nm = (o: typeof mine[number]) => (st as any).defs?.[o.defId]?.name ?? (cfg.defs as CardDef[]).find((d) => d.id === o.defId)?.name ?? o.defId;
        return `  ${p.id} ${p.name} life ${p.life} hand ${st.zones.hand[p.id]!.length} lib ${st.zones.library[p.id]!.length} gy ${st.zones.graveyard[p.id]!.length} | ${mine.map((o) => nm(o) + (o.tapped ? '(T)' : '')).join(', ')}\n     hand: ${st.zones.hand[p.id]!.map((id) => nm(st.objects[id]!)).join(', ')}`;
      }).join('\n');
    };
    let logSeen = 0;
    let prevActive = s.turn.activePlayer;
    const idle: string[] = [];
    for (let k = 0; k < 6000 && !s.result; k++) {
      if (s.turn.number !== lastTurn.n) {
        if (lastTurn.n > 0) {
          const ap = prevActive;
          const defOf = (id: string) => (cfg.defs as CardDef[]).find((d) => d.id === s.objects[id]!.defId);
          const untapped = s.zones.battlefield.filter((id) => { const o = s.objects[id]!; return o.controller === ap && !o.tapped && defOf(id)?.faces[0]!.types.includes('Land'); }).length;
          const castable = s.zones.hand[ap]!.map(defOf).filter((d): d is CardDef => !!d && !d.faces[0]!.types.includes('Land') && manaValue(d.faces[0]!.manaCost) <= untapped);
          if (castable.length > 0) idle.push(`turn ${lastTurn.n} ${ap}: ${untapped} lands open, could cast ${castable.map((d) => d.name).join(', ')}`);
        }
        prevActive = s.turn.activePlayer;
        lastTurn.n = s.turn.number;
        lines.push(`=== TURN ${s.turn.number} (${s.turn.activePlayer}) ===`);
        lines.push(snap(s));
      }
      const d = s.pending!;
      const view = viewFor(s, d.player);
      const t0 = performance.now();
      let act: Action;
      try { act = chooseAction(view, view.pending!, `s${i}-${d.player}`); } catch (e) { lines.push(`!! AI THREW ${(e as Error).message}`); break; }
      const ms = performance.now() - t0;
      times.push({ ms, kind: d.kind, turn: s.turn.number });
      if (ms > 500) lines.push(`!! SLOW ${ms.toFixed(0)}ms on ${d.kind}`);
      const r = applyAction(s, act);
      if (r.error) { rejected++; lines.push(`!! REJECTED ${JSON.stringify(act).slice(0, 200)}: ${r.error.message}`); if (rejected > 30) break;
        const p = applyAction(s, d.cancellable ? { type: 'cancel', player: d.player } : { type: 'pass', player: d.player }); if (!p.error) s = p.state; continue; }
      s = r.state;
      for (; logSeen < s.log.length; logSeen++) { const e = s.log[logSeen]!; lines.push(`  [${e.turn}] ${e.text}`); }
    }
    lines.push('=== END ===', snap(s), `result: ${JSON.stringify(s.result)}`);
    const max = Math.max(...times.map((t) => t.ms));
    const sumLine = `game ${i}: ${a} vs ${b}: ${s.result ? `winner ${s.result.winner} (${s.result.reason})` : 'NO RESULT'} turn ${s.turn.number}, decisions ${times.length}, max ${max.toFixed(0)}ms, rejected ${rejected}`;
    summary.push(sumLine, ...idle.map((x) => '   idle ' + x));
    console.log(sumLine);
    writeFileSync(`${out}/game-${String(i).padStart(2, '0')}.log`, lines.join('\n'));
  }
  writeFileSync(`${out}/summary.txt`, summary.join('\n'));
}
void main();
