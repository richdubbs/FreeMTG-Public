/**
 * Commander group E, round edh-e-98 (EDHREC leftovers of lists edh-e-86..88): the round's readings played through the engine with synthetic cards (invented names, design 6.10).
 * Alice (p1) is the active player of turn 1. Each test is named after the rule it checks, with its negative case.
 *
 *   CR 702.67a, 301.5, 301.6   "Fortify {3}" (Darksteel Garrison): {3}, attach to target land you control, only as a sorcery
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type ObjectId } from '../../../src/index';
import { act, advanceTo, card, cast, drive, find, full, legal, obj, passBoth, resolveAll, scenario } from '../r3-cost/support';

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;
const idsOn = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name);

describe('"Fortify {3}" (CR 702.67a, 301.5; Darksteel Garrison)', () => {
  const GARRISON = card('Test Garrison', 'Artifact — Fortification', 'Fortified land has indestructible.\nFortify {3}', '{0}');
  const HILL = card('Test Hill', 'Land', '');
  const MITE = card('Test Mite', 'Creature — Insect', '', '{0}', ['1', '1']);
  const base = (): GameState => scenario(['Forest', 'Forest', 'Forest'], { p1: { battlefield: ['Test Garrison', 'Test Hill', 'Test Mite', 'Forest', 'Forest', 'Forest'] }, p2: { battlefield: ['Test Hill'] }, defs: [GARRISON, HILL, MITE] });
  const fortifyOffers = (st: GameState, garrison: ObjectId) => legal(st, 'p1', 'activate').filter((a) => a.action.type === 'activate' && a.action.source === garrison);
  it('has no manual part', () => expect(full(GARRISON)).toBe(true));
  it('attaches the Fortification to a land you control and the land is fortified', () => {
    const s0 = base();
    const garrison = idsOn(s0, 'Test Garrison')[0]!;
    const myHill = idsOn(s0, 'Test Hill').find((id) => s0.objects[id]!.controller === 'p1')!;
    const offer = fortifyOffers(s0, garrison);
    expect(offer.length).toBeGreaterThan(0);
    const s1 = resolveAll(drive(act(s0, offer[0]!.action), { targets: [[obj(myHill)]] }));
    expect(s1.objects[garrison]!.attachedTo).toBe(myHill);
  });
  it('the negative case: only lands you control are offered as targets (not a creature, not an opponent\'s land), and it is a sorcery-speed ability', () => {
    const s0 = base();
    const garrison = idsOn(s0, 'Test Garrison')[0]!;
    const mite = idsOn(s0, 'Test Mite')[0]!;
    const theirHill = idsOn(s0, 'Test Hill').find((id) => s0.objects[id]!.controller === 'p2')!;
    const s1 = act(s0, fortifyOffers(s0, garrison)[0]!.action);
    expect(s1.pending?.kind).toBe('chooseTargets');
    const offered = JSON.stringify(s1.pending);
    expect(offered.includes(mite)).toBe(false);
    expect(offered.includes(theirHill)).toBe(false);
    expect(offered.includes(idsOn(s0, 'Test Hill').find((id) => s0.objects[id]!.controller === 'p1')!)).toBe(true);
    // not at instant speed: in the end step it is not offered
    const s2 = advanceTo(s0, 1, 'end');
    expect(legal(s2, 'p1', 'activate').some((a) => a.action.type === 'activate' && a.action.source === garrison)).toBe(false);
  });
});


describe('"Whenever a creature enters, that creature\'s controller may have it deal damage equal to its power to any target of their choice." (CR 601.2c, 603.3d, 608.2d; Pandemonium)', () => {
  const PANDA = card('Test Pandemonium', 'Enchantment', "Whenever a creature enters, that creature's controller may have it deal damage equal to its power to any target of their choice.");
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['3', '3']);
  const OX = card('Test Ox', 'Creature — Ox', '', '{0}', ['1', '4']);
  const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
  // Bob (p2) controls the enchantment; Alice (p1) casts the creature, so Alice is "that creature's controller"
  const base = (): GameState => scenario([], { p1: { hand: ['Test Bear'] }, p2: { battlefield: ['Test Pandemonium', 'Test Ox'] }, defs: [PANDA, BEAR, OX] });
  const toTrigger = (s0: GameState): GameState => {
    let s = cast(s0, 'Test Bear'); // pays and puts the creature spell on the stack
    s = passBoth(s); // the spell resolves; the trigger is put on the stack
    return s;
  };
  it('has no manual part', () => expect(full(PANDA)).toBe(true));
  it('the controller of the creature that entered chooses the target, and may then have the creature deal damage equal to its power', () => {
    const s0 = base();
    let s = toTrigger(s0);
    expect(s.pending?.kind).toBe('chooseTargets');
    expect((s.pending as { player?: string }).player).toBe('p1'); // Alice chooses, not Bob who controls the enchantment
    s = drive(s, { targets: [[{ kind: 'player', id: 'p2' }]], yes: [true] });
    s = resolveAll(s, { yes: [true] });
    expect(lifeOf(s, 'p2')).toBe(lifeOf(s0, 'p2') - 3);
  });
  it('the chosen target can be a creature the enchantment controller controls', () => {
    const s0 = base();
    const ox = idsOn(s0, 'Test Ox')[0]!;
    const s = resolveAll(drive(toTrigger(s0), { targets: [[obj(ox)]], yes: [true] }), { yes: [true] });
    expect(s.zones.battlefield.includes(ox)).toBe(true);
    expect(s.objects[ox]!.damage ?? 0).toBe(3);
  });
  it('the negative case: when that player declines, nothing is dealt', () => {
    const s0 = base();
    const s = resolveAll(drive(toTrigger(s0), { targets: [[{ kind: 'player', id: 'p2' }]], yes: [false] }), { yes: [false] });
    expect(lifeOf(s, 'p2')).toBe(lifeOf(s0, 'p2'));
  });
});

describe('"Whenever a creature enters, that creature\'s controller may have target creature of their choice get -3/-3 until end of turn." (CR 601.2c, 603.3d, 608.2d; Death Match)', () => {
  const MATCH = card('Test Death Match', 'Enchantment', "Whenever a creature enters, that creature's controller may have target creature of their choice get -3/-3 until end of turn.");
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['3', '3']);
  const OX = card('Test Ox', 'Creature — Ox', '', '{0}', ['1', '3']);
  const base = (): GameState => scenario([], { p1: { hand: ['Test Bear'] }, p2: { battlefield: ['Test Death Match', 'Test Ox'] }, defs: [MATCH, BEAR, OX] });
  const toTrigger = (s0: GameState): GameState => passBoth(cast(s0, 'Test Bear'));
  it('has no manual part', () => expect(full(MATCH)).toBe(true));
  it('the controller of the creature that entered chooses the target (here the creature of the enchantment controller) and may give it -3/-3', () => {
    const s0 = base();
    const ox = idsOn(s0, 'Test Ox')[0]!;
    let s = toTrigger(s0);
    expect((s.pending as { player?: string }).player).toBe('p1');
    s = resolveAll(drive(s, { targets: [[obj(ox)]], yes: [true] }), { yes: [true] });
    expect(s.zones.battlefield.includes(ox)).toBe(false); // 1/3 gets -3/-3 and dies
  });
  it('the negative case: when that player declines, the target is not changed', () => {
    const s0 = base();
    const ox = idsOn(s0, 'Test Ox')[0]!;
    const s = resolveAll(drive(toTrigger(s0), { targets: [[obj(ox)]], yes: [false] }), { yes: [false] });
    expect(s.zones.battlefield.includes(ox)).toBe(true);
  });
});

describe('"If you revealed a Dragon card or controlled a Dragon as you cast this spell, this spell can\'t be countered." (CR 601.2i, 101.2; Dragonlord\'s Prerogative)', () => {
  const PREROG = card('Test Prerogative', 'Sorcery', "As an additional cost to cast this spell, you may reveal a Dragon card from your hand.\nIf you revealed a Dragon card or controlled a Dragon as you cast this spell, this spell can't be countered.\nDraw four cards.", '{0}');
  const DRAGON = card('Test Dragon', 'Creature — Dragon', '', '{0}', ['4', '4']);
  const NO = card('Test Denial', 'Instant', 'Counter target spell.', '{0}');
  const drawn = (s: GameState): number => s.zones.hand['p1']!.length;
  const run = (opts: { onBattlefield?: boolean; inHand?: boolean; reveal?: boolean }): { before: number; after: number } => {
    const s0 = scenario(['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'], { p1: { hand: ['Test Prerogative', ...(opts.inHand ? ['Test Dragon'] : [])], battlefield: opts.onBattlefield ? ['Test Dragon'] : [] }, p2: { hand: ['Test Denial'] }, defs: [PREROG, DRAGON, NO] });
    let s = cast(s0, 'Test Prerogative', opts.reveal ? { yes: [true], objects: [[find(s0, 'Test Dragon', 'hand', 'p1')]] } : { yes: [false] });
    const before = drawn(s);
    s = act(s, { type: 'pass', player: 'p1' }); // Alice passes; Bob has priority with the spell on the stack
    s = cast(s, 'Test Denial', { targets: [[obj(s.zones.stack[0]!)]] }, 'p2');
    s = resolveAll(s);
    return { before, after: drawn(s) };
  };
  it('has no manual part', () => expect(full(PREROG)).toBe(true));
  it('controlling a Dragon as it is cast: the counterspell does nothing and the four cards are drawn', () => {
    const r = run({ onBattlefield: true });
    expect(r.after).toBe(r.before + 4);
  });
  it('revealing a Dragon card from hand as the additional cost: the spell cannot be countered', () => {
    const r = run({ inHand: true, reveal: true });
    expect(r.after).toBe(r.before + 4);
  });
  it('the negative case: with no Dragon controlled and none revealed, the spell is countered and nothing is drawn', () => {
    const r = run({});
    expect(r.after).toBe(r.before);
  });
  it('the negative case (timing, CR 601.2i): a Dragon that arrives after the spell was cast does not help', () => {
    const FLASH = card('Test Flash Dragon', 'Creature — Dragon', 'Flash', '{0}', ['4', '4']);
    const s0 = scenario([], { p1: { hand: ['Test Prerogative'] }, p2: { hand: ['Test Denial', 'Test Flash Dragon'] }, defs: [PREROG, NO, FLASH] });
    let s = cast(s0, 'Test Prerogative', { yes: [false] });
    const before = drawn(s);
    s = act(s, { type: 'pass', player: 'p1' });
    s = passBoth(cast(s, 'Test Flash Dragon', {}, 'p2')); // the Dragon resolves first; the spell is still on the stack
    expect(s.zones.stack.length).toBe(1);
    expect(s.pending?.kind).toBe('priority');
    if (s.pending?.player !== 'p2') s = act(s, { type: 'pass', player: s.pending!.player });
    s = resolveAll(cast(s, 'Test Denial', { targets: [[obj(s.zones.stack[0]!)]] }, 'p2'));
    expect(drawn(s)).toBe(before);
  });
  it('the negative case: a Dragon card in hand that is not revealed does not help', () => {
    const r = run({ inHand: true, reveal: false });
    expect(r.after - r.before).toBe(0);
  });
});
