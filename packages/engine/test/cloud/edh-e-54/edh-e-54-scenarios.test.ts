/**
 * Commander group E, round edh-e-54 (group players-life, second batch): the round's readings played through the engine with synthetic cards (invented names, design 6.10).
 * Alice (p1) is the active player of turn 1, Bob (p2) the other player. CR cites not checked against the rules text in this session unless the record says so.
 *
 *   CR 119.1, 604.3, 613.4a      "~'s power and toughness are each equal to your life total minus the life total of an opponent with the most life." (Roiling Horror)
 *   CR 115.1, 120.1, 608.2b      "{B}: Target player dealt damage by this creature this turn loses 1 life." (Wicked Akuba)
 *   CR 701.9a, 109.5, 603.2      "When a spell or ability an opponent controls causes you to discard this card, that player loses 5 life." (Psychic Purge); "Whenever a spell or ability an opponent controls causes you to discard a card, ..." (Spiritual Focus)
 *   CR 608.2e, 701.21a, 701.9a   "Each player chooses a number of permanents they control equal to ... the fewest, then sacrifices the rest. Each player discards cards the same way." (Balancing Act)
 *   CR 108.3, 109.4, 119.3       "Each player loses life and discards cards equal to the number of permanents they control but don't own." (Blim, Comedic Genius)
 *   CR 205.3i, 305.6, 608.2e     "Each player chooses from the lands they control a land of each basic land type, then sacrifices the rest." (Global Ruin)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type PlayerId } from '../../../src/index';
import { answer } from '../../m3/scenario';
import { act, activations, card, cast, drive, find, full, lifeOf, obj, passBoth, resolveAll, scenario } from '../r3-cost/support';

const pl = (id: PlayerId) => ({ kind: 'player', id }) as never;
const bfNames = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.objects[id]!.defId).sort();
const handSize = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;
const setLife = (s: GameState, p: PlayerId, n: number): void => { s.players.find((x) => x.id === p)!.life = n; };
/** p2 gets priority (p1 passes) and casts the instant, then both pass until the stack is empty. */
const p2Casts = (s0: GameState, name: string, targets: unknown[]): GameState => {
  const s1 = act(s0, { type: 'pass', player: 'p1' });
  return resolveAll(cast(s1, name, { targets: [targets as never] }, 'p2'));
};

describe('"~\'s power and toughness are each equal to your life total minus the life total of an opponent with the most life." (CR 119.1, 604.3, 613.4a)', () => {
  const HORROR = card('Test Horror', 'Creature — Horror', "Test Horror's power and toughness are each equal to your life total minus the life total of an opponent with the most life.", '{0}', ['*', '*']);
  const defs = [HORROR];
  it('has no manual part', () => expect(full(HORROR)).toBe(true));
  it('the difference of your life and the greatest life total among your opponents', () => {
    const s0 = scenario([], { p1: { hand: ['Test Horror'] }, p2: {}, defs });
    setLife(s0, 'p1', 20); setLife(s0, 'p2', 12);
    const s = resolveAll(cast(s0, 'Test Horror'));
    const id = find(s, 'Test Horror', 'battlefield', 'p1');
    expect(getChars(s, id).power).toBe('8');
    expect(getChars(s, id).toughness).toBe('8');
    setLife(s, 'p2', 15); // the opponent's life total is read continuously (ruling 2007-02-01)
    expect(getChars(s, id).power).toBe('5');
  });
  it('the negative case: an opponent with at least as much life as you leaves it with toughness 0 or less, so it is put into its owner\'s graveyard (ruling 2007-02-01)', () => {
    const s0 = scenario([], { p1: { hand: ['Test Horror'] }, p2: {}, defs });
    setLife(s0, 'p1', 15); setLife(s0, 'p2', 20);
    const s = resolveAll(cast(s0, 'Test Horror'));
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Horror')).toBe(false);
    expect(s.zones.graveyard['p1']!.some((id) => s.objects[id]!.defId === 'Test Horror')).toBe(true);
  });
});

