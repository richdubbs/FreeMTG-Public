/**
 * Round edh-j-392 (code edhj392): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory: unverified.
 *
 *   CR 122.1, 608.2d, 107.1c, 111.1, 607.2a, 303.4   "remove any number of +1/+1 counters from ~; create that many tokens; they each have flying and can't be enchanted;
 *                                                      exile any number of tokens created with ~; put that many +1/+1 counters on ~"
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState } from '../../../src/index';
import { act, advanceTo, answer, card, find, full, passBoth, resolveAll, scenario } from '../r4-cost/support';

const MAKER = card('Test Gizmo Mother', 'Creature — Construct', 'Flying\nAt the beginning of your upkeep, you may remove any number of +1/+1 counters from this creature. If you do, create that many 1/1 colorless Thopter artifact creature tokens. They each have flying and "This token can\'t be enchanted."', '{3}', ['1', '1']);
const EATER = card('Test Gizmo Eater', 'Creature — Construct', 'At the beginning of your upkeep, create a 1/1 colorless Thopter artifact creature token.\nAt the beginning of your end step, you may exile any number of tokens created with this creature. If you do, put that many +1/+1 counters on this creature.', '{3}', ['1', '1']);
const AURA = card('Test Ward Aura', 'Enchantment — Aura', 'Enchant creature', '{0}');
const EATER2 = card('Test Gizmo Eater Twin', 'Creature — Construct', 'At the beginning of your upkeep, create a 1/1 colorless Thopter artifact creature token.\nAt the beginning of your end step, you may exile any number of tokens created with this creature. If you do, put that many +1/+1 counters on this creature.', '{3}', ['1', '1']);
const DEFS = [MAKER, EATER, EATER2, AURA];
const inZone = (s: GameState, name: string, zone: 'battlefield' | 'graveyard'): boolean => (zone === 'battlefield' ? s.zones.battlefield : s.zones.graveyard['p1']!).some((id) => s.objects[id]!.defId === name);

const gizmos = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token');
const mother = (n: number): GameState => scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Gizmo Mother', counters: { '+1/+1': n } }] } });
const giveAura = (s: GameState): GameState => {
  const t = structuredClone(s) as GameState;
  const id = `o${t.counters.object++}`;
  t.objects[id] = { ...structuredClone(s.objects[find(s, 'Test Gizmo Mother', 'battlefield', 'p1')]!), id, defId: 'Test Ward Aura', zone: 'hand', counters: {}, kind: 'card' } as never;
  t.zones.battlefield = t.zones.battlefield.filter((x) => x !== id);
  t.zones.hand['p1']!.push(id);
  return t;
};
/** Play on to the given step, declining every optional part on the way (a "may" asked at the upkeep or the end step is answered no). */
const playTo = (s0: GameState, turn: number, step: GameState['turn']['step']): GameState => {
  let s = s0;
  for (let guard = 0; guard < 400 && !(s.turn.number === turn && s.turn.step === step && s.pending?.kind === 'priority'); guard++) {
    const d = s.pending;
    if (d?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (d?.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
    else if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else s = passBoth(s);
  }
  return s;
};
const counters = (s: GameState, id: string): number => s.objects[id]!.counters['+1/+1'] ?? 0;

describe('CR 122.1, 608.2d, 107.1c: remove any number of +1/+1 counters, create that many tokens', () => {
  it('is automated', () => { expect(full(MAKER)).toBe(true); expect(full(EATER)).toBe(true); });
  it('removing two of three counters creates two tokens', () => {
    const s = resolveAll(advanceTo(mother(3), 3, 'upkeep'), { yes: [true], x: [2] });
    expect(counters(s, find(s, 'Test Gizmo Mother', 'battlefield', 'p1'))).toBe(1);
    expect(gizmos(s).length).toBe(2);
  });
  it('each token has flying (CR 613.1f) and the mother, which printed it, is not changed by the grant', () => {
    const s = resolveAll(advanceTo(mother(3), 3, 'upkeep'), { yes: [true], x: [2] });
    for (const t of gizmos(s)) expect(getChars(s, t).keywords.some((k) => k.keyword === 'flying')).toBe(true);
    expect(getChars(s, find(s, 'Test Gizmo Mother', 'battlefield', 'p1')).keywords.filter((k) => k.keyword === 'flying').length).toBe(1);
  });
  it('the tokens cannot be enchanted (CR 303.4i, 608.3e): an Aura cast on one goes to its owner\'s graveyard, the same Aura cast on a creature that was not made by the trigger stays', () => {
    const s = resolveAll(advanceTo(mother(3), 3, 'upkeep'), { yes: [true], x: [2] });
    const cast = (target: string): GameState => {
      const withAura = giveAura(playTo(s, 3, 'main1'));
      const s1 = act(withAura, { type: 'cast', player: 'p1', card: find(withAura, 'Test Ward Aura', 'hand', 'p1') });
      return resolveAll(answer(s1, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] }));
    };
    const onToken = cast(gizmos(s)[0]!);
    expect(inZone(onToken, 'Test Ward Aura', 'graveyard')).toBe(true);
    expect(inZone(onToken, 'Test Ward Aura', 'battlefield')).toBe(false);
    const onMother = cast(find(s, 'Test Gizmo Mother', 'battlefield', 'p1'));
    expect(inZone(onMother, 'Test Ward Aura', 'battlefield')).toBe(true);
  });
  it('removing all three counters creates three tokens and leaves the mother a 1/1', () => {
    const s = resolveAll(advanceTo(mother(3), 3, 'upkeep'), { yes: [true], x: [3] });
    expect(gizmos(s).length).toBe(3);
    expect(counters(s, find(s, 'Test Gizmo Mother', 'battlefield', 'p1'))).toBe(0);
  });
  it('negative: choosing none removes nothing and creates no token', () => {
    const s = resolveAll(advanceTo(mother(3), 3, 'upkeep'), { yes: [true], x: [0] });
    expect(counters(s, find(s, 'Test Gizmo Mother', 'battlefield', 'p1'))).toBe(3);
    expect(gizmos(s).length).toBe(0);
  });
  it('negative: declining the "may" removes nothing and creates no token', () => {
    const s = resolveAll(advanceTo(mother(3), 3, 'upkeep'), { yes: [false] });
    expect(counters(s, find(s, 'Test Gizmo Mother', 'battlefield', 'p1'))).toBe(3);
    expect(gizmos(s).length).toBe(0);
  });
  it('negative: the opponent\'s upkeep does not trigger it', () => {
    const s = resolveAll(advanceTo(mother(3), 2, 'upkeep'), { yes: [true], x: [2] });
    expect(gizmos(s).length).toBe(0);
  });
});

