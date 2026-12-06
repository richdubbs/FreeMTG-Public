/**
 * Counts the casts and activations the computer starts and then takes back (CR 734.1) in whole computer-against-computer games, by card and by the
 * question it cancelled at. Decks lean on costs that are easy to misjudge: hybrid, Phyrexian, X, convoke, delve, improvise, alternative costs, and
 * additional costs (sacrifice, discard), plus a target tax (Kopala). Test data only.
 */
import { readFileSync } from 'node:fs';
import { applyAction, compileCard, createGame, viewFor, type Action, type CardDef, type GameConfig, type GameState } from '@openmtg/engine';
import { compiledDefs, fixtureCardNames } from '../../engine/test/fixtures';
import { DECKS, TEST_STOPS, expand, type DeckList } from './decks';
import { chooseAction } from '../src/index';

export const GW_CONVOKE: DeckList = [
  ['Forest', 12], ['Plains', 12], ['Llanowar Elves', 4], ['Kitchen Finks', 4], ['Knight-Errant of Eos', 3], ['Conclave Tribunal', 3], ['Chord of Calling', 2],
  ['Raise the Alarm', 4], ['Siege Wurm', 3], ['Grizzly Bears', 4], ['Mutagenic Growth', 3], ['Dismember', 2], ['Glorious Anthem', 2], ['Gut Shot', 2],
];
export const UB_DELVE: DeckList = [
  ['Island', 12], ['Swamp', 12], ['Treasure Cruise', 3], ['Murderous Cut', 3], ['Gurmag Angler', 3], ['Force of Will', 3], ['Daze', 3], ['Snuff Out', 2],
  ['Gitaxian Probe', 3], ['Thought Scour', 4], ['Bone Splinters', 2], ['Village Rites', 2], ['Typhoid Rats', 4], ['Collective Brutality', 2],
  ['Kopala, Warden of Waves', 2],
];
export const R_ARTIFACTS: DeckList = [
  ['Mountain', 20], ['Ornithopter', 4], ['Mind Stone', 4], ['Bottle-Cap Blast', 3], ['Fireball', 3], ['Fireblast', 3], ['Lightning Axe', 2],
  ['Thrill of Possibility', 3], ['Mogg Fanatic', 4], ['Arcbound Ravager', 2], ['Frogmite', 4], ['Myr Enforcer', 2], ['Stonecoil Serpent', 2], ['Lightning Bolt', 4],
];
export const COST_DECKS: readonly DeckList[] = [GW_CONVOKE, UB_DELVE, R_ARTIFACTS, ...DECKS];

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

export function costConfig(seed: string, a: DeckList, b: DeckList): GameConfig {
  const names = [...new Set([...a, ...b].map(([n]) => n))];
  return {
    seed,
    players: [{ name: 'One', deck: expand(a), stops: TEST_STOPS }, { name: 'Two', deck: expand(b), stops: TEST_STOPS }],
    defs: names.map(defOf),
    options: {},
  };
}

export interface Cancel { card: string; via: string; at: string; turn: number }
export interface Counted { state: GameState; cancels: Cancel[]; rejected: string[]; actions: number }

const shortPrompt = (p: string): string => p.slice(0, 110);

/** One computer-against-computer game; every cancel is recorded with the card whose cast or activation it took back and the question it was asked. */
export function countGame(cfg: GameConfig, max = 6000): Counted {
  let s = createGame(cfg);
  const cancels: Cancel[] = [];
  const rejected: string[] = [];
  let i = 0;
  for (; i < max && !s.result; i++) {
    const d = s.pending!;
    const view = viewFor(s, d.player);
    const a: Action = chooseAction(view, view.pending!, `bot-${d.player}-${cfg.seed}`);
    if (a.type === 'cancel' && s.suspended) {
      const sa = s.suspended.action as Action & { card?: string; source?: string; kind?: string };
      const id = sa.card ?? sa.source;
      const objs = s.suspended.base.objects;
      const card = id ? (s.defs[objs[id]?.defId ?? s.objects[id]?.defId ?? '']?.name ?? id) : sa.type;
      cancels.push({ card, via: sa.type === 'special' ? `special:${sa.kind}` : sa.type, at: `${d.kind}: ${shortPrompt(d.prompt ?? '')}`, turn: s.turn.number });
    }
    const r = applyAction(s, a);
    if (r.error) {
      rejected.push(`${a.type} at ${d.kind}: ${shortPrompt(d.prompt ?? '')} -> ${r.error.message}`);
      if (rejected.length > 50) break;
      if (d.cancellable) s = applyAction(s, { type: 'cancel', player: d.player }).state;
      else if (d.kind === 'priority') s = applyAction(s, { type: 'pass', player: d.player }).state;
      continue;
    }
    s = r.state;
  }
  return { state: s, cancels, rejected, actions: i };
}

/** The pairings of the sample: every cost deck against every deck, seeded. */
export function samplePairs(n: number): { seed: string; a: DeckList; b: DeckList }[] {
  const out: { seed: string; a: DeckList; b: DeckList }[] = [];
  for (let i = 0; i < n; i++) {
    const a = COST_DECKS[i % 3]!;
    const b = COST_DECKS[(i + 1 + Math.floor(i / 3)) % COST_DECKS.length]!;
    out.push({ seed: `cancel-${i}`, a, b: a === b ? COST_DECKS[(i + 4) % COST_DECKS.length]! : b });
  }
  return out;
}