describe('"{0}: Target player dealt damage by this creature this turn loses 1 life." (CR 115.1, 120.1, 608.2b)', () => {
  const AKUBA = card('Test Akuba', 'Creature — Spirit', '{T}: Test Akuba deals 1 damage to target player.\n{0}: Target player dealt damage by this creature this turn loses 1 life.', '{0}', ['1', '1']);
  const OTHER = card('Test Pinger', 'Creature — Spirit', '{T}: Test Pinger deals 1 damage to target player.', '{0}', ['1', '1']);
  const defs = [AKUBA, OTHER];
  const start = () => scenario([], { p1: { battlefield: ['Test Akuba', 'Test Pinger'] }, p2: {}, defs });
  const ping = (s: GameState, name: string): GameState => resolveAll(drive(act(s, activations(s, name)[0]!.action), { targets: [[pl('p2')]] }));
  const loseAbility = (s: GameState) => activations(s, 'Test Akuba').filter((a) => !a.label.includes('{T}'));
  it('has no manual part', () => expect(full(AKUBA)).toBe(true));
  it('a player this creature dealt damage to this turn can be targeted: 1 damage, then 1 life lost', () => {
    let s = ping(start(), 'Test Akuba');
    expect(lifeOf(s, 'p2')).toBe(19);
    const a = loseAbility(s);
    expect(a.length).toBeGreaterThan(0);
    s = resolveAll(drive(act(s, a[0]!.action), { targets: [[pl('p2')]] }));
    expect(lifeOf(s, 'p2')).toBe(18);
  });
  it('the negative case: with no damage dealt by this creature this turn there is no legal target (damage from another source does not count)', () => {
    let s = start();
    expect(loseAbility(s).length).toBe(0);
    s = ping(s, 'Test Pinger');
    expect(lifeOf(s, 'p2')).toBe(19);
    expect(loseAbility(s).length).toBe(0);
  });
});

