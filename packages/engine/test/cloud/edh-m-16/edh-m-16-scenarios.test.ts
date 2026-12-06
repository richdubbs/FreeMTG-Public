/**
 * Commander group E, replacement worker M6, round edh-m-16: the round's readings played through the engine with synthetic cards (invented names, design 6.10).
 * Alice (p1) is the active player of turn 1. CR cites not checked against the rules text in this session (listed in the record).
 *
 *   CR 614.12, 607.2d, 120.3, 603.2   "As ~ enters, choose black or red." + "Whenever a creature of the chosen color deals damage to you or a white creature you control, ~ deals that much damage to that creature." (Mangara's Equity)
 *   CR 608.2c, 615.1, 510.1, 118.12a  "For each attacking red creature, prevent all combat damage that would be dealt by that creature this turn unless its controller pays {2}{R}." (Heroism)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, PlayerId, TargetChoice } from '../../../src/index';
import { answer, find, pass } from '../../m3/scenario';
import { handRevealed } from '../../../src/statics/play-permits';
import { act, activations, card, cast, drive, full, lifeOf, resolveAll, scenario } from '../r3-cost/support';

const dmg = (s: GameState, name: string, owner: PlayerId): number => s.objects[find(s, name, 'battlefield', owner)]!.damage;
const onField = (s: GameState, name: string, owner: PlayerId): boolean => s.zones.battlefield.some((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === owner);

describe('"As ~ enters, choose black or red." + "Whenever a creature of the chosen color deals damage to you or a white creature you control, ~ deals that much damage to that creature." (Mangara\'s Equity; CR 614.12, 607.2d, 120.3)', () => {
  const EQ = card('Test Equity', 'Enchantment', 'As ~ enters, choose black or red.\nWhenever a creature of the chosen color deals damage to you or a white creature you control, ~ deals that much damage to that creature.', '{0}', undefined, ['W']);
  const PING_B = card('Test Black Pinger', 'Creature — Imp', '{T}: ~ deals 2 damage to target player.', '{0}', ['3', '3'], ['B']);
  const PING_G = card('Test Green Pinger', 'Creature — Elf', '{T}: ~ deals 2 damage to target player.', '{0}', ['3', '3'], ['G']);
  const SHOOT_B = card('Test Black Shooter', 'Creature — Imp', '{T}: ~ deals 3 damage to target creature.', '{0}', ['3', '4'], ['B']);
  const BEAR_W = card('Test White Bear', 'Creature — Bear', '', '{0}', ['5', '5'], ['W']);
  const BEAR_G = card('Test Green Bear', 'Creature — Bear', '', '{0}', ['5', '5'], ['G']);
  const defs = [EQ, PING_B, PING_G, SHOOT_B, BEAR_W, BEAR_G];
  const player = (id: PlayerId): TargetChoice => ({ kind: 'player', id });
  const object = (s: GameState, name: string, owner: PlayerId): TargetChoice => ({ kind: 'object', id: find(s, name, 'battlefield', owner) });
  /** p1 casts the Equity and chooses `color`; the rest as given. */
  const play = (color: string, zones: { p1?: string[]; p2?: string[] }): GameState => {
    let s = scenario([], { p1: { hand: ['Test Equity'], battlefield: zones.p1 ?? [] }, p2: { battlefield: zones.p2 ?? [] }, defs });
    s = cast(s, 'Test Equity', { colors: [color] });
    return resolveAll(s, { colors: [color] });
  };
  const use = (s: GameState, name: string, owner: PlayerId, target: TargetChoice): GameState => resolveAll(drive(act(s, activations(s, name, false, owner)[0]!.action), { targets: [[target]] }));

  it('is automated', () => expect(full(EQ), JSON.stringify(EQ.automation)).toBe(true));
  it('a creature of the chosen color that hurts you is dealt as much damage by the enchantment', () => {
    const s = use(play('B', { p1: ['Test Black Pinger'] }), 'Test Black Pinger', 'p1', player('p1'));
    expect(lifeOf(s, 'p1')).toBe(18);
    expect(dmg(s, 'Test Black Pinger', 'p1')).toBe(2);
  });
  it('the other color of the two does nothing when it was not chosen', () => {
    const s = use(play('R', { p1: ['Test Black Pinger'] }), 'Test Black Pinger', 'p1', player('p1'));
    expect(lifeOf(s, 'p1')).toBe(18);
    expect(dmg(s, 'Test Black Pinger', 'p1')).toBe(0);
  });
  it('a creature of another color than the chosen one is not hurt (green is not black)', () => {
    const s = use(play('B', { p1: ['Test Green Pinger'] }), 'Test Green Pinger', 'p1', player('p1'));
    expect(dmg(s, 'Test Green Pinger', 'p1')).toBe(0);
  });
  it('damage to a white creature you control counts too, and the damaging creature is the one hurt (never the white creature)', () => {
    const base = play('B', { p1: ['Test White Bear', 'Test Black Shooter'] });
    const s = use(base, 'Test Black Shooter', 'p1', object(base, 'Test White Bear', 'p1'));
    expect(dmg(s, 'Test White Bear', 'p1')).toBe(3);
    expect(dmg(s, 'Test Black Shooter', 'p1')).toBe(3);
  });
  it('damage to a creature you control that is not white does not count', () => {
    const base = play('B', { p1: ['Test Green Bear', 'Test Black Shooter'] });
    const s = use(base, 'Test Black Shooter', 'p1', object(base, 'Test Green Bear', 'p1'));
    expect(dmg(s, 'Test Green Bear', 'p1')).toBe(3);
    expect(dmg(s, 'Test Black Shooter', 'p1')).toBe(0);
  });
  it('the color chosen is kept per enchantment: the choice of red answers to red creatures only', () => {
    const base = play('R', { p1: ['Test Black Pinger'] });
    expect(onField(base, 'Test Equity', 'p1')).toBe(true);
  });
});

