/**
 * edh-e-141 (Commander group E, round edh-e-141): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (unverified:cited from memory).
 *
 *   CR 701.9a, 603.2, 113.6k, 400.7   "When a spell or ability an opponent controls causes you to discard this card, return this card from your graveyard to the battlefield with a +1/+1 counter on it at the beginning of the next end step." (a synthetic card; Sand Golem goes full as a side effect only)
 *   CR 603.4, 701.9a                  "... if you control a Plains, create ..." (Ajani's Last Stand)
 *   CR 701.9a, 614.1a, 122.1          "If a spell or ability an opponent controls causes you to discard this card, put it onto the battlefield with two +1/+1 counters on it instead of putting it into your graveyard." (Dodecapod)
 *   CR 115.1, 601.2c, 608.2b, 102.3   "Choose target opponent who has more life / controls more creatures / has at least two more cards in hand / has at least two fewer creature cards in their graveyard than you do as you activate this ability." (the Keepers)
 *   CR 400.3, 603.6c, 113.6k          "Whenever a creature card leaves an opponent's graveyard, you may discard a card. If you do, return this card from your graveyard to your hand." (Erebos's Titan)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { toStep } from '../../m4/helpers';
import { act, card, cast, drive, find, full, lifeOf, resolveAll, scenario } from '../r3-cost/support';

const pl = (id: PlayerId) => ({ kind: 'player', id }) as never;
const obj = (id: ObjectId) => ({ kind: 'object', id }) as never;
const inZone = (s: GameState, name: string, zone: 'hand' | 'graveyard' | 'battlefield', p: PlayerId): boolean =>
  zone === 'battlefield' ? s.zones.battlefield.some((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p) : s.zones[zone][p]!.some((id) => s.objects[id]!.defId === name);
const setLife = (s: GameState, p: PlayerId, n: number): void => { s.players.find((x) => x.id === p)!.life = n; };
/** p2 gets priority (p1 passes) and casts the instant, then both pass until the stack is empty. */
const p2Casts = (s0: GameState, name: string, targets: unknown[]): GameState => resolveAll(cast(act(s0, { type: 'pass', player: 'p1' }), name, { targets: [targets as never] }, 'p2'));
const ROT = card('Test Mind Rot', 'Instant', 'Target player discards a card.');
const OWN_ROT = card('Test Own Rot', 'Instant', 'Target player discards a card.');

describe('"When a spell or ability an opponent controls causes you to discard this card, return this card from your graveyard to the battlefield with a +1/+1 counter on it at the beginning of the next end step." (Sand Golem; CR 701.9a, 603.7, 122.6)', () => {
  const GOLEM = card('Test Golem', 'Artifact Creature — Golem', 'When a spell or ability an opponent controls causes you to discard this card, return this card from your graveyard to the battlefield with a +1/+1 counter on it at the beginning of the next end step.', '{0}', ['2', '2']);
  const defs = [GOLEM, ROT, OWN_ROT];
  it('has no manual part', () => expect(full(GOLEM)).toBe(true));
  it('discarded by an opponent\'s spell: it returns at the next end step with a +1/+1 counter', () => {
    const s0 = scenario([], { p1: { hand: ['Test Golem'] }, p2: { hand: ['Test Mind Rot'] }, defs });
    let s = p2Casts(s0, 'Test Mind Rot', [pl('p1')]);
    expect(inZone(s, 'Test Golem', 'graveyard', 'p1')).toBe(true);
    s = resolveAll(toStep(s, 'end'));
    expect(inZone(s, 'Test Golem', 'battlefield', 'p1')).toBe(true);
    expect(s.objects[find(s, 'Test Golem', 'battlefield', 'p1')]!.counters['+1/+1']).toBe(1);
  });
  it('the negative case: discarded to your own spell, it stays in the graveyard', () => {
    const s0 = scenario([], { p1: { hand: ['Test Golem', 'Test Own Rot'] }, p2: {}, defs });
    let s = resolveAll(cast(s0, 'Test Own Rot', { targets: [[pl('p1')]], objects: [[find(s0, 'Test Golem', 'hand', 'p1')]] }));
    s = resolveAll(toStep(s, 'end'));
    expect(inZone(s, 'Test Golem', 'graveyard', 'p1')).toBe(true);
    expect(inZone(s, 'Test Golem', 'battlefield', 'p1')).toBe(false);
  });
});

