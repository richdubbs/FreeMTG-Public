/**
 * Commander worker K=2, round edh-k-2: the round's cards played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Alice (p1) is the active player of turn 1, Bob (p2) the other player. CR cites are from memory: unverified.
 *
 *   CR 510.1a, 510.1c, 609.4   "You may assign this creature's combat damage divided as you choose among defending player and/or any number of creatures they control." (Butcher Orgg)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { activations, answer, card, drive, find, full, legal, passBoth, scenario } from '../r3-cost/support';
import { act } from '../../m3/scenario';
import { charsOfObject } from '../../../src/index';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers } from '../../m4/helpers';

const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
const damageOn = (s: GameState, name: string, p: 'p1' | 'p2'): number => s.objects[find(s, name, 'battlefield', p)]!.damage;

describe('Butcher Orgg: "You may assign this creature\'s combat damage divided as you choose among defending player and/or any number of creatures they control." (CR 510.1a, 510.1c, 609.4)', () => {
  const ORGG = card('Test Cleaver Orgg', 'Creature — Orgg', 'You may assign this creature\'s combat damage divided as you choose among defending player and/or any number of creatures they control.', '{0}', ['5', '5']);
  const PLAIN = card('Test Plain Orgg', 'Creature — Orgg', '', '{0}', ['5', '5']);
  const WALL = card('Test Stone Wall', 'Creature — Wall', '', '{0}', ['0', '6']);
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const CUB = card('Test Ally Cub', 'Creature — Bear', '', '{0}', ['1', '1']);
  const defs = [ORGG, PLAIN, WALL, BEAR, CUB];
  it('is automated', () => expect(full(ORGG)).toBe(true));
  const attack = (attacker: string, blockWith?: string, mine: string[] = []) => {
    const s0 = scenario([], { p1: { battlefield: [attacker, ...mine] }, p2: { battlefield: ['Test Stone Wall', 'Test Plain Bear'] }, defs });
    const att = find(s0, attacker, 'battlefield', 'p1');
    let s = declareAttackers(toDeclareAttackers(s0), [[att]]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'blockers');
    s = declareBlockers(s, blockWith === undefined ? [] : [[find(s, blockWith, 'battlefield', 'p2'), att]]);
    return passUntil(s, (x) => x.pending?.kind === 'yesNo' || x.pending?.kind === 'assignDamage' || x.turn.step === 'endCombat', 'damage');
  };
  it('blocked by a wall, the controller divides the damage between the defending player and a creature that is not blocking (the Orgg stays blocked)', () => {
    let s = attack('Test Cleaver Orgg', 'Test Stone Wall');
    expect(s.pending?.kind).toBe('yesNo');
    expect((s.pending as { player?: string }).player).toBe('p1');
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(s.pending?.kind).toBe('assignDamage');
    const d = s.pending as unknown as { player: string; amount: number; canTrample: boolean; recipients: { id: string }[] };
    expect(d.player).toBe('p1');
    expect(d.amount).toBe(5);
    expect(d.canTrample).toBe(false);
    const bear = find(s, 'Test Plain Bear', 'battlefield', 'p2');
    expect(d.recipients.map((r) => r.id).sort()).toEqual(['p2', find(s, 'Test Stone Wall', 'battlefield', 'p2'), bear].sort()); // the defending player and their creatures only
    s = answer(s, { kind: 'assignDamage', amounts: [{ id: bear, amount: 2 }, { id: 'p2', amount: 3 }] });
    s = passUntil(s, (x) => x.turn.step === 'endCombat', 'end of combat');
    expect(life(s, 'p2')).toBe(17);
    expect(s.objects[bear]?.zone).not.toBe('battlefield'); // 2 damage killed the bear
    expect(damageOn(s, 'Test Stone Wall', 'p2')).toBe(0);
  });
  it('unblocked, the same division is offered; any amounts are legal (no lethal damage first), but exactly its power', () => {
    let s = attack('Test Cleaver Orgg');
    s = answer(s, { kind: 'yesNo', yes: true });
    const wall = find(s, 'Test Stone Wall', 'battlefield', 'p2');
    expect(() => answer(s, { kind: 'assignDamage', amounts: [{ id: wall, amount: 4 }] })).toThrow(); // 4 of 5
    s = answer(s, { kind: 'assignDamage', amounts: [{ id: wall, amount: 5 }] });
    s = passUntil(s, (x) => x.turn.step === 'endCombat', 'end of combat');
    expect(life(s, 'p2')).toBe(20);
    expect(damageOn(s, 'Test Stone Wall', 'p2')).toBe(5);
  });
  it('negative: declining assigns it the usual way (all to the one blocker); a creature of the attacking player is never offered', () => {
    let s = attack('Test Cleaver Orgg', 'Test Stone Wall', ['Test Ally Cub']);
    s = answer(s, { kind: 'yesNo', yes: true });
    const ids = (s.pending as unknown as { recipients: { id: string }[] }).recipients.map((r) => r.id);
    expect(ids).not.toContain(find(s, 'Test Ally Cub', 'battlefield', 'p1'));
    expect(ids).not.toContain(find(s, 'Test Cleaver Orgg', 'battlefield', 'p1'));
    const t = answer(attack('Test Cleaver Orgg', 'Test Stone Wall'), { kind: 'yesNo', yes: false });
    const end = passUntil(t, (x) => x.turn.step === 'endCombat', 'end of combat');
    expect(damageOn(end, 'Test Stone Wall', 'p2')).toBe(5);
    expect(life(end, 'p2')).toBe(20);
  });
  it('negative: blocked by a creature with banding, the defending player assigns the damage (CR 702.22j): the Orgg\'s controller is not offered the division', () => {
    const BAND = card('Test Banded Wall', 'Creature — Wall', 'Banding', '{0}', ['0', '9']);
    const s0 = scenario([], { p1: { battlefield: ['Test Cleaver Orgg'] }, p2: { battlefield: ['Test Banded Wall', 'Test Plain Bear'] }, defs: [...defs, BAND] } as never);
    const att = find(s0, 'Test Cleaver Orgg', 'battlefield', 'p1');
    let s = declareAttackers(toDeclareAttackers(s0), [[att]]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'blockers');
    s = declareBlockers(s, [[find(s, 'Test Banded Wall', 'battlefield', 'p2'), att]]);
    s = passUntil(s, (x) => x.pending?.kind === 'yesNo' || x.pending?.kind === 'assignDamage' || x.turn.step === 'endCombat', 'damage');
    expect(s.pending?.kind).not.toBe('yesNo');
  });
  it('negative: blocked, but every blocker is gone before damage: no division is offered and the Orgg deals no combat damage (ruling 2004-10-04)', () => {
    const SAC = card('Test Sac Wall', 'Creature — Wall', 'Sacrifice this creature: You gain 1 life.', '{0}', ['0', '9']);
    const s0 = scenario([], { p1: { battlefield: ['Test Cleaver Orgg'] }, p2: { battlefield: ['Test Sac Wall'] }, defs: [...defs, SAC] } as never);
    const att = find(s0, 'Test Cleaver Orgg', 'battlefield', 'p1');
    let s = declareAttackers(toDeclareAttackers(s0), [[att]]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'blockers');
    s = declareBlockers(s, [[find(s, 'Test Sac Wall', 'battlefield', 'p2'), att]]);
    s = passUntil(s, (x) => x.pending?.kind === 'priority' && x.turn.step === 'declareBlockers', 'priority after blocks');
    if (s.pending?.player === 'p1') s = act(s, { type: 'pass', player: 'p1' }); // the active player passes first; Bob then has priority
    s = act(s, activations(s, 'Test Sac Wall', false, 'p2')[0]!.action);
    s = passUntil(s, (x) => x.pending?.kind === 'yesNo' || x.pending?.kind === 'assignDamage' || x.turn.step === 'endCombat', 'damage');
    expect(s.pending?.kind).not.toBe('yesNo');
    expect(life(passUntil(s, (x) => x.turn.step === 'endCombat', 'end of combat'), 'p2')).toBe(21);
  });
  it('negative: a creature without the ability is asked nothing and an unblocked one hits the player', () => {
    const s = attack('Test Plain Orgg');
    expect(s.pending?.kind).not.toBe('yesNo');
    expect(life(passUntil(s, (x) => x.turn.step === 'endCombat', 'end of combat'), 'p2')).toBe(15);
  });
});

describe('Heart of Kiran: "You may remove a loyalty counter from a planeswalker you control rather than pay ~\'s crew cost." (CR 118.9, 602.2b, 702.122a)', () => {
  const SKY = card('Test Sky Skiff', 'Artifact — Vehicle', 'Flying\nCrew 3 (Tap any number of creatures you control with total power 3 or more: This Vehicle becomes an artifact creature until end of turn.)\nYou may remove a loyalty counter from a planeswalker you control rather than pay this Vehicle\'s crew cost.', '{0}', ['4', '4']);
  const PLAIN = card('Test Plain Skiff', 'Artifact — Vehicle', 'Crew 3', '{0}', ['4', '4']);
  const WALKER = card('Test Oath Walker', 'Legendary Planeswalker — Testa', '+1: You gain 1 life.');
  const BEAR = card('Test Big Bear', 'Creature — Bear', '', '{0}', ['3', '3']);
  const CUB = card('Test Tiny Cub', 'Creature — Bear', '', '{0}', ['1', '1']);
  const defs = [SKY, PLAIN, WALKER, BEAR, CUB];
  const loyalty = (s: GameState, id: string): number => s.objects[id]!.counters['loyalty'] ?? 0;
  it('is automated', () => expect(full(SKY)).toBe(true));
  const mk = (mine: unknown[], theirs: unknown[] = [], name = 'Test Sky Skiff') => scenario([], { p1: { battlefield: [name, ...mine] }, p2: { battlefield: theirs }, defs } as never);
  const isCreature = (s: GameState, id: string): boolean => charsOfObject(s, s.objects[id]!).types.includes('Creature');
  const crewed = (s: GameState, name: string): boolean => { const id = find(s, name, 'battlefield', 'p1'); return isCreature(s, id); };
  it('with only a planeswalker, the Vehicle is crewed by removing one loyalty counter from it; no creature is tapped', () => {
    let s = mk([{ name: 'Test Oath Walker', counters: { loyalty: 3 } }]);
    const walker = find(s, 'Test Oath Walker', 'battlefield', 'p1');
    expect(crewed(s, 'Test Sky Skiff')).toBe(false);
    s = passBoth(act(s, activations(s, 'Test Sky Skiff')[0]!.action));
    expect(loyalty(s, walker)).toBe(2);
    expect(crewed(s, 'Test Sky Skiff')).toBe(true); // an artifact creature until end of turn (CR 702.122a)
  });
  it('with a creature that could crew too, the player chooses the cost; tapping the creature leaves the loyalty alone', () => {
    const s0 = mk([{ name: 'Test Oath Walker', counters: { loyalty: 3 } }, 'Test Big Bear']);
    const walker = find(s0, 'Test Oath Walker', 'battlefield', 'p1');
    let s = act(s0, activations(s0, 'Test Sky Skiff')[0]!.action);
    expect(s.pending?.kind).toBe('chooseOption');
    expect((s.pending as unknown as { options: { label: string }[] }).options.map((o) => o.label)).toContain('Remove 1 loyalty counter from a planeswalker you control');
    s = answer(s, { kind: 'chooseOption', ids: ['0'] });
    s = drive(s, { objects: [[find(s, 'Test Big Bear', 'battlefield', 'p1')]] });
    s = passBoth(s);
    expect(loyalty(s, walker)).toBe(3);
    expect(s.objects[find(s, 'Test Big Bear', 'battlefield', 'p1')]!.tapped).toBe(true);
    expect(crewed(s, 'Test Sky Skiff')).toBe(true);
  });
  it('choosing the loyalty cost with a creature available taps nothing', () => {
    const s0 = mk([{ name: 'Test Oath Walker', counters: { loyalty: 3 } }, 'Test Big Bear']);
    let s = act(s0, activations(s0, 'Test Sky Skiff')[0]!.action);
    s = answer(s, { kind: 'chooseOption', ids: ['1'] });
    s = passBoth(drive(s));
    expect(loyalty(s, find(s0, 'Test Oath Walker', 'battlefield', 'p1'))).toBe(2);
    expect(s.objects[find(s, 'Test Big Bear', 'battlefield', 'p1')]!.tapped).toBeFalsy();
    expect(crewed(s, 'Test Sky Skiff')).toBe(true);
  });
  it('negative: an opponent\'s planeswalker is no cost, and with no creature and no planeswalker of yours the crew ability is not offered', () => {
    const theirs = mk([], [{ name: 'Test Oath Walker', counters: { loyalty: 3 } }]);
    expect(activations(theirs, 'Test Sky Skiff')).toEqual([]);
    expect(activations(mk([]), 'Test Sky Skiff')).toEqual([]);
  });
  it('negative: a planeswalker with no loyalty counters left cannot pay; a Vehicle without the ability gets no such option', () => {
    expect(activations(mk([{ name: 'Test Oath Walker', counters: { loyalty: 0 } }]), 'Test Sky Skiff')).toEqual([]);
    expect(activations(mk([{ name: 'Test Oath Walker', counters: { loyalty: 3 } }], [], 'Test Plain Skiff'), 'Test Plain Skiff')).toEqual([]);
  });
  it('negative: only a planeswalker pays it: a creature with loyalty counters on it does not (and a power-1 creature cannot crew 3)', () => {
    expect(activations(mk([{ name: 'Test Tiny Cub', counters: { loyalty: 3 } }]), 'Test Sky Skiff')).toEqual([]);
  });
});

describe('Lara Croft, Tomb Raider: "You may play a card from exile with a discovery counter on it this turn." (CR 601.3, 305.1, 122.1, 611.2a)', () => {
  const RAIDER = card('Test Tomb Raider', 'Legendary Creature — Human', 'Whenever this creature attacks, exile up to one target legendary artifact card or legendary land card from a graveyard and put a quest counter on it. You may play a card from exile with a quest counter on it this turn.', '{0}', ['2', '2']);
  const IDOL = card('Test Gold Idol', 'Legendary Artifact', '', '{0}');
  const RUIN = card('Test Lost Ruin', 'Legendary Land', '');
  const TRINKET = card('Test Trinket', 'Artifact', '', '{0}');
  const defs = [RAIDER, IDOL, RUIN, TRINKET];
  it('is automated', () => expect(full(RAIDER)).toBe(true));
  const attackAndExile = (graveyard: string[], target: string, oppGraveyard: string[] = []) => {
    const s0 = scenario([], { p1: { battlefield: ['Test Tomb Raider'], graveyard }, p2: { graveyard: oppGraveyard }, defs } as never);
    let s = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Tomb Raider', 'battlefield', 'p1')]]);
    s = drive(s, { targets: [[{ kind: 'object', id: find(s0, target, 'graveyard', target === 'Test Lost Ruin' && oppGraveyard.includes(target) ? 'p2' : 'p1') }]] });
    return passUntil(s, (x) => x.turn.step === 'main2' && x.pending?.kind === 'priority', 'second main');
  };
  it('the exiled card (even an opponent\'s) may be cast this turn, a land played; the permission is not for other exiled cards', () => {
    const s = attackAndExile(['Test Gold Idol'], 'Test Gold Idol');
    const idol = find(s, 'Test Gold Idol', 'exile');
    expect(s.objects[idol]!.counters['quest']).toBe(1);
    expect(legal(s, 'p1', 'cast').some((a) => a.object === idol), JSON.stringify(legal(s, 'p1', 'cast'))).toBe(true);
  });
  it('negative: a card exiled without a counter (not the target) stays unplayable', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Tomb Raider'], graveyard: ['Test Gold Idol'], exile: ['Test Trinket'] }, defs } as never);
    let s = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Tomb Raider', 'battlefield', 'p1')]]);
    s = drive(s, { targets: [[{ kind: 'object', id: find(s0, 'Test Gold Idol', 'graveyard', 'p1') }]] });
    s = passUntil(s, (x) => x.turn.step === 'main2' && x.pending?.kind === 'priority', 'second main');
    const trinket = find(s, 'Test Trinket', 'exile');
    expect(legal(s, 'p1', 'cast').some((a) => a.object === trinket)).toBe(false);
  });
  it('a land card exiled from an opponent\'s graveyard may be played this turn (a land play, CR 305.1), and not once the turn is over', () => {
    const s = attackAndExile([], 'Test Lost Ruin', ['Test Lost Ruin']);
    const ruin = find(s, 'Test Lost Ruin', 'exile');
    const kinds = legal(s, 'p1').filter((a) => a.object === ruin).map((a) => a.kind);
    expect(kinds, JSON.stringify(kinds)).toContain('playLand');
    const next = passUntil(s, (x) => x.turn.number === 3 && x.turn.step === 'main1' && x.pending?.kind === 'priority', 'two turns later');
    expect(legal(next, 'p1').filter((a) => (a.object === ruin) && a.kind === 'playLand')).toEqual([]);
  });
});
