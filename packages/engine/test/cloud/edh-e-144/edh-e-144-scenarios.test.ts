/**
 * Commander group E, round edh-e-144: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default
 * compiler. Alice (p1) is the active player of turn 1, Bob (p2) the opponent. Each test is named after the rule it checks, with its negative case. CR cites from the Comprehensive Rules
 * of 2026-09-25 (https://media.wizards.com/2026/downloads/MagicCompRules%2020260925.txt), checked against that text.
 *
 *   CR 601.2h, 106.1, 608.2c     "... if {U} was spent to cast this spell" (River's Grasp): read as the spell resolves
 *   CR 601.2c, 601.2h, 115.1     a target inside such an instruction is chosen whatever mana was spent (the mana is paid after the targets are chosen)
 *   CR 611.2a, 602.5, 508.1c     "Until your next turn, <group> can't attack or block and their activated abilities can't be activated." (Mythos of Vadrok)
 *   CR 601.2h, 106.1, 122.6      "for each {U}{U} spent to cast it" / "enters with three +1/+1 counters on it for each {G}{G} spent to cast it" (Clay Champion; the same reading of the `symbolsSpent` quantity)
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { answer, pass } from '../../m3/scenario';
import { card, cast, drive, find, full, legal, obj, resolveAll, scenario } from '../r5-cost/support';

const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
const ptOf = (s: GameState, id: ObjectId): [number, number] => { const c = getChars(s, id)!; return [Number(c.power), Number(c.toughness)]; };
const onBf = (s: GameState, name: string, owner: 'p1' | 'p2'): ObjectId => find(s, name, 'battlefield', owner);
const MINE = card('Test Mine Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const THEIRS = card('Test Their Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const BASICS = ['Island', 'Swamp', 'Mountain', 'Forest', 'Plains'];
const lands = (...names: string[]): string[] => names;

describe('CR 601.2c, 601.2h, 115.1: a target inside "If {U} was spent to cast this spell, ..." is chosen whatever mana was spent (River\'s Grasp)', () => {
  const SPELL = card('Test Two Colors', 'Sorcery', 'If {U} was spent to cast this spell, up to one target creature gets -2/-0 until end of turn. If {B} was spent to cast this spell, target player loses 3 life.', '{2}');
  const play = (...basics: string[]): GameState => {
    const s0 = scenario(BASICS, { defs: [SPELL, THEIRS], p1: { hand: ['Test Two Colors'], battlefield: basics }, p2: { battlefield: ['Test Their Bear'] } });
    const bear = onBf(s0, 'Test Their Bear', 'p2');
    return resolveAll(cast(s0, 'Test Two Colors', { targets: [[obj(bear)], [{ kind: 'player', id: 'p2' }]] }));
  };
  it('is fully automated', () => expect(full(SPELL)).toBe(true));
  it('with only black mana the player target is chosen and loses the life, the creature is untouched', () => {
    const s = play(...lands('Swamp', 'Swamp'));
    expect(life(s, 'p2')).toBe(17);
    expect(ptOf(s, onBf(s, 'Test Their Bear', 'p2'))).toEqual([2, 2]);
  });
  it('with only blue mana the creature gets -2/-0 and the chosen player loses nothing', () => {
    const s = play(...lands('Island', 'Island'));
    expect(life(s, 'p2')).toBe(20);
    expect(ptOf(s, onBf(s, 'Test Their Bear', 'p2'))).toEqual([0, 2]);
  });
  it('with both colors both instructions are done', () => {
    const s = play(...lands('Island', 'Swamp'));
    expect(life(s, 'p2')).toBe(17);
    expect(ptOf(s, onBf(s, 'Test Their Bear', 'p2'))).toEqual([0, 2]);
  });
});

describe('CR 611.2a, 602.5, 508.1c, 509.1b: "Until your next turn, <targets> can\'t attack or block and their activated abilities can\'t be activated." (Mythos of Vadrok)', () => {
  const SPELL = card('Test Freeze Wave', 'Sorcery', "Until your next turn, up to two target creatures can't attack or block and their activated abilities can't be activated.", '{1}');
  const PINGER = card('Test Pinger', 'Creature — Human', '{0}: You gain 1 life.', '{0}', ['1', '1']);
  const OTHER = card('Test Other Pinger', 'Creature — Human', '{0}: You gain 1 life.', '{0}', ['1', '1']);
  const pings = (s: GameState, name: string): number => legal(s, 'p2', 'activate').filter((a) => a.object === find(s, name, 'battlefield', 'p2') && a.isMana !== true).length;
  /** Pass (declining attacks and blocks) until `turn` is in `step` with a player holding priority. */
  function toStep(s0: GameState, turn: number, step: GameState['turn']['step']): GameState {
    let s = s0;
    for (let g = 0; g < 600 && !(s.turn.number === turn && s.turn.step === step && s.pending?.kind === 'priority'); g++) {
      const d = s.pending;
      if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (d !== null && d.kind !== 'priority') s = drive(s);
      else s = pass(s);
    }
    return s;
  }
  it('is fully automated', () => expect(full(SPELL)).toBe(true));
  it('during Bob\'s turn the targeted creature has no activated ability to use, the other creature keeps its; Alice\'s next turn ends the effect', () => {
    const s0 = scenario(BASICS, { defs: [SPELL, PINGER, OTHER], p1: { hand: ['Test Freeze Wave'], battlefield: ['Plains'] }, p2: { battlefield: ['Test Pinger', 'Test Other Pinger'] } });
    const pinger = find(s0, 'Test Pinger', 'battlefield', 'p2');
    const s1 = resolveAll(cast(s0, 'Test Freeze Wave', { targets: [[obj(pinger)]] }));
    const bobTurn = toStep(s1, 2, 'main1');
    expect(pings(bobTurn, 'Test Pinger'), 'the targeted creature').toBe(0);
    expect(pings(bobTurn, 'Test Other Pinger'), 'the untargeted creature').toBeGreaterThan(0);
    const aliceAgain = toStep(bobTurn, 3, 'upkeep');
    const bobLater = toStep(aliceAgain, 4, 'main1');
    expect(pings(bobLater, 'Test Pinger'), 'it ended when Alice\'s turn 3 began').toBeGreaterThan(0);
  });
  it('negative: "its" for a group, "their triggered abilities" or "can attack or block" are not this reading', () => {
    expect(full(card('Test Freeze Bad', 'Sorcery', "Until your next turn, up to two target creatures can't attack or block and their triggered abilities can't be activated.", '{1}'))).toBe(false);
    expect(full(card('Test Freeze Bad Two', 'Sorcery', "Until your next turn, up to two target creatures can attack or block and their activated abilities can't be activated.", '{1}'))).toBe(false);
  });
});