describe('a discard replaced by exile (Rest in Peace): the card that moves itself "from your graveyard" stays in exile (CR 113.6m, 400.7, 701.9a)', () => {
  const GOLEM = card('Test Golem', 'Artifact Creature — Golem', 'When a spell or ability an opponent controls causes you to discard this card, return this card from your graveyard to the battlefield with a +1/+1 counter on it at the beginning of the next end step.', '{0}', ['2', '2']);
  const RIP = card('Test Void', 'Enchantment', 'If a card or token would be put into a graveyard from anywhere, exile it instead.');
  it('the Golem was exiled instead of put into the graveyard: it is not on the battlefield at the end step', () => {
    const s0 = scenario([], { p1: { hand: ['Test Golem'] }, p2: { hand: ['Test Mind Rot'], battlefield: ['Test Void'] }, defs: [GOLEM, ROT, RIP] });
    let s = p2Casts(s0, 'Test Mind Rot', [pl('p1')]);
    expect(inZone(s, 'Test Golem', 'graveyard', 'p1')).toBe(false);
    s = resolveAll(toStep(s, 'end'));
    expect(inZone(s, 'Test Golem', 'battlefield', 'p1')).toBe(false);
  });
  it('Ajani\'s Last Stand shape: an effect that never moves the card still triggers from exile (the discard happened)', () => {
    const STAND = card('Test Last Stand', 'Enchantment', 'When a spell or ability an opponent controls causes you to discard this card, if you control a Plains, create a 4/4 white Avatar creature token with flying.');
    const s0 = scenario([], { p1: { hand: ['Test Last Stand'], battlefield: ['Plains'] }, p2: { hand: ['Test Mind Rot'], battlefield: ['Test Void'] }, defs: [STAND, ROT, RIP] });
    const s = p2Casts(s0, 'Test Mind Rot', [pl('p1')]);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1').length).toBe(1);
  });
});

describe('"When a spell or ability an opponent controls causes you to discard this card, if you control a Plains, create a 4/4 white Avatar creature token with flying." (Ajani\'s Last Stand; CR 603.4, 701.9a)', () => {
  const STAND = card('Test Last Stand', 'Enchantment', 'When a spell or ability an opponent controls causes you to discard this card, if you control a Plains, create a 4/4 white Avatar creature token with flying.');
  const defs = [STAND, ROT];
  it('has no manual part', () => expect(full(STAND)).toBe(true));
  it('with a Plains the token is created', () => {
    const s0 = scenario([], { p1: { hand: ['Test Last Stand'], battlefield: ['Plains'] }, p2: { hand: ['Test Mind Rot'] }, defs });
    const s = p2Casts(s0, 'Test Mind Rot', [pl('p1')]);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1').length).toBe(1);
  });
  it('the negative case: without a Plains there is no token (the intervening "if" is false)', () => {
    const s0 = scenario([], { p1: { hand: ['Test Last Stand'], battlefield: ['Test Island'] }, p2: { hand: ['Test Mind Rot'] }, defs: [...defs, card('Test Island', 'Land — Island', '')] });
    const s = p2Casts(s0, 'Test Mind Rot', [pl('p1')]);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token').length).toBe(0);
  });
});

describe('"If a spell or ability an opponent controls causes you to discard this card, put it onto the battlefield with two +1/+1 counters on it instead of putting it into your graveyard." (Dodecapod; CR 701.9a, 614.1a, 122.1)', () => {
  const POD = card('Test Pod', 'Creature — Crab', 'If a spell or ability an opponent controls causes you to discard this card, put it onto the battlefield with two +1/+1 counters on it instead of putting it into your graveyard.', '{0}', ['3', '3']);
  const defs = [POD, ROT, OWN_ROT];
  it('has no manual part', () => expect(full(POD)).toBe(true));
  it('discarded by an opponent\'s spell: it enters the battlefield with two +1/+1 counters, not the graveyard', () => {
    const s0 = scenario([], { p1: { hand: ['Test Pod'] }, p2: { hand: ['Test Mind Rot'] }, defs });
    const s = p2Casts(s0, 'Test Mind Rot', [pl('p1')]);
    expect(inZone(s, 'Test Pod', 'battlefield', 'p1')).toBe(true);
    expect(inZone(s, 'Test Pod', 'graveyard', 'p1')).toBe(false);
    expect(s.objects[find(s, 'Test Pod', 'battlefield', 'p1')]!.counters['+1/+1']).toBe(2);
  });
  it('the negative case: discarded to your own spell, it goes to the graveyard', () => {
    const s0 = scenario([], { p1: { hand: ['Test Pod', 'Test Own Rot'] }, p2: {}, defs });
    const s = resolveAll(cast(s0, 'Test Own Rot', { targets: [[pl('p1')]], objects: [[find(s0, 'Test Pod', 'hand', 'p1')]] }));
    expect(inZone(s, 'Test Pod', 'graveyard', 'p1')).toBe(true);
    expect(inZone(s, 'Test Pod', 'battlefield', 'p1')).toBe(false);
  });
});

