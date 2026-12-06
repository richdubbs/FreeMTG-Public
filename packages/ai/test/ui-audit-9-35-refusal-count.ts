/**
 * Counts the computer's answers the engine refuses in whole computer-against-computer games with choice-heavy decks (choose cards to keep or discard,
 * targets, damage to divide, modes, piles, sacrifices, costs). After a refusal the game goes on the way the app's computer does
 * (play/src/computer.ts#fallbacks, never an answer already refused). Test data only.
 */
import { readFileSync } from 'node:fs';
import { applyAction, compileCard, createGame, viewFor, type Action, type CardDef, type GameConfig, type GameState } from '@openmtg/engine';
import { compiledDefs, fixtureCardNames } from '../../engine/test/fixtures';
import { DECKS, TEST_STOPS, expand, type DeckList } from './decks';
import { chooseAction } from '../src/index';
import { RefusedAnswers, fallbacks } from '../../play/src/computer';

export const WB_KEEP: DeckList = [
  ['Plains', 12], ['Swamp', 12], ['Slaughter the Strong', 3], ["Council's Judgment", 2], ['Liliana of the Veil', 2], ['Collective Brutality', 2],
  ['Thoughtseize', 2], ['Duress', 2], ['Lingering Souls', 3], ['Village Rites', 2], ['Deadly Dispute', 2], ['Austere Command', 2], ['Hymn to Tourach', 2],
  ['Raise the Alarm', 3], ['Spectral Procession', 2], ['Smallpox', 1], ['Pox', 1], ['Diabolic Edict', 2], ['Chainer\'s Edict', 1], ["Liliana's Triumph", 1],
  ['Fleshbag Marauder', 2], ['Merciless Executioner', 2], ['Kitchen Finks', 2],
];
export const UR_DIVIDE: DeckList = [
  ['Island', 11], ['Mountain', 11], ['Fact or Fiction', 2], ['Brainstorm', 2], ['Ponder', 2], ['Preordain', 2], ['Impulse', 2], ['Mana Leak', 2],
  ['Remand', 1], ['Cryptic Command', 2], ['Forked Bolt', 2], ['Arc Lightning', 2], ['Fireball', 2], ['Electrolyze', 2], ['Fiery Confluence', 2],
  ["Kolaghan's Command", 2], ['Pyrokinesis', 2], ['Electrickery', 1], ['Mulldrifter', 2], ['Seasoned Pyromancer', 2], ['Faithless Looting', 1],
  ['Merfolk Looter', 2], ['Thrill of Possibility', 1], ['Lightning Axe', 1], ['Comet Storm', 1], ['Rolling Thunder', 1],
];
export const BG_GRAVE: DeckList = [
  ['Forest', 12], ['Swamp', 12], ['Cultivate', 2], ["Kodama's Reach", 2], ['Sakura-Tribe Elder', 3], ['Eternal Witness', 2], ['Grisly Salvage', 2],
  ['Mulch', 2], ['Satyr Wayfinder', 3], ['Oracle of Mul Daya', 1], ['Pick Your Poison', 2], ['Maelstrom Pulse', 2], ["Assassin's Trophy", 2],
  ['Pernicious Deed', 1], ['Toxic Deluge', 1], ['Ravenous Chupacabra', 2], ['Shriekmaw', 2], ['Thragtusk', 2], ['Exhume', 1], ['Dread Return', 1],
  ['Garruk Wildspeaker', 1], ['Tribute to Hunger', 2], ['Painful Truths', 1], ['Ancient Stirrings', 2], ['Harmonize', 1],
];
export const RW_BOARD: DeckList = [
  ['Plains', 12], ['Mountain', 12], ['Balance', 1], ['Settle the Wreckage', 1], ['Winds of Abandon', 2], ['Lightning Helix', 3], ['Path to Exile', 3],
  ['Prismatic Ending', 2], ['Unexpectedly Absent', 2], ['Blasphemous Act', 1], ['Bonfire of the Damned', 2], ["Chandra's Ignition", 1], ['Fumigate', 1],
  ['Tragic Arrogance', 1], ['Ajani Goldmane', 1], ["Elspeth, Sun's Champion", 1], ['Stoke the Flames', 2], ['Kitchen Finks', 3], ['Raise the Alarm', 3],
  ['Crush the Weak', 2], ['Slaughter the Strong', 2], ['Seasoned Pyromancer', 2],
];
export const UW_PILES: DeckList = [
  ['Island', 12], ['Plains', 12], ['Repeal', 2], ['Mystic Confluence', 1], ['Rite of Replication', 1], ['Careful Study', 2], ['Gifts Ungiven', 2],
  ['Unburial Rites', 1], ["Council's Judgment", 1], ['Spectral Procession', 2], ['Wrath of God', 1], ['Austere Command', 1], ['Mana Leak', 2],
  ['Fact or Fiction', 3], ['Mulldrifter', 3], ['Brainstorm', 2], ['Merfolk Looter', 2], ['Path to Exile', 2], ['Settle the Wreckage', 1], ['Impulse', 2],
  ['Raise the Alarm', 2], ['Kitchen Finks', 2], ['Balance', 1],
];
export const RG_X: DeckList = [
  ['Forest', 11], ['Mountain', 11], ['Fire // Ice', 2], ['Inferno Titan', 1], ['Fight with Fire', 1], ['Cone of Flame', 2], ['Conflagrate', 1], ['Fling', 2],
  ['Walking Ballista', 2], ['Endless One', 2], ['Primal Command', 1], ['Collected Company', 2], ['Chord of Calling', 1], ['Explore', 2], ['Scapeshift', 1],
  ['Sylvan Scrying', 1], ['Volcanic Fallout', 2], ["Kozilek's Return", 1], ['Bonecrusher Giant // Stomp', 2], ['Goblin Bombardment', 1], ['Wear // Tear', 2],
  ["Domri's Ambush", 2], ['Courser of Kruphix', 2], ['Llanowar Elves', 3], ['Mogg Fanatic', 2],
];
export const UB_GRAVE: DeckList = [
  ['Island', 11], ['Swamp', 11], ['Cabal Therapy', 2], ['Lost Legacy', 1], ['Epiphany at the Drownyard', 1], ['Sea Gate Oracle', 3], ['Augur of Bolas', 2],
  ['Animate Dead', 2], ['Living Death', 1], ['Rise from the Grave', 1], ["Stitcher's Supplier", 3], ['Bone Splinters', 2], ['Rite of Consumption', 1],
  ["Ashnod's Altar", 1], ['Phyrexian Altar', 1], ['Brazen Borrower // Petty Theft', 2], ['Commit // Memory', 1], ['Ghostly Flicker', 2], ['Surgical Extraction', 1],
  ['Gut Shot', 2], ['Dismember', 2], ['Pithing Needle', 1], ['Bring to Light', 1], ['Snapcaster Mage', 2],
];
export const W_X: DeckList = [
  ['Plains', 22], ['Martial Coup', 2], ['Secure the Wastes', 2], ['Hallowed Burial', 1], ['Chalice of the Void', 1], ['Walking Ballista', 2], ['Raise the Alarm', 3],
  ['Pithing Needle', 1], ["Ugin's Conjurant", 2], ['Endless One', 3], ['Kitchen Finks', 3], ['Slaughter the Strong', 2], ['Path to Exile', 2], ['Wrath of God', 1],
  ["Elspeth, Sun's Champion", 1], ['Grizzly Bears', 4], ['Council\'s Judgment', 2],
];
export const CHOICE_DECKS: readonly DeckList[] = process.env.DECKSET === '2' ? [RG_X, UB_GRAVE, W_X] : [WB_KEEP, UR_DIVIDE, BG_GRAVE, RW_BOARD, UW_PILES];
const ALL: readonly DeckList[] = [...CHOICE_DECKS, ...(process.env.DECKSET === '2' ? [WB_KEEP, UR_DIVIDE, RW_BOARD] : []), ...DECKS];