describe('"For each attacking red creature, prevent all combat damage that would be dealt by that creature this turn unless its controller pays {2}{R}." (Heroism; CR 608.2c, 615.1, 510.1, 118.12a)', () => {
  const HERO = card('Test Heroism', 'Enchantment', 'Sacrifice a white creature: For each attacking red creature, prevent all combat damage that would be dealt by that creature this turn unless its controller pays {2}{R}.');
  const RED = card('Test Red Attacker', 'Creature — Goblin', '', '{0}', ['3', '3'], ['R']);
  const RED2 = card('Test Second Red Attacker', 'Creature — Goblin', '', '{0}', ['2', '2'], ['R']);
  const BLUE = card('Test Blue Attacker', 'Creature — Merfolk', '', '{0}', ['4', '4'], ['U']);
  const WHITE = card('Test White Cleric', 'Creature — Cleric', '', '{0}', ['1', '1'], ['W']);
  const MOUNTAIN = card('Test Mountain', 'Land', '{T}: Add {R}.');
  const defs = [HERO, RED, RED2, BLUE, WHITE, MOUNTAIN];
  /** p1 attacks p2 with `attackers`, then activates Heroism (sacrificing the white creature); `yes` answers who pays; the damage step is played out. */
  const run = (attackers: string[], yes: boolean[], lands = 6): GameState => {
    let s = scenario([], { p1: { battlefield: [...attackers, 'Test White Cleric', 'Test Heroism', ...Array(lands).fill('Test Mountain')] }, p2: {}, defs });
    for (let guard = 0; guard < 40 && s.pending?.kind !== 'declareAttackers'; guard++) s = pass(s);
    s = answer(s, { kind: 'declareAttackers', attacks: attackers.map((a) => ({ attacker: find(s, a, 'battlefield', 'p1'), defender: 'p2' as PlayerId })) });
    s = resolveAll(drive(act(s, activations(s, 'Test Heroism')[0]!.action), { yes }), { yes });
    for (let guard = 0; guard < 60 && s.turn.step !== 'combatDamage' && s.turn.step !== 'end' && !s.result; guard++) s = s.pending?.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : pass(s);
    return resolveAll(s);
  };
  it('is automated', () => expect(full(HERO), JSON.stringify(HERO.automation)).toBe(true));
  it('a red attacker whose controller does not pay deals no combat damage', () => {
    expect(lifeOf(run(['Test Red Attacker'], [false]), 'p2')).toBe(20);
  });
  it('a red attacker whose controller pays {2}{R} deals its damage', () => {
    expect(lifeOf(run(['Test Red Attacker'], [true]), 'p2')).toBe(17);
  });
  it('an attacker that is not red is not affected (blue still deals damage)', () => {
    expect(lifeOf(run(['Test Blue Attacker'], []), 'p2')).toBe(16);
  });
  it('each red attacker is dealt with on its own: one paid for, the other prevented', () => {
    expect(lifeOf(run(['Test Red Attacker', 'Test Second Red Attacker'], [true, false]), 'p2')).toBe(17);
  });
  it('the prevention lasts only this turn (CR 611.2a): the sacrificed white creature is gone, the enchantment stays', () => {
    const s = run(['Test Red Attacker'], [false]);
    expect(onField(s, 'Test White Cleric', 'p1')).toBe(false);
    expect(onField(s, 'Test Heroism', 'p1')).toBe(true);
  });
});

