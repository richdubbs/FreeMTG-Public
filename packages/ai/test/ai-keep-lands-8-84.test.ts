/**
 * Mid-game, the computer keeps a land in hand while it still needs it (CR 305.2): its hand holds a spell its lands can't cast yet, or a spell needing
 * more mana of a color than its lands make (CR 106.1, 202.1). Extra lands late in the game are still the first to go. Discards to Mind Rot, a loot and
 * the cleanup discard to hand size (CR 514.1) are checked, and that the log names the discarded cards only.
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

type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const decide = (s: S, p: 'p1' | 'p2'): S => { const v = viewFor(s, p); return step(s, chooseAction(v, v.pending!, 'seed')); };
/** Alice passes priority and lets the computer's logic answer her other choices; the computer plays Bob; until `until` holds or `turns` end. */
function run(s: S, until: (s: S) => boolean, turns = 1): S {
  for (let i = 0; i < 800 && !s.result && s.turn.number <= turns && !until(s); i++) {
    s = s.pending.player === 'p2' || s.pending.kind !== 'priority' ? decide(s, s.pending.player as 'p1' | 'p2') : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
function cast(s: S, name: string): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending.player === 'p1' && s.pending.kind === 'payCost') s = step(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } });
  return s;
}
const gy = (s: GameState, p: 'p1' | 'p2'): string[] => s.zones.graveyard[p]!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const handOf = (s: GameState, p: 'p1' | 'p2'): string[] => s.zones.hand[p]!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const mindRot = (bobHand: string[], bobBattlefield: string[]): S => {
  const s = sc({ p1: { hand: ['Mind Rot'], battlefield: lands(3, 'Swamp') }, p2: { hand: bobHand, battlefield: bobBattlefield } });
  return run(cast(s, 'Mind Rot'), (x) => x.zones.graveyard.p2!.length >= 2);
};

describe('ai-keep-lands-8-84', () => {
  it('Mind Rot on three lands with Shivan Dragon and Hill Giant in hand: the computer keeps its Mountain', () => {
    const s = mindRot(['Mountain', 'Hill Giant', 'Lightning Bolt', 'Shivan Dragon'], lands(3, 'Mountain'));
    expect(gy(s, 'p2')).not.toContain('Mountain');
    expect(handOf(s, 'p2')).toContain('Mountain');
  });
  it('Mind Rot on four lands with two Shivan Dragons: the Mountain stays, a dragon goes', () => {
    // a sorcery, not an instant: an instant it would discard is cast in response instead
    const s = mindRot(['Mountain', 'Shivan Dragon', 'Shivan Dragon', 'Lava Spike'], lands(4, 'Mountain'));
    expect(gy(s, 'p2')).toEqual(['Lava Spike', 'Shivan Dragon']);
  });
  it('Mind Rot on two lands: both Mountains in hand are kept', () => {
    const s = mindRot(['Mountain', 'Mountain', 'Hill Giant', 'Shivan Dragon'], lands(2, 'Mountain'));
    expect(gy(s, 'p2')).not.toContain('Mountain');
  });
  it('Mind Rot holding Counterspell with one Island out: the second Island stays', () => {
    const s = mindRot(['Island', 'Counterspell', 'Lightning Bolt', 'Hill Giant'], ['Mountain', 'Mountain', 'Island']);
    expect(gy(s, 'p2')).not.toContain('Island');
  });
  it('Mind Rot flooded (eight lands): the extra Mountain goes first', () => {
    const s = mindRot(['Mountain', 'Lava Spike', 'Hill Giant'], lands(8, 'Mountain'));
    expect(gy(s, 'p2')).toEqual(['Mountain', 'Lava Spike']);
  });
  it('Merfolk Looter on four lands with Shivan Dragon and two Plains: one Plains is looted away, Lightning Bolt kept', () => {
    let s = sc({ p1: { battlefield: [...lands(3, 'Swamp'), 'Serra Angel'] }, p2: { hand: ['Mountain', 'Lightning Bolt', 'Shivan Dragon'], battlefield: [...lands(2, 'Mountain'), 'Merfolk Looter', 'Island'] } });
    s = run(s, (x) => x.zones.graveyard.p2!.length >= 1, 3);
    expect(gy(s, 'p2')).toEqual(['Plains']);
    expect(handOf(s, 'p2')).toEqual(expect.arrayContaining(['Lightning Bolt', 'Shivan Dragon', 'Plains']));
    expect(s.log.map((e) => e.text)).toContain('Bob discards Plains.');
  });
  it('hand size on three lands with a hand of five- and six-drops: both Mountains kept, the blue card it has no Island for goes; the log names only the discards', () => {
    let s = sc({ p1: { battlefield: lands(3, 'Swamp') }, p2: { hand: ['Mountain', 'Mountain', 'Shivan Dragon', 'Shivan Dragon', 'Craw Wurm', 'Serra Angel', 'Air Elemental', 'Lightning Bolt', 'Hill Giant'], battlefield: lands(2, 'Mountain') } });
    s = run(s, (x) => x.zones.graveyard.p2!.length >= 2, 2);
    expect(gy(s, 'p2')).toEqual(['Lightning Bolt', 'Air Elemental']);
    expect(handOf(s, 'p2').filter((n) => n === 'Mountain')).toHaveLength(2);
    const bob = s.log.map((e) => e.text).filter((t) => /^Bob /.test(t));
    expect(bob).toEqual(expect.arrayContaining(['Bob discards Lightning Bolt to hand size.', 'Bob discards Air Elemental to hand size.']));
    expect(bob.some((t) => /Shivan|Craw Wurm|Serra Angel|Hill Giant/.test(t))).toBe(false); // the cards kept stay hidden
  });
  it('Coercion from the computer: it takes a spell from Alice, not her land', () => {
    let s = sc({ p1: { hand: ['Mountain', 'Lightning Bolt', 'Shivan Dragon'], battlefield: lands(3, 'Swamp') }, p2: { hand: ['Coercion'], battlefield: lands(3, 'Swamp') } });
    s = run(s, (x) => x.zones.graveyard.p1!.length >= 1, 2);
    expect(gy(s, 'p1')).toHaveLength(1);
    expect(gy(s, 'p1')).not.toContain('Mountain');
  });
});
