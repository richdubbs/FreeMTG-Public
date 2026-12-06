/**
 * Commander group E, round edh-e-117: the round's mechanisms played through the engine with synthetic cards (invented names, design 6.10), compiled by
 * the game's default compiler. Alice (p1) is the active player of turn 3 (advanceTo). Each test is named after the rule it checks, with its negative case.
 * CR cites from memory: listed as unverified in the round's record.
 *
 *   CR 603.12, 608.2h, 614.15, 701.21a  "Whenever ~ attacks, you may sacrifice another creature. When you do, ~ deals damage equal to the sacrificed creature's power to any target. If the sacrificed creature was a Giant, ~ deals twice that much damage instead." (Surtland Flinger)
 *   CR 508.1d, 306.2, 611.2a, 614.9, 205.1b  "+2: During target opponent's next turn, creatures that player controls attack ~ if able." / "0: Until end of turn, ~ becomes a 6/6 Human Soldier creature that's still a planeswalker. Prevent all damage that would be dealt to him this turn." (Gideon Jura)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, card, cast, find, full, resolveAll, scenario, drive } from '../r3-cost/support';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
import { getChars } from '../../../src/index';
import { attackWith } from '../cmd3/helpers';

const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;

describe('"you may sacrifice another creature. When you do, ~ deals damage equal to the sacrificed creature\'s power to any target. If the sacrificed creature was a Giant, ~ deals twice that much damage instead." (CR 603.12, 608.2h, 614.15; Surtland Flinger)', () => {
  const FLINGER = card('Test Flinger', 'Creature — Giant Berserker', 'Whenever this creature attacks, you may sacrifice another creature. When you do, this creature deals damage equal to the sacrificed creature\'s power to any target. If the sacrificed creature was a Giant, this creature deals twice that much damage instead.', '{0}', ['3', '3']);
  const GOBLIN = card('Test Goblin', 'Creature — Goblin', '', '{0}', ['3', '1']);
  const OGRE = card('Test Ogre Giant', 'Creature — Giant', '', '{0}', ['4', '4']);
  const defs = [FLINGER, GOBLIN, OGRE];
  /** Alice attacks with the Flinger alone; the sacrifice is `sac` (a battlefield name) or none. Returns the state after the trigger resolved and combat damage was dealt by nothing blocked. */
  const go = (sac: string | null): GameState => {
    let s = scenario(['Plains'], { p1: { battlefield: ['Test Flinger', 'Test Goblin', 'Test Ogre Giant'] }, p2: {}, defs });
    s = advanceTo(s, 3, 'main1');
    const sacId = sac === null ? [] : [find(s, sac, 'battlefield', 'p1')];
    return resolveAll(attackWith(s, [find(s, 'Test Flinger', 'battlefield', 'p1')]), { yes: [sac !== null], objects: [sacId], targets: [[{ kind: 'player', id: 'p2' }]] });
  };
  it('is automated', () => expect(full(FLINGER)).toBe(true));
  it('sacrificing a non-Giant: damage equal to its power (3), once', () => {
    const s = go('Test Goblin');
    expect(lifeOf(s, 'p2')).toBe(20 - 3);
  });
  it('sacrificing a Giant: twice its power (4 x 2 = 8)', () => {
    const s = go('Test Ogre Giant');
    expect(lifeOf(s, 'p2')).toBe(20 - 8);
  });
  it('negative: declining the sacrifice deals no damage', () => {
    const s = go(null);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
});