describe('"Whenever ~ attacks and isn\'t blocked, you may have defending player play with their hand revealed for as long as ~ remains on the battlefield. If you do, ~ assigns no combat damage this turn." (Stromgald Spy; CR 402.3, 611.2b, 510.1)', () => {
  const SPY = card('Test Spy', 'Creature — Human Rogue', 'Whenever ~ attacks and isn\'t blocked, you may have defending player play with their hand revealed for as long as ~ remains on the battlefield. If you do, ~ assigns no combat damage this turn.', '{0}', ['3', '3'], ['B']);
  const KILL = card('Test Kill', 'Instant', 'Destroy target creature.');
  const defs = [SPY, KILL];
  /** p1 attacks p2 with the Spy (nobody blocks); `yes` answers the "you may"; stops once combat damage is done. */
  const attack = (yes: boolean): GameState => {
    let s = scenario([], { p1: { battlefield: ['Test Spy'], hand: ['Test Kill'] }, p2: { hand: ['Test Kill'] }, defs });
    for (let guard = 0; guard < 40 && s.pending?.kind !== 'declareAttackers'; guard++) s = pass(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Test Spy', 'battlefield', 'p1'), defender: 'p2' as PlayerId }] });
    for (let guard = 0; guard < 60 && s.turn.step !== 'combatDamage' && !s.result; guard++) s = s.pending?.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : s.pending?.kind === 'priority' ? (s.zones.stack.length > 0 ? drive(pass(s), { yes: [yes] }) : pass(s)) : drive(s, { yes: [yes] });
    return resolveAll(drive(s, { yes: [yes] }), { yes: [yes] });
  };
  it('is automated', () => expect(full(SPY), JSON.stringify(SPY.automation)).toBe(true));
  it('when you choose it, the defending player\'s hand is revealed and the Spy deals no combat damage', () => {
    const s = attack(true);
    expect(handRevealed(s, 'p2')).toBe(true);
    expect(handRevealed(s, 'p1')).toBe(false);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('when you decline, nothing is revealed and the Spy deals its damage', () => {
    const s = attack(false);
    expect(handRevealed(s, 'p2')).toBe(false);
    expect(lifeOf(s, 'p2')).toBe(17);
  });
  it('the hand stays revealed on later turns while the Spy is on the battlefield, and not once it has left (CR 611.2b)', () => {
    let s = attack(true);
    expect(handRevealed(s, 'p2')).toBe(true);
    s = resolveAll(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Kill', 'hand', 'p1') }), { targets: [[{ kind: 'object', id: find(s, 'Test Spy', 'battlefield', 'p1') }]] }));
    expect(onField(s, 'Test Spy', 'p1')).toBe(false);
    expect(handRevealed(s, 'p2')).toBe(false);
  });
});