describe('the Keepers: "{T}: Choose target opponent who ... than you do as you activate this ability. <effect>" (CR 115.1, 601.2c, 608.2b, 102.3)', () => {
  const FLAME = card('Test Keeper Flame', 'Creature — Human', '{0}, {T}: Choose target opponent who has more life than you do as you activate this ability. Test Keeper Flame deals 2 damage to that player.', '{0}', ['1', '1']);
  const BEASTS = card('Test Keeper Beasts', 'Creature — Human', '{0}, {T}: Choose target opponent who controls more creatures than you do as you activate this ability. Create a 2/2 green Beast creature token.', '{0}', ['1', '1']);
  const MIND = card('Test Keeper Mind', 'Creature — Human', '{0}, {T}: Choose target opponent who has at least two more cards in hand than you do as you activate this ability. Draw a card.', '{0}', ['1', '1']);
  const DEAD = card('Test Keeper Dead', 'Creature — Human', '{0}, {T}: Choose target opponent who has at least two fewer creature cards in their graveyard than you do as you activate this ability. Destroy target nonblack creature that player controls.', '{0}', ['1', '1']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2'], ['G']);
  const defs = [FLAME, BEASTS, MIND, DEAD, BEAR];
  const act0 = (s: GameState, name: string): ReturnType<typeof activatedAbilities> => activatedAbilities(s, s.objects[find(s, name, 'battlefield', 'p1')]!);
  const activate = (s: GameState, name: string, targets: unknown[][]): GameState => {
    const src = find(s, name, 'battlefield', 'p1');
    return resolveAll(drive(act(s, { type: 'activate', player: 'p1', source: src, ability: act0(s, name)[0]!.key }), { targets: targets as never }));
  };
  it('every Keeper is full', () => { for (const d of [FLAME, BEASTS, MIND, DEAD]) expect(full(d), d.name).toBe(true); });
  it('life: with an opponent who has more life the ability deals 2 damage to that player', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Keeper Flame'] }, p2: {}, defs });
    setLife(s0, 'p1', 15);
    const s = activate(s0, 'Test Keeper Flame', [[pl('p2')]]);
    expect(lifeOf(s, 'p2')).toBe(18);
  });
  it('the negative case, life: with no opponent who has more life, the target cannot be chosen and nothing happens', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Keeper Flame'] }, p2: {}, defs });
    setLife(s0, 'p2', 20);
    setLife(s0, 'p1', 20);
    const src = find(s0, 'Test Keeper Flame', 'battlefield', 'p1');
    expect(() => act(s0, { type: 'activate', player: 'p1', source: src, ability: act0(s0, 'Test Keeper Flame')[0]!.key })).toThrow(/target/i); // CR 601.2c: no legal target, so it cannot be activated
  });
  it('the negative case, creatures: an opponent who controls as many creatures as you cannot be chosen', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Keeper Beasts', 'Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] }, defs });
    const src = find(s0, 'Test Keeper Beasts', 'battlefield', 'p1');
    expect(() => act(s0, { type: 'activate', player: 'p1', source: src, ability: act0(s0, 'Test Keeper Beasts')[0]!.key })).toThrow(/target/i);
  });
  it('the negative case, hand: one card more is not enough (at least two more)', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Keeper Mind'], hand: ['Plains'] }, p2: { hand: ['Plains', 'Plains'] }, defs });
    const src = find(s0, 'Test Keeper Mind', 'battlefield', 'p1');
    expect(() => act(s0, { type: 'activate', player: 'p1', source: src, ability: act0(s0, 'Test Keeper Mind')[0]!.key })).toThrow(/target/i);
  });
  it('the comparison is judged only as the ability is activated (rulings 2009-10-01): if it no longer holds on resolution the ability still resolves', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Keeper Flame'] }, p2: {}, defs });
    setLife(s0, 'p1', 15);
    const src = find(s0, 'Test Keeper Flame', 'battlefield', 'p1');
    const onStack = drive(act(s0, { type: 'activate', player: 'p1', source: src, ability: act0(s0, 'Test Keeper Flame')[0]!.key }), { targets: [[pl('p2')]] as never });
    setLife(onStack, 'p1', 30); // in response: Alice now has more life than Bob
    expect(lifeOf(resolveAll(onStack), 'p2')).toBe(18);
  });
  it('creatures: only an opponent who controls more creatures than you can be chosen; you get a Beast', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Keeper Beasts'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] }, defs });
    const s = activate(s0, 'Test Keeper Beasts', [[pl('p2')]]);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1').length).toBe(1);
  });
  it('hand: at least two more cards in hand than you', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Keeper Mind'], hand: ['Plains'] }, p2: { hand: ['Plains', 'Plains', 'Plains'] }, defs });
    const before = s0.zones.hand.p1!.length;
    const s = activate(s0, 'Test Keeper Mind', [[pl('p2')]]);
    expect(s.zones.hand.p1!.length).toBe(before + 1);
  });
  it('graveyard: at least two fewer creature cards in their graveyard than you; destroys the nonblack creature that player controls', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Keeper Dead'], graveyard: ['Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Bear'] }, defs });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const s = activate(s0, 'Test Keeper Dead', [[pl('p2')], [obj(bear)]]);
    expect(inZone(s, 'Test Bear', 'battlefield', 'p2')).toBe(false);
    expect(inZone(s, 'Test Bear', 'graveyard', 'p2')).toBe(true);
  });
});