describe('"When a spell or ability an opponent controls causes you to discard this card, that player loses 5 life." (CR 701.9a, 109.5, 603.2)', () => {
  const PURGE = card('Test Purge', 'Sorcery', 'Test Purge deals 1 damage to any target.\nWhen a spell or ability an opponent controls causes you to discard this card, that player loses 5 life.');
  const ROT = card('Test Mind Rot', 'Instant', 'Target player discards a card.');
  const SELF = card('Test Self Rot', 'Instant', 'Target player discards a card.');
  const defs = [PURGE, ROT, SELF];
  it('has no manual part', () => expect(full(PURGE)).toBe(true));
  it('the player who controlled the discarding spell loses 5 life, not the owner of the discarded card', () => {
    const s0 = scenario([], { p1: { hand: ['Test Purge'] }, p2: { hand: ['Test Mind Rot'] }, defs });
    const s = p2Casts(s0, 'Test Mind Rot', [pl('p1')]);
    expect(handSize(s, 'p1')).toBe(0);
    expect(lifeOf(s, 'p2')).toBe(15);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('the negative case: discarding it to your own spell does nothing', () => {
    const s0 = scenario([], { p1: { hand: ['Test Purge', 'Test Self Rot'] }, p2: {}, defs });
    const s = resolveAll(cast(s0, 'Test Self Rot', { targets: [[pl('p1')]], objects: [[find(s0, 'Test Purge', 'hand', 'p1')]] }));
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
});

describe('"Whenever a spell or ability an opponent controls causes you to discard a card, you gain 2 life and you may draw a card." (CR 701.9a, 109.5, 603.2)', () => {
  const FOCUS = card('Test Focus', 'Enchantment', 'Whenever a spell or ability an opponent controls causes you to discard a card, you gain 2 life and you may draw a card.');
  const ROT = card('Test Mind Rot', 'Instant', 'Target player discards a card.');
  const defs = [FOCUS, ROT];
  const start = () => scenario([], { p1: { hand: ['Plains'], battlefield: ['Test Focus'] }, p2: { hand: ['Test Mind Rot'] }, defs });
  it('has no manual part', () => expect(full(FOCUS)).toBe(true));
  it('an opponent\'s spell makes you discard: you gain 2 life and may draw (library of 20 so the draw happens)', () => {
    const s0 = start();
    const s1 = act(s0, { type: 'pass', player: 'p1' });
    const s = resolveAll(cast(s1, 'Test Mind Rot', { targets: [[pl('p1')]] }, 'p2'), { yes: [true] });
    expect(lifeOf(s, 'p1')).toBe(22);
    expect(handSize(s, 'p1')).toBe(1); // discarded Plains, drew one
  });
  it('the negative case: the opponent making themselves discard does not trigger it', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Focus'] }, p2: { hand: ['Plains', 'Test Mind Rot'] }, defs });
    const s1 = act(s0, { type: 'pass', player: 'p1' });
    const s = resolveAll(cast(s1, 'Test Mind Rot', { targets: [[pl('p2')]] }, 'p2'), { yes: [true] });
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('the negative case: discarding to your own spell does not trigger it', () => {
    const ROT1 = card('Test Own Rot', 'Instant', 'Target player discards a card.');
    const s0 = scenario([], { p1: { hand: ['Plains', 'Test Own Rot'], battlefield: ['Test Focus'] }, p2: {}, defs: [...defs, ROT1] });
    const s = resolveAll(cast(s0, 'Test Own Rot', { targets: [[pl('p1')]] }), { yes: [true] });
    expect(lifeOf(s, 'p1')).toBe(20);
  });
});

describe('"Each player chooses a number of permanents they control equal to the number of permanents controlled by the player who controls the fewest, then sacrifices the rest. Each player discards cards the same way." (CR 608.2e, 701.21a, 701.9a)', () => {
  const BALANCE = card('Test Balance Act', 'Sorcery', 'Each player chooses a number of permanents they control equal to the number of permanents controlled by the player who controls the fewest, then sacrifices the rest. Each player discards cards the same way.');
  const defs = [BALANCE];
  it('has no manual part', () => expect(full(BALANCE)).toBe(true));
  it('each player keeps as many permanents and cards as the player with the fewest (the caster\'s hand after casting counts)', () => {
    const s0 = scenario([], { p1: { hand: ['Test Balance Act', 'Plains', 'Plains', 'Plains'], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { hand: ['Plains'], battlefield: ['Plains'] }, defs });
    const s = resolveAll(cast(s0, 'Test Balance Act'));
    expect(bfNames(s, 'p1').length).toBe(1);
    expect(bfNames(s, 'p2').length).toBe(1);
    expect(handSize(s, 'p1')).toBe(1);
    expect(handSize(s, 'p2')).toBe(1);
  });
  it('the negative case: nobody has more than the fewest, so nothing is sacrificed or discarded', () => {
    const s0 = scenario([], { p1: { hand: ['Test Balance Act', 'Plains'], battlefield: ['Plains', 'Plains'] }, p2: { hand: ['Plains'], battlefield: ['Plains', 'Plains'] }, defs });
    const s = resolveAll(cast(s0, 'Test Balance Act'));
    expect(bfNames(s, 'p1').length).toBe(2);
    expect(bfNames(s, 'p2').length).toBe(2);
    expect(handSize(s, 'p1')).toBe(1);
  });
  it('the player with no permanents makes everyone sacrifice all of theirs (the fewest is zero)', () => {
    const s0 = scenario([], { p1: { hand: ['Test Balance Act'], battlefield: ['Plains', 'Plains'] }, p2: {}, defs });
    const s = resolveAll(cast(s0, 'Test Balance Act'));
    expect(bfNames(s, 'p1').length).toBe(0);
  });
});

describe('"Each player loses life and discards cards equal to the number of permanents they control but don\'t own." (CR 108.3, 109.4, 119.3, 701.9a)', () => {
  const GIFT = card('Test Gift Rot', 'Sorcery', "Each player loses life and discards cards equal to the number of permanents they control but don't own.");
  const defs = [GIFT];
  it('has no manual part', () => expect(full(GIFT)).toBe(true));
  it('each player\'s own count: Bob controls two permanents Alice owns, Alice controls none of Bob\'s', () => {
    const s0 = scenario([], { p1: { hand: ['Test Gift Rot'], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { hand: ['Plains', 'Plains', 'Plains'], battlefield: ['Plains'] }, defs });
    const ids = s0.zones.battlefield.filter((id) => s0.objects[id]!.owner === 'p1').slice(0, 2);
    for (const id of ids) s0.objects[id]!.controller = 'p2';
    const s = resolveAll(cast(s0, 'Test Gift Rot'));
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(handSize(s, 'p2')).toBe(1);
    expect(handSize(s, 'p1')).toBe(0);
  });
  it('the negative case: nothing controlled by someone else, no life lost and no discard', () => {
    const s0 = scenario([], { p1: { hand: ['Test Gift Rot', 'Plains'], battlefield: ['Plains'] }, p2: { hand: ['Plains'], battlefield: ['Plains'] }, defs });
    const s = resolveAll(cast(s0, 'Test Gift Rot'));
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(handSize(s, 'p2')).toBe(1);
  });
});

describe('"Each player chooses from the lands they control a land of each basic land type, then sacrifices the rest." (CR 205.3i, 305.6, 608.2e, 701.21a)', () => {
  const RUIN = card('Test Global Ruin', 'Sorcery', 'Each player chooses from the lands they control a land of each basic land type, then sacrifices the rest.');
  const WASTE = card('Test Waste', 'Land', '');
  const DUAL = card('Test Twin Land', 'Land — Plains Island', '');
  const defs = [RUIN, WASTE, DUAL];
  it('has no manual part', () => expect(full(RUIN)).toBe(true));
  it('one land of each basic land type is kept; the other basic lands and a land with no basic land type are sacrificed', () => {
    const s0 = scenario(['Island', 'Forest'], { p1: { hand: ['Test Global Ruin'], battlefield: ['Plains', 'Plains', 'Island', 'Test Waste'] }, p2: { battlefield: ['Forest', 'Forest'] }, defs });
    const s = resolveAll(cast(s0, 'Test Global Ruin'));
    expect(bfNames(s, 'p1')).toEqual(['Island', 'Plains']);
    expect(bfNames(s, 'p2')).toEqual(['Forest']);
  });
  it('a land with two basic land types may be chosen for both (ruling 2004-10-04)', () => {
    const s0 = scenario(['Island'], { p1: { hand: ['Test Global Ruin'], battlefield: ['Test Twin Land', 'Plains', 'Island'] }, p2: {}, defs });
    const s = resolveAll(cast(s0, 'Test Global Ruin'), { objects: [[find(s0, 'Test Twin Land', 'battlefield', 'p1')], [find(s0, 'Test Twin Land', 'battlefield', 'p1')]] });
    expect(bfNames(s, 'p1')).toEqual(['Test Twin Land']);
  });
  it('the negative case: permanents that are not lands are not sacrificed', () => {
    const BEAR = card('Test Ruin Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
    const s0 = scenario([], { p1: { hand: ['Test Global Ruin'], battlefield: ['Plains', 'Plains', 'Test Ruin Bear'] }, p2: {}, defs: [...defs, BEAR] });
    const s = resolveAll(cast(s0, 'Test Global Ruin'));
    expect(bfNames(s, 'p1')).toEqual(['Plains', 'Test Ruin Bear']);
  });
});
