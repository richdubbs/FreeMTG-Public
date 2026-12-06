/**
 * Commander worker K=11, round edh-n-11: the round's cards played through the engine with synthetic cards (invented names, design 6.10).
 * Alice (p1) is the active player of turn 1, Bob (p2) the other player. CR cites are from memory: unverified.
 *
 *   CR 105.1, 202.2, 604.1, 611.3a, 613.4c   "Enchanted creature gets +3/+3 unless it shares a color with the most common color among all permanents or a color tied for most common." (Heroic Defiance)
 *   CR 510.1b, 609.4   "If this creature is unblocked, you may have it assign its combat damage to a creature defending player controls." (Cunning Giant)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { answer, card, find, full, scenario } from '../r3-cost/support';
import { charsOfObject } from '../../../src/index';
import { put } from '../../m3/scenario';
import { declareAttackers, declareBlockers, passUntil, tweak, toDeclareAttackers } from '../../m4/helpers';

const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
const damageOn = (s: GameState, name: string, p: 'p1' | 'p2'): number => s.objects[find(s, name, 'battlefield', p)]!.damage;

describe('Cunning Giant: "If this creature is unblocked, you may have it assign its combat damage to a creature defending player controls." (CR 510.1b, 609.4)', () => {
  const GIANT = card('Test Sly Giant', 'Creature — Giant', 'If this creature is unblocked, you may have it assign its combat damage to a creature defending player controls.', '{0}', ['4', '4']);
  const PLAIN = card('Test Plain Giant', 'Creature — Giant', '', '{0}', ['4', '4']);
  const WALL = card('Test Stone Wall', 'Creature — Wall', '', '{0}', ['0', '6']);
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const CUB = card('Test Ally Cub', 'Creature — Bear', '', '{0}', ['1', '1']);
  const defs = [GIANT, PLAIN, WALL, BEAR, CUB];
  it('is automated', () => expect(full(GIANT)).toBe(true));
  const attack = (attacker: string, theirs: string[], blockWith?: string, mine: string[] = []) => {
    const s0 = scenario([], { p1: { battlefield: [attacker, ...mine] }, p2: { battlefield: theirs }, defs });
    const att = find(s0, attacker, 'battlefield', 'p1');
    let s = declareAttackers(toDeclareAttackers(s0), [[att]]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers' || x.pending?.kind === 'yesNo' || x.turn.step === 'endCombat', 'blockers');
    if (s.pending?.kind === 'declareBlockers') s = declareBlockers(s, blockWith === undefined ? [] : [[find(s, blockWith, 'battlefield', 'p2'), att]]);
    return passUntil(s, (x) => x.pending?.kind === 'yesNo' || x.pending?.kind === 'chooseObjects' || x.turn.step === 'endCombat', 'damage');
  };
  it('unblocked, its controller chooses to assign all of it to one creature the defending player controls', () => {
    let s = attack('Test Sly Giant', ['Test Stone Wall', 'Test Plain Bear']);
    expect(s.pending?.kind).toBe('yesNo');
    expect((s.pending as { player?: string }).player).toBe('p1');
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(s.pending?.kind).toBe('chooseObjects');
    const bear = find(s, 'Test Plain Bear', 'battlefield', 'p2');
    const opts = (s.pending as unknown as { options: string[] }).options;
    expect(opts.sort()).toEqual([find(s, 'Test Stone Wall', 'battlefield', 'p2'), bear].sort());
    s = answer(s, { kind: 'chooseObjects', ids: [bear] });
    s = passUntil(s, (x) => x.turn.step === 'endCombat', 'end of combat');
    expect(life(s, 'p2')).toBe(20);
    expect(s.objects[bear]?.zone).not.toBe('battlefield');
    expect(damageOn(s, 'Test Stone Wall', 'p2')).toBe(0);
  });
  it('negative: declining sends the damage to the defending player as usual', () => {
    let s = attack('Test Sly Giant', ['Test Plain Bear']);
    s = answer(s, { kind: 'yesNo', yes: false });
    s = passUntil(s, (x) => x.turn.step === 'endCombat', 'end of combat');
    expect(life(s, 'p2')).toBe(16);
    expect(damageOn(s, 'Test Plain Bear', 'p2')).toBe(0);
  });
  it('negative: blocked, nothing is offered (the damage goes to the blocker)', () => {
    const s = attack('Test Sly Giant', ['Test Stone Wall', 'Test Plain Bear'], 'Test Stone Wall');
    expect(s.pending?.kind).not.toBe('yesNo');
    const end = passUntil(s, (x) => x.turn.step === 'endCombat', 'end of combat');
    expect(damageOn(end, 'Test Stone Wall', 'p2')).toBe(4);
    expect(life(end, 'p2')).toBe(20);
  });
  it('negative: with no creature on the defending player\'s side nothing is offered; a creature of its own controller is never an option; a plain creature has no choice', () => {
    const none = attack('Test Sly Giant', [], undefined, ['Test Ally Cub']);
    expect(none.pending?.kind).not.toBe('yesNo');
    expect(life(passUntil(none, (x) => x.turn.step === 'endCombat', 'end of combat'), 'p2')).toBe(16);
    let s = attack('Test Sly Giant', ['Test Plain Bear'], undefined, ['Test Ally Cub']);
    s = answer(s, { kind: 'yesNo', yes: true }); // one candidate: no further choice
    s = passUntil(s, (x) => x.turn.step === 'endCombat', 'end of combat');
    expect(damageOn(s, 'Test Ally Cub', 'p1')).toBe(0);
    const plain = attack('Test Plain Giant', ['Test Plain Bear']);
    expect(plain.pending?.kind).not.toBe('yesNo');
    expect(life(passUntil(plain, (x) => x.turn.step === 'endCombat', 'end of combat'), 'p2')).toBe(16);
  });
});

describe('Cunning Giant: a phased-out creature is not a choice (CR 702.26b)', () => {
  const GIANT = card('Test Sly Giant', 'Creature — Giant', 'If this creature is unblocked, you may have it assign its combat damage to a creature defending player controls.', '{0}', ['4', '4']);
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const WALL = card('Test Stone Wall', 'Creature — Wall', '', '{0}', ['0', '6']);
  it('only the creature that is phased in is offered; with none phased in nothing is offered', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Sly Giant'] }, p2: { battlefield: ['Test Plain Bear', 'Test Stone Wall'] }, defs: [GIANT, BEAR, WALL] });
    const s1 = tweak(s0, (t) => { t.objects[find(t, 'Test Stone Wall', 'battlefield', 'p2')]!.phasedOut = true; });
    const att = find(s1, 'Test Sly Giant', 'battlefield', 'p1');
    let s = declareAttackers(toDeclareAttackers(s1), [[att]]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers' || x.pending?.kind === 'yesNo' || x.turn.step === 'endCombat', 'blockers');
    if (s.pending?.kind === 'declareBlockers') s = declareBlockers(s, []);
    s = passUntil(s, (x) => x.pending?.kind === 'yesNo' || x.turn.step === 'endCombat', 'damage');
    expect(s.pending?.kind).toBe('yesNo');
    s = answer(s, { kind: 'yesNo', yes: true }); // one candidate left: no further choice
    s = passUntil(s, (x) => x.turn.step === 'endCombat', 'end of combat');
    expect(life(s, 'p2')).toBe(20);
    expect(Object.values(s.objects).some((o) => o.zone === 'battlefield' && charsOfObject(s, o).name === 'Test Plain Bear')).toBe(false); // the phased-in bear took the damage and died
  });
});

describe('Heroic Defiance: "Enchanted creature gets +3/+3 unless it shares a color with the most common color among all permanents or a color tied for most common." (CR 105.1, 604.1, 613.4c)', () => {
  const AURA = card('Test Defiance', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +3/+3 unless it shares a color with the most common color among all permanents or a color tied for most common.');
  const mk = (n: string, cost: string, pt: [string, string] = ['2', '2']) => card(n, 'Creature — Bear', '', cost, pt, cost === '{0}' ? [] : [cost.slice(1, 2)]);
  const RED1 = mk('Test Red One', '{R}');
  const RED2 = mk('Test Red Two', '{R}');
  const RED3 = mk('Test Red Three', '{R}');
  const GREEN1 = mk('Test Green One', '{G}');
  const GREEN2 = mk('Test Green Two', '{G}');
  const BLUE1 = mk('Test Blue One', '{U}');
  const GREY = mk('Test Grey One', '{0}');
  const defs = [AURA, RED1, RED2, RED3, GREEN1, GREEN2, BLUE1, GREY];
  const pt = (names: string[], target: string): string => {
    const rest = names.filter((n) => n !== 'Test Defiance');
    const s0 = scenario([], { p1: { battlefield: rest }, p2: { battlefield: [] }, defs });
    // an Aura put onto the battlefield by the test, attached at once (a lone Aura would be put into the graveyard, CR 704.5m)
    const s = tweak(s0, (t) => { t.objects[put(t, 'p1', 'battlefield', 'Test Defiance')]!.attachedTo = find(t, target, 'battlefield', 'p1'); });
    const o = s.objects[find(s, target, 'battlefield', 'p1')]!;
    const c = charsOfObject(s, o);
    return `${c.power}/${c.toughness}`;
  };
  it('is automated', () => expect(full(AURA)).toBe(true));
  it('the enchanted creature of the single most common color gets nothing', () => {
    expect(pt(['Test Defiance', 'Test Red One', 'Test Red Two', 'Test Green One'], 'Test Red One')).toBe('2/2');
  });
  it('a creature of another color than the most common one gets +3/+3', () => {
    expect(pt(['Test Defiance', 'Test Red One', 'Test Red Two', 'Test Green One'], 'Test Green One')).toBe('5/5');
  });
  it('a color tied for most common counts as most common (both tied colors get nothing)', () => {
    const names = ['Test Defiance', 'Test Red One', 'Test Red Two', 'Test Green One', 'Test Green Two', 'Test Blue One'];
    expect(pt(names, 'Test Red One')).toBe('2/2');
    expect(pt(names, 'Test Green One')).toBe('2/2');
    expect(pt(names, 'Test Blue One')).toBe('5/5');
  });
  it('a colorless creature shares no color, so it gets +3/+3', () => {
    expect(pt(['Test Defiance', 'Test Red One', 'Test Grey One'], 'Test Grey One')).toBe('5/5');
  });
});