describe('"Whenever a creature card leaves an opponent\'s graveyard, you may discard a card. If you do, return this card from your graveyard to your hand." (Erebos\'s Titan; CR 400.3, 603.6c, 113.6k)', () => {
  const TITAN = card('Test Titan', 'Creature — Giant', 'Whenever a creature card leaves an opponent\'s graveyard, you may discard a card. If you do, return this card from your graveyard to your hand.', '{0}', ['5', '5']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2'], ['G']);
  const REANIMATE = card('Test Reanimate', 'Sorcery', 'Return target creature card from a graveyard to the battlefield under your control.');
  const defs = [TITAN, BEAR, REANIMATE];
  it('has no manual part', () => expect(full(TITAN)).toBe(true));
  it('a creature card leaves an opponent\'s graveyard: discard a card, and the Titan returns from your graveyard to your hand', () => {
    const s0 = scenario([], { p1: { hand: ['Test Reanimate', 'Plains'], graveyard: ['Test Titan'] }, p2: { graveyard: ['Test Bear'] }, defs });
    const bear = find(s0, 'Test Bear', 'graveyard', 'p2');
    const s = resolveAll(cast(s0, 'Test Reanimate', { targets: [[obj(bear)]] }), { yes: [true] });
    expect(inZone(s, 'Test Titan', 'hand', 'p1')).toBe(true);
  });
  it('the negative case: declining the discard leaves the Titan in the graveyard', () => {
    const s0 = scenario([], { p1: { hand: ['Test Reanimate', 'Plains'], graveyard: ['Test Titan'] }, p2: { graveyard: ['Test Bear'] }, defs });
    const bear = find(s0, 'Test Bear', 'graveyard', 'p2');
    const s = resolveAll(cast(s0, 'Test Reanimate', { targets: [[obj(bear)]] }), { yes: [false] });
    expect(inZone(s, 'Test Titan', 'graveyard', 'p1')).toBe(true);
  });
  it('the negative case: a creature card leaving YOUR graveyard does not trigger it', () => {
    const s0 = scenario([], { p1: { hand: ['Test Reanimate', 'Plains'], graveyard: ['Test Titan', 'Test Bear'] }, p2: {}, defs });
    const bear = find(s0, 'Test Bear', 'graveyard', 'p1');
    const s = resolveAll(cast(s0, 'Test Reanimate', { targets: [[obj(bear)]] }), { yes: [true] });
    expect(inZone(s, 'Test Titan', 'graveyard', 'p1')).toBe(true);
  });
});