const FIXTURE = new Set(fixtureCardNames());
let LINES: string[] | undefined;
const CACHE = new Map<string, CardDef>();
function defOf(name: string): CardDef {
  const hit = CACHE.get(name);
  if (hit) return hit;
  let d: CardDef;
  if (FIXTURE.has(name)) d = compiledDefs([name])[0]!;
  else {
    LINES ??= readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
    const line = LINES.find((l) => l.includes(`"name":"${name}"`) && (JSON.parse(l) as { name: string }).name === name);
    if (!line) throw new Error(`no card ${name}`);
    d = compileCard(JSON.parse(line));
  }
  CACHE.set(name, d);
  return d;
}

export function choiceConfig(seed: string, a: DeckList, b: DeckList): GameConfig {
  const names = [...new Set([...a, ...b].map(([n]) => n))];
  return { seed, players: [{ name: 'One', deck: expand(a), stops: TEST_STOPS }, { name: 'Two', deck: expand(b), stops: TEST_STOPS }], defs: names.map(defOf), options: {} };
}

export interface Refusal { at: string; prompt: string; answer: string; error: string; repeat: boolean; turn: number }
export interface Played { state: GameState; refused: Refusal[]; crashes: string[]; stuck: string[]; actions: number }

/** One game; every refused answer recorded, then the fallbacks (none already refused) the way the app's computer goes on. */
export function playGame(cfg: GameConfig, max = 6000): Played {
  let s = createGame(cfg);
  const refused: Refusal[] = [];
  const crashes: string[] = [];
  const stuck: string[] = [];
  const memory = new Map<string, RefusedAnswers>();
  const seen = new Set<string>();
  let i = 0;
  for (; i < max && !s.result; i++) {
    const d = s.pending!;
    const view = viewFor(s, d.player);
    const mem = (memory.get(d.player) ?? memory.set(d.player, new RefusedAnswers()).get(d.player)!).at(s.turn.number);
    let a: Action | null;
    try {
      a = chooseAction(view, view.pending!, `bot-${d.player}-${cfg.seed}`);
    } catch (e) {
      crashes.push(`${d.kind}: ${(d.prompt ?? '').slice(0, 100)} -> ${String(e).slice(0, 160)}`);
      a = null;
    }
    if (a && mem.has(d, a)) a = null;
    let r = a ? applyAction(s, a) : null;
    if (a && r?.error) {
      const key = `${d.kind}|${d.prompt}|${JSON.stringify(a.type === 'answer' ? a.answer : a)}`;
      refused.push({ at: d.kind, prompt: (d.prompt ?? '').slice(0, 140), answer: JSON.stringify(a.type === 'answer' ? a.answer : a).slice(0, 200), error: r.error.message.slice(0, 200), repeat: seen.has(key), turn: s.turn.number });
      seen.add(key);
      mem.add(d, a);
      if (refused.length > 200) break;
    }
    if (!r || r.error) {
      r = null;
      for (const fb of fallbacks(d, view)) {
        if (mem.has(d, fb)) continue;
        const t = applyAction(s, fb);
        if (!t.error) { r = t; break; }
        mem.add(d, fb);
      }
      if (!r) { stuck.push(`${d.kind}: ${(d.prompt ?? '').slice(0, 120)}`); break; }
    }
    s = r.state;
  }
  return { state: s, refused, crashes, stuck, actions: i };
}

/** The pairings: each choice deck against every other deck, seeded. */
export function choicePairs(n: number, prefix = 'refuse'): { seed: string; a: DeckList; b: DeckList }[] {
  const out: { seed: string; a: DeckList; b: DeckList }[] = [];
  for (let i = 0; i < n; i++) {
    const a = CHOICE_DECKS[i % CHOICE_DECKS.length]!;
    let b = ALL[(i + 1 + Math.floor(i / CHOICE_DECKS.length)) % ALL.length]!;
    if (b === a) b = ALL[(ALL.indexOf(a) + 3) % ALL.length]!;
    out.push({ seed: `${prefix}-${i}`, a, b });
  }
  return out;
}