describe('CR 601.2h, 106.1: "for each {U}{U} spent to cast it, draw a card." (synthetic)', () => {
  const WALL = card('Test Pair Drawer', 'Creature — Serpent', 'When this creature enters, for each {U}{U} spent to cast this creature, draw a card.', '{4}', ['1', '1']);
  const draws = (...basics: string[]): number => {
    const s0 = scenario(BASICS, { defs: [WALL], p1: { hand: ['Test Pair Drawer'], battlefield: basics } });
    const before = s0.zones.hand.p1!.length;
    const s = resolveAll(cast(s0, 'Test Pair Drawer'));
    return s.zones.hand.p1!.length - (before - 1);
  };
  it('is fully automated', () => expect(full(WALL)).toBe(true));
  it('four blue mana is two pairs: two cards', () => expect(draws('Island', 'Island', 'Island', 'Island')).toBe(2));
  it('three blue and one other: one whole pair, one card (the odd mana is no pair)', () => expect(draws('Island', 'Island', 'Island', 'Plains')).toBe(1));
  it('two blue split with two other: one card', () => expect(draws('Island', 'Island', 'Plains', 'Plains')).toBe(1));
  it('negative: no blue mana, or only one blue mana, draws nothing', () => {
    expect(draws('Plains', 'Plains', 'Plains', 'Plains')).toBe(0);
    expect(draws('Island', 'Plains', 'Plains', 'Plains')).toBe(0);
  });
  it('negative: a hybrid or two-color pair is no such group', () => {
    expect(full(card('Test Pair Bad', 'Creature — Serpent', 'When this creature enters, for each {U}{B} spent to cast this creature, draw a card.', '{4}', ['1', '1']))).toBe(false);
  });
});

describe('CR 601.2h, 122.6, 614.1c: "~ enters with three +1/+1 counters on it for each {G}{G} spent to cast it." (Clay Champion)', () => {
  const CHAMP = card('Test Clay Golem', 'Creature — Golem', 'This creature enters with three +1/+1 counters on it for each {G}{G} spent to cast it.', '{4}', ['0', '0']);
  const sizeAfter = (...basics: string[]): [number, number] => {
    const s0 = scenario(BASICS, { defs: [CHAMP], p1: { hand: ['Test Clay Golem'], battlefield: basics } });
    const s = resolveAll(cast(s0, 'Test Clay Golem'));
    return ptOf(s, onBf(s, 'Test Clay Golem', 'p1'));
  };
  it('is fully automated', () => expect(full(CHAMP)).toBe(true));
  it('four green mana is two pairs: six counters', () => expect(sizeAfter('Forest', 'Forest', 'Forest', 'Forest')).toEqual([6, 6]));
  it('three green mana is one pair: three counters', () => expect(sizeAfter('Forest', 'Forest', 'Forest', 'Plains')).toEqual([3, 3]));
  it('negative: one green mana is no pair (the creature would die as a 0/0, state-based, CR 704.5f)', () => {
    const s0 = scenario(BASICS, { defs: [CHAMP], p1: { hand: ['Test Clay Golem'], battlefield: ['Forest', 'Plains', 'Plains', 'Plains'] } });
    const s = resolveAll(cast(s0, 'Test Clay Golem'));
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Clay Golem')).toBe(false);
  });
});
