/**
 * Commander replacement worker, round edh-j-396: the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented names, the
 * card's wording, design 6.10), 4-player games, each with its negative cases. CR cites from memory (unverified).
 *
 *   CR 120.1, 700.4, 603.4, 108.4   "At the beginning of each end step, if a creature dealt damage by this creature this turn died, put that card onto the battlefield under your control.
 *                                   Sacrifice it when you lose control of this creature." (Krovikan Vampire)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, find, mpScenario, pass, passUntil } from '../../m12/rules/helpers';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const defOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const names = (s: GameState, ids: readonly ObjectId[] | undefined): string[] => (ids ?? []).map((id) => defOf(s, id));
const onField = (s: GameState, name: string, controller?: string): ObjectId | undefined => s.zones.battlefield.find((id) => defOf(s, id) === name && (controller === undefined || s.objects[id]!.controller === controller));
const passUntilPriority = (s0: GameState, player: string): GameState => { let s = s0; for (let guard = 0; guard < 8 && !(s.pending?.kind === 'priority' && s.pending.player === player); guard++) s = pass(s); return s; };
const toStep = (s: GameState, step: string): GameState => passUntil(s, (x) => x.turn.step === step && x.pending?.kind === 'priority', `the ${step} step`);
const castAs = (s: GameState, name: string, player: string, picks: Parameters<typeof settle>[1] = {}): GameState => settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never), picks);

describe('CR 120.1, 700.4, 603.4, 108.4: "At the beginning of each end step, if a creature dealt damage by this creature this turn died, put that card onto the battlefield under your control. Sacrifice it when you lose control of this creature." (Krovikan Vampire)', () => {
  const VAMPIRE = card('Test Dusk Vampire', 'Creature — Vampire', '{T}: This creature deals 1 damage to target creature.\nAt the beginning of each end step, if a creature dealt damage by this creature this turn died, put that card onto the battlefield under your control. Sacrifice it when you lose control of this creature.', ['2', '2']);
  const PINGER = card('Test Other Pinger', 'Creature — Wizard', '{T}: This creature deals 1 damage to target creature.', ['1', '1']);
  const GRUNT = card('Test Grunt', 'Creature — Goblin', '', ['1', '1']);
  const GRUNT2 = card('Test Second Grunt', 'Creature — Goblin', '', ['1', '1']);
  const BYSTANDER = card('Test Bystander', 'Creature — Human', '', ['2', '2']);
  const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
  const EXILE = card('Test Banish', 'Instant', 'Exile target creature.');
  const USURP = card('Test Usurp', 'Instant', 'Gain control of target creature.');
  const start = (): GameState => mpScenario({ defs: [VAMPIRE, PINGER, GRUNT, GRUNT2, BYSTANDER, DOOM, EXILE, USURP], zones: { p1: { battlefield: ['Test Dusk Vampire', 'Test Bystander', 'Test Other Pinger'], hand: ['Test Doom', 'Test Banish'] }, p2: { battlefield: ['Test Grunt', 'Test Second Grunt'], hand: ['Test Usurp'] } } });
  const target = (id: ObjectId) => ({ targets: [{ kind: 'object', id }] }) as never;
  /** `who` (a battlefield creature) pings `victim`; the ability resolves. */
  const pingWith = (s0: GameState, who: string, victim: string): GameState => {
    const src = onField(s0, who)!;
    const a = legalActions(s0, 'p1').find((x) => x.kind === 'activate' && (x as { object?: ObjectId }).object === src)!;
    return resolveAll(settle(act(s0, a.action as never), target(onField(s0, victim)!)));
  };
  const toEnd = (s: GameState): GameState => resolveAll(toStep(s, 'end'));
  it('is full', () => expect(full(VAMPIRE)).toBe(true));
  it('the creature it dealt damage to this turn that died returns under your control at the beginning of the end step, not before', () => {
    const s1 = pingWith(start(), 'Test Dusk Vampire', 'Test Grunt');
    expect(names(s1, s1.zones.graveyard['p2'])).toContain('Test Grunt');
    expect(onField(s1, 'Test Grunt')).toBeUndefined();
    const s2 = toEnd(s1);
    const grunt = onField(s2, 'Test Grunt')!;
    expect(grunt).toBeDefined();
    expect(s2.objects[grunt]!.controller).toBe('p1');
    expect(s2.objects[grunt]!.owner).toBe('p2');
  });
  it('every such creature returns: one it damaged and a second one it damaged on another occasion (the vampire untaps between)', () => {
    const s1 = pingWith(start(), 'Test Dusk Vampire', 'Test Grunt');
    const s2 = resolveAll(castAs(s1, 'Test Doom', 'p1', target(onField(s1, 'Test Second Grunt')!)));
    const s3 = toEnd(s2);
    expect(onField(s3, 'Test Grunt', 'p1')).toBeDefined();
    expect(onField(s3, 'Test Second Grunt')).toBeUndefined(); // destroyed without damage from the vampire
  });
  it('when the vampire leaves the battlefield afterwards, you sacrifice the returned creature (it goes to its owner\'s graveyard)', () => {
    const s2 = toEnd(pingWith(start(), 'Test Dusk Vampire', 'Test Grunt'));
    const s3 = resolveAll(castAs(s2, 'Test Doom', 'p1', target(onField(s2, 'Test Dusk Vampire')!)));
    expect(onField(s3, 'Test Dusk Vampire')).toBeUndefined();
    expect(onField(s3, 'Test Grunt')).toBeUndefined();
    expect(names(s3, s3.zones.graveyard['p2'])).toContain('Test Grunt');
    expect(onField(s3, 'Test Bystander', 'p1')).toBeDefined();
  });
  it('when another player gains control of the vampire, you sacrifice the returned creature', () => {
    const s2 = toEnd(pingWith(start(), 'Test Dusk Vampire', 'Test Grunt'));
    const s3 = resolveAll(castAs(passUntilPriority(s2, 'p2'), 'Test Usurp', 'p2', target(onField(s2, 'Test Dusk Vampire')!)));
    expect(s3.objects[onField(s3, 'Test Dusk Vampire')!]!.controller).toBe('p2');
    expect(onField(s3, 'Test Grunt')).toBeUndefined();
    expect(names(s3, s3.zones.graveyard['p2'])).toContain('Test Grunt');
  });
  it('negative: losing control of ANOTHER creature does not make you sacrifice it', () => {
    const s2 = toEnd(pingWith(start(), 'Test Dusk Vampire', 'Test Grunt'));
    const s3 = resolveAll(castAs(passUntilPriority(s2, 'p2'), 'Test Usurp', 'p2', target(onField(s2, 'Test Bystander')!)));
    expect(s3.objects[onField(s3, 'Test Bystander')!]!.controller).toBe('p2');
    expect(s3.objects[onField(s3, 'Test Grunt')!]!.controller).toBe('p1');
  });
  it('negative: a creature that died without being dealt damage by the vampire this turn is not returned', () => {
    const s0 = start();
    const s1 = resolveAll(castAs(s0, 'Test Doom', 'p1', target(onField(s0, 'Test Grunt')!)));
    const s2 = toEnd(s1);
    expect(onField(s2, 'Test Grunt')).toBeUndefined();
    expect(names(s2, s2.zones.graveyard['p2'])).toContain('Test Grunt');
  });
  it('negative: a creature another source dealt damage to is not returned (damage by the other pinger is not damage by the vampire)', () => {
    const s1 = pingWith(start(), 'Test Other Pinger', 'Test Grunt');
    expect(names(s1, s1.zones.graveyard['p2'])).toContain('Test Grunt');
    const s2 = toEnd(s1);
    expect(onField(s2, 'Test Grunt')).toBeUndefined();
    expect(names(s2, s2.zones.graveyard['p2'])).toContain('Test Grunt');
  });
  it('negative: a creature the vampire damaged that was exiled instead of dying is not returned', () => {
    const s0 = start();
    const s1 = pingWith(s0, 'Test Dusk Vampire', 'Test Bystander'); // 1 damage on a 2/2, still alive
    const s2 = resolveAll(castAs(s1, 'Test Banish', 'p1', target(onField(s1, 'Test Bystander')!)));
    expect(onField(s2, 'Test Bystander')).toBeUndefined();
    const s3 = toEnd(s2);
    expect(onField(s3, 'Test Bystander')).toBeUndefined();
  });
  it('negative: damage dealt on an earlier turn does not count: a creature damaged by the vampire on a turn before it died is not returned', () => {
    const s1 = pingWith(start(), 'Test Dusk Vampire', 'Test Bystander'); // 1 damage on a 2/2
    const s2 = toEnd(s1); // the bystander is alive: nothing returns
    expect(onField(s2, 'Test Bystander', 'p1')).toBeDefined();
    const s3 = passUntilPriority(toStep(s2, 'upkeep'), 'p1'); // the next turn is the opponent's
    expect(s3.turn.number).toBeGreaterThan(s1.turn.number);
    const s4 = resolveAll(castAs(s3, 'Test Doom', 'p1', target(onField(s3, 'Test Bystander')!)));
    expect(names(s4, s4.zones.graveyard['p1'])).toContain('Test Bystander');
    const s5 = toEnd(s4);
    expect(onField(s5, 'Test Bystander')).toBeUndefined();
  });
});