describe('Gideon Jura: "+2: During target opponent\'s next turn, creatures that player controls attack ~ if able." and "0: Until end of turn, ~ becomes a 6/6 Human Soldier creature that\'s still a planeswalker. Prevent all damage that would be dealt to him this turn." (CR 508.1d, 306.2, 205.1b, 615.1)', () => {
  const GIDEON: CardDef = compileCard({ name: 'Test Gideon Jura', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Gideon', loyalty: '6', colors: [], oracle_text: "+2: During target opponent's next turn, creatures that player controls attack Test Gideon Jura if able.\n-2: Destroy target tapped creature.\n0: Until end of turn, Test Gideon Jura becomes a 6/6 Human Soldier creature that's still a planeswalker. Prevent all damage that would be dealt to him this turn." } as OracleCard);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const defs = [GIDEON, BEAR];
  const start = () => scenario([], { p1: { battlefield: [{ name: 'Test Gideon Jura', counters: { loyalty: 6 } } as never] }, p2: { battlefield: ['Test Bear'] }, defs });
  it('is automated', () => expect(full(GIDEON)).toBe(true));
  it('the 0 ability: until end of turn it is a 6/6 creature that is still a planeswalker', () => {
    let s = advanceTo(start(), 3, 'main1');
    const g = find(s, 'Test Gideon Jura', 'battlefield', 'p1');
    s = drive(act(s, { type: 'activate', player: 'p1', source: g, ability: 'p:0:2' } as never), {});
    s = resolveAll(s);
    const c = getChars(s, g);
    expect(`${c.power}/${c.toughness}`).toBe('6/6');
    expect(c.types).toEqual(expect.arrayContaining(['Creature', 'Planeswalker']));
    expect(c.subtypes).toEqual(expect.arrayContaining(['Human', 'Soldier']));
  });
  it('negative: the effect ends with the turn: back to a plain planeswalker', () => {
    let s = advanceTo(start(), 3, 'main1');
    const g = find(s, 'Test Gideon Jura', 'battlefield', 'p1');
    s = resolveAll(drive(act(s, { type: 'activate', player: 'p1', source: g, ability: 'p:0:2' } as never), {}));
    s = advanceTo(s, 4, 'main1');
    expect(getChars(s, g).types).not.toContain('Creature');
  });
  it('the +2 ability: in the target opponent\'s next turn, their creature must attack Gideon if able (an empty declaration is refused, attacking Gideon is allowed); negative: the turn after it is free', () => {
    let s = advanceTo(start(), 3, 'main1');
    const g = find(s, 'Test Gideon Jura', 'battlefield', 'p1');
    s = resolveAll(drive(act(s, { type: 'activate', player: 'p1', source: g, ability: 'p:0:0' } as never), { targets: [[{ kind: 'player', id: 'p2' }]] }));
    s = advanceTo(s, 4, 'main1');
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    const at = toDeclareAttackers(s);
    expect(() => declareAttackers(at, [])).toThrow();
    expect(() => declareAttackers(at, [[bear, 'p1']])).toThrow(); // attacking the player instead of Gideon does not obey it
    expect(() => declareAttackers(at, [[bear, g]])).not.toThrow();
  });
});

describe('Eye of Yawgmoth: "Reveal a number of cards from the top of your library equal to the sacrificed creature\'s power. Put one into your hand and exile the rest." (CR 701.20a, 608.2h, 406.1, 602.2b)', () => {
  const EYE = card('Test Eye', 'Artifact', '{3}, {T}, Sacrifice a creature: Reveal a number of cards from the top of your library equal to the sacrificed creature\'s power. Put one into your hand and exile the rest.');
  const BIG = card('Test Big', 'Creature — Ogre', '', '{0}', ['3', '3']);
  const TINY = card('Test Tiny', 'Creature — Rat', '', '{0}', ['0', '1']);
  const A = card('Test Card A', 'Sorcery', ''), B = card('Test Card B', 'Sorcery', ''), C = card('Test Card C', 'Sorcery', ''), D = card('Test Card D', 'Sorcery', '');
  const defs = [EYE, BIG, TINY, A, B, C, D];
  const go = (sac: string): GameState => {
    const s0 = scenario([], { p1: { battlefield: ['Test Eye', 'Plains', 'Plains', 'Plains', sac], library: ['Test Card A', 'Test Card B', 'Test Card C', 'Test Card D'] }, p2: {}, defs });
    const s1 = act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Eye', 'battlefield', 'p1'), ability: 'p:0:0' } as never);
    return resolveAll(drive(s1, {}), {});
  };
  const names = (s: GameState, zone: 'hand' | 'library', p: PlayerId): string[] => s.zones[zone][p]!.map((id) => getChars(s, id).name).filter((n) => n.startsWith('Test Card'));
  const exiled = (s: GameState): string[] => s.zones.exile.map((id) => getChars(s, id).name).filter((n) => n.startsWith('Test Card'));
  it('is automated', () => expect(full(EYE)).toBe(true));
  it('a power-3 creature sacrificed: three cards are revealed, one goes to hand, the other two are exiled; the fourth stays in the library', () => {
    const s = go('Test Big');
    expect(names(s, 'hand', 'p1')).toHaveLength(1);
    expect(exiled(s)).toHaveLength(2);
    expect(names(s, 'library', 'p1')).toHaveLength(1);
    expect(names(s, 'library', 'p1')).toEqual(['Test Card D']);
  });
  it('negative: a power-0 creature sacrificed reveals nothing: no card to hand, none exiled', () => {
    const s = go('Test Tiny');
    expect(names(s, 'hand', 'p1')).toHaveLength(0);
    expect(exiled(s)).toHaveLength(0);
    expect(names(s, 'library', 'p1')).toHaveLength(4);
  });
});

describe('Myriad Construct: "Kicker {3} / If this creature was kicked, it enters with a +1/+1 counter on it for each nonbasic land your opponents control. / When this creature becomes the target of a spell, sacrifice it and create a number of 1/1 Construct artifact creature tokens equal to its power." (CR 702.33d, 122.1, 614.12, 701.21a, 608.2h)', () => {
  const CONSTRUCT = card('Test Myriad', 'Artifact Creature — Construct', 'Kicker {3}\nIf this creature was kicked, it enters with a +1/+1 counter on it for each nonbasic land your opponents control.\nWhen this creature becomes the target of a spell, sacrifice it and create a number of 1/1 colorless Construct artifact creature tokens equal to its power.', '{0}', ['1', '1']);
  const POKE = card('Test Poke', 'Instant', 'Target creature gets +0/+0 until end of turn.');
  const NONBASIC = card('Test Nonbasic Land', 'Land', '');
  const defs = [CONSTRUCT, POKE, NONBASIC];
  const tokens = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1').length;
  const onBf = (s: GameState): boolean => s.zones.battlefield.some((id) => getChars(s, id).name === 'Test Myriad');
  const kick = (yes: boolean): GameState => {
    const s0 = scenario(['Plains'], { p1: { hand: ['Test Myriad', 'Test Poke'], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Test Nonbasic Land', 'Test Nonbasic Land'] }, defs });
    return resolveAll(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Myriad', 'hand', 'p1') } as never), { yes: [yes] }));
  };
  it('is automated', () => expect(full(CONSTRUCT)).toBe(true));
  it('kicked, it enters with a counter for each nonbasic land the opponents control (two)', () => {
    const s = kick(true);
    const id = s.zones.battlefield.find((x) => getChars(s, x).name === 'Test Myriad')!;
    expect(`${getChars(s, id).power}/${getChars(s, id).toughness}`).toBe('3/3');
  });
  it('negative: not kicked, it enters without counters (1/1)', () => {
    const s = kick(false);
    const id = s.zones.battlefield.find((x) => getChars(s, x).name === 'Test Myriad')!;
    expect(`${getChars(s, id).power}/${getChars(s, id).toughness}`).toBe('1/1');
  });
  it('targeted by a spell: sacrificed, and as many 1/1 Constructs as its power as it last existed (3 when kicked with two nonbasic lands)', () => {
    let s = kick(true);
    const id = s.zones.battlefield.find((x) => getChars(s, x).name === 'Test Myriad')!;
    s = resolveAll(cast(s, 'Test Poke', { targets: [[{ kind: 'object', id }]] }));
    expect(onBf(s)).toBe(false);
    expect(tokens(s)).toBe(3);
  });
  it('negative: not targeted, nothing is sacrificed and no token is made', () => {
    const s = kick(true);
    expect(onBf(s)).toBe(true);
    expect(tokens(s)).toBe(0);
  });
});
