/**
 * The computer filling its own graveyard:
 *  - two dredge cards for one draw (CR 702.52a, 616.1): the biggest dredge its library can spare, not the first one listed;
 *  - an enter trigger that mills itself (Stitcher's Supplier, CR 701.17a) is not cast into an empty library (CR 121.4, 704.5b);
 *  - "put a land card from among them into your hand, the rest into your graveyard" (Satyr Wayfinder): it keeps the land;
 *  - Faithless Looting with Reanimate in hand discards the big creature (CR 701.9a), then reanimates it;
 *  - explore (CR 701.44a) puts a flashback card into the graveyard.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
function bot(s: S): S {
  for (let i = 0; i < 60 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const names = (s: GameState, z: 'hand' | 'graveyard', p = 'p2'): string[] => s.zones[z][p]!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const show = (s: S): string => logs(s).slice(-30).join('\n');
const did = (s: S, re: RegExp): boolean => logs(s).some((t) => re.test(t));
const LIB = [...L(10, 'Swamp'), ...L(10, 'Grizzly Bears')];
/** The scenario with Bob's library cut to `lib` cards (the scenario adds 20 Plains), run to `until` or the end of turn 2. */
function go(opts: NonNullable<Opts>, lib?: number, until?: (s: S) => boolean): S {
  const s = sc(opts);
  if (lib !== undefined) {
    for (const id of s.zones.library['p2']!.slice(lib)) delete s.objects[id];
    s.zones.library['p2'] = s.zones.library['p2']!.slice(0, lib);
  }
  return run(s, 2, until);
}
const drawStep = (t: S): boolean => t.turn.number === 2 && t.turn.step === 'main1';

describe('ai-dredge-8-35', () => {
  it('Darkblast and Golgari Grave-Troll in the graveyard: it dredges the Troll', () => {
    const s = go({ p2: { graveyard: ['Darkblast', 'Golgari Grave-Troll'], library: LIB } }, undefined, drawStep);
    expect(names(s, 'hand'), show(s)).toEqual(['Golgari Grave-Troll']);
  });
  it('the same with seven cards in its library: only Darkblast\'s dredge 3 is safe, so it takes that one', () => {
    const s = go({ p2: { graveyard: ['Darkblast', 'Golgari Grave-Troll'] } }, 7, drawStep);
    expect(names(s, 'hand'), show(s)).toEqual(['Darkblast']);
    expect(s.zones.library['p2']!.length).toBe(4);
  });
  it('Stinkweed Imp and Golgari Grave-Troll: the bigger dredge (the Troll)', () => {
    const s = go({ p2: { graveyard: ['Stinkweed Imp', 'Golgari Grave-Troll'], library: LIB } }, undefined, drawStep);
    expect(names(s, 'hand'), show(s)).toEqual(['Golgari Grave-Troll']);
  });
  it('Stitcher\'s Supplier with three cards left after its draw: not cast', () => {
    const s = go({ p2: { hand: ["Stitcher's Supplier"], battlefield: ['Swamp'] } }, 4);
    expect(did(s, /casts Stitcher's Supplier/), show(s)).toBe(false);
    expect(s.zones.library['p2']!.length).toBe(3);
  });
  it('Stitcher\'s Supplier with a full library: cast, mills three', () => {
    const s = go({ p2: { hand: ["Stitcher's Supplier"], battlefield: ['Swamp'], library: LIB } });
    expect(did(s, /casts Stitcher's Supplier/), show(s)).toBe(true);
  });
  it('Satyr Wayfinder with four cards left after its draw: not cast', () => {
    const s = go({ p2: { hand: ['Satyr Wayfinder'], battlefield: ['Forest', 'Forest'] } }, 5);
    expect(did(s, /casts Satyr Wayfinder/), show(s)).toBe(false);
  });
  it('Satyr Wayfinder reveals four Swamps: it puts one into its hand', () => {
    const s = go({ p2: { hand: ['Satyr Wayfinder'], battlefield: ['Forest', 'Forest'], library: LIB } });
    expect(did(s, /casts Satyr Wayfinder/), show(s)).toBe(true);
    expect(did(s, /Bob chooses Swamp\./), show(s)).toBe(true);
  });
  it('Faithless Looting with Reanimate and Griselbrand in hand: discards Griselbrand and reanimates it', () => {
    const s = go({ p2: { hand: ['Faithless Looting', 'Griselbrand', 'Reanimate', 'Swamp'], battlefield: ['Mountain'], library: LIB } });
    expect(did(s, /Bob discards Griselbrand/), show(s)).toBe(true);
    expect(did(s, /casts Reanimate targeting Griselbrand/), show(s)).toBe(true);
  });
  it('Faithless Looting without a reanimation spell: discards Lingering Souls (flashback) and a land, keeps its spells', () => {
    const s = go({ p2: { hand: ['Faithless Looting', 'Lingering Souls', 'Grizzly Bears', 'Lightning Bolt'], battlefield: ['Mountain'], library: LIB } });
    expect(did(s, /Bob discards Lingering Souls, Swamp\./), show(s)).toBe(true);
  });
  it('Merfolk Branchwalker explores into Think Twice: it goes into the graveyard', () => {
    const s = go({ p2: { hand: ['Merfolk Branchwalker'], battlefield: ['Forest', 'Forest', 'Island'], library: ['Swamp', 'Think Twice', ...LIB] } });
    expect(did(s, /chooses to: put Think Twice into their graveyard/), show(s)).toBe(true);
  });
  it('Golgari Grave-Troll with eight cards in its library: no dredge (would leave two)', () => {
    const s = go({ p2: { graveyard: ['Golgari Grave-Troll'] } }, 8, drawStep);
    expect(names(s, 'hand')).not.toContain('Golgari Grave-Troll');
  });
});
