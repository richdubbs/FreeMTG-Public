/**
 * edh-j-410: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings). Each test is named after the rule it checks, with its negative case.
 *
 *   CR 601.2b, 601.2f, 614.1c   "As an additional cost to cast creature spells, you may pay any amount of mana. If you do, that creature enters with that many additional +1/+1 counters on it." (Chorus of the Conclave)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { applyAction } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { scenario } from '../../m3/scenario';
import { card, counters, full } from '../cmd3/helpers';

const CHOIR = card('Test Choir', 'Legendary Creature — Dryad', 'As an additional cost to cast creature spells, you may pay any amount of mana. If you do, that creature enters with that many additional +1/+1 counters on it.', ['2', '2']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}');
const SPELL = card('Test Gain', 'Sorcery', 'You gain 1 life.', undefined, '{1}');
const LANDS = ['Plains', 'Plains', 'Plains', 'Plains'];

/** Cast `name` from p1's hand and answer the "how much extra mana" question with `n` (null: no such question is expected); returns the state after everything resolves. */
function cast(name: string, n: number | null, choir: 'p1' | 'p2' = 'p1'): { s: GameState; asked: number[] } {
  const s0 = scenario([], { defs: [CHOIR, BEAR, SPELL], p1: { hand: [name], battlefield: choir === 'p1' ? [...LANDS, 'Test Choir'] : LANDS }, p2: choir === 'p2' ? { battlefield: ['Test Choir'] } : {} });
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') } as never);
  const asked: number[] = [];
  for (let i = 0; i < 60 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (p.kind === 'priority') { s = act(s, { type: 'pass', player: p.player }); continue; }
    if (p.kind === 'chooseNumber') { asked.push((p as { max: number }).max); s = answer(s, { kind: 'chooseNumber', n: n ?? p.min } as DecisionAnswer); continue; }
    if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    throw new Error(`unexpected decision ${p.kind}`);
  }
  return { s, asked };
}
const bear = (s: GameState): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Bear')!;

describe('CR 601.2b, 614.1c: "you may pay any amount of mana" for creature spells (Chorus of the Conclave)', () => {
  it('is full', () => expect(full(CHOIR)).toBe(true));
  it('paying 2 more: the creature costs {1} and 2 more mana and enters with two +1/+1 counters; the question allows up to what can still be paid', () => {
    const { s, asked } = cast('Test Bear', 2);
    expect(asked).toEqual([3]);
    expect(counters(s, bear(s), '+1/+1')).toBe(2);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Plains' && s.objects[id]!.tapped).length).toBe(3);
  });
  it('paying all 3 that remain: three counters; paying 0: no counters and only the cost {1} is paid (negative case)', () => {
    const all = cast('Test Bear', 3).s;
    expect(counters(all, bear(all), '+1/+1')).toBe(3);
    const none = cast('Test Bear', 0).s;
    expect(counters(none, bear(none), '+1/+1')).toBe(0);
    expect(none.zones.battlefield.filter((id) => s0Tapped(none, id)).length).toBe(1);
  });
  it('a number larger than can be paid is refused', () => {
    const s0 = scenario([], { defs: [CHOIR, BEAR], p1: { hand: ['Test Bear'], battlefield: [...LANDS, 'Test Choir'] } });
    const s1 = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bear', 'hand', 'p1') } as never);
    expect(s1.pending?.kind).toBe('chooseNumber');
    const r = applyAction(s1, { kind: 'chooseNumber', n: 4 } as never);
    expect(r.error).toBeDefined();
  });
  it('there is no cap of 20: with 30 lands the question allows 0..29 extra mana', () => {
    const s0 = scenario([], { defs: [CHOIR, BEAR], p1: { hand: ['Test Bear'], battlefield: [...Array<string>(30).fill('Plains'), 'Test Choir'] } });
    const s1 = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bear', 'hand', 'p1') } as never);
    expect((s1.pending as { max: number }).max).toBe(29);
  });
  it('a noncreature spell is not asked (negative case)', () => {
    const { asked } = cast('Test Gain', null);
    expect(asked).toEqual([]);
  });
  it("a creature spell is not asked when the Choir is an opponent's (negative case: \"you\" is the Choir's controller)", () => {
    const { asked, s } = cast('Test Bear', null, 'p2');
    expect(asked).toEqual([]);
    expect(counters(s, bear(s), '+1/+1')).toBe(0);
  });
});
const s0Tapped = (s: GameState, id: ObjectId): boolean => s.objects[id]!.defId === 'Plains' && s.objects[id]!.tapped === true;