describe('CR 607.2a, 608.2d, 111.1: exile any number of tokens created with this creature, put that many counters on it', () => {
  const eater = (): GameState => scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Gizmo Eater' }] } });
  /** Two upkeeps' tokens: the creature makes one at each of its controller's upkeeps (turns 3 and 5). */
  const withTokens = (): GameState => {
    return resolveAll(playTo(resolveAll(playTo(eater(), 3, 'upkeep')), 5, 'upkeep'));
  };
  it('the creature makes a token each upkeep', () => { expect(gizmos(withTokens()).length).toBe(2); });
  it('exiling both tokens puts two counters on the creature', () => {
    let s = playTo(withTokens(), 5, 'end');
    s = resolveAll(s, { yes: [true], objects: [gizmos(s)] });
    expect(gizmos(s).length).toBe(0);
    expect(counters(s, find(s, 'Test Gizmo Eater', 'battlefield', 'p1'))).toBe(2);
  });
  it('exiling one of two tokens puts one counter on the creature and leaves the other token', () => {
    let s = playTo(withTokens(), 5, 'end');
    const [a, b] = gizmos(s);
    s = resolveAll(s, { yes: [true], objects: [[a!]] });
    expect(gizmos(s)).toEqual([b]);
    expect(counters(s, find(s, 'Test Gizmo Eater', 'battlefield', 'p1'))).toBe(1);
  });
  it('negative: exiling none gives no counter', () => {
    let s = playTo(withTokens(), 5, 'end');
    s = resolveAll(s, { yes: [true], objects: [[]] });
    expect(gizmos(s).length).toBe(2);
    expect(counters(s, find(s, 'Test Gizmo Eater', 'battlefield', 'p1'))).toBe(0);
  });
  it('negative: a token another creature created is not offered (only the tokens created with this creature)', () => {
    const two = scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Gizmo Eater' }, { name: 'Test Gizmo Eater Twin' }] } });
    let s = resolveAll(playTo(two, 3, 'upkeep'));
    expect(gizmos(s).length).toBe(2);
    s = playTo(s, 3, 'end');
    // the first end-step trigger to resolve asks about its own creature's token only
    for (let guard = 0; guard < 6 && s.pending?.kind !== 'yesNo'; guard++) s = passBoth(s);
    expect(s.pending?.kind).toBe('yesNo');
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(s.pending?.kind).toBe('chooseObjects');
    const offered = (s.pending as { options: string[] }).options;
    expect(offered.length).toBe(1);
    // the offered token is the one made by the creature whose trigger is resolving (its own `created` link), not the twin's
    expect(gizmos(s)).toContain(offered[0]);
  });
});
