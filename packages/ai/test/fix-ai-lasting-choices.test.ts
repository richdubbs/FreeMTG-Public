/**
 * The computer's choices with a lasting effect on one creature:
 *  - the Ring tempts it (CR 701.54a): its Ring-bearer is a creature that can attack, never a wall, a creature that can't attack or a Pacified one;
 *  - an Aura that adds power goes on a creature that attacks; a Pacifism-style Aura goes on a creature that attacks, not a wall (CR 303.4);
 *  - "goad target creature" (CR 701.15a): never a creature that can't attack while another can be goaded;
 *  - the monarch (CR 724.2): a cheap creature chump-blocks the attacker that would take the crown.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { scenario, type PutOptions } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard>) => compileCard({ layout: 'normal', colors: [], ...o } as OracleCard);
const TEMPT = card({ name: 'Test Tempt', mana_cost: '{U}', type_line: 'Sorcery', colors: ['U'], oracle_text: 'The Ring tempts you.' });
const WALL = card({ name: 'Test Big Wall', mana_cost: '{4}{G}{G}', type_line: 'Creature — Plant Wall', power: '7', toughness: '7', colors: ['G'], keywords: ['Defender'], oracle_text: 'Defender' });
const STATUE = card({ name: 'Test Statue', mana_cost: '{5}', type_line: 'Artifact Creature — Golem', power: '6', toughness: '6', oracle_text: "This creature can't attack." });
const RANCOR = card({ name: 'Test Rancor', mana_cost: '{G}', type_line: 'Enchantment — Aura', colors: ['G'], oracle_text: 'Enchant creature\nEnchanted creature gets +2/+0 and has trample.' });
const PACIFY = card({ name: 'Test Pacifism', mana_cost: '{1}{W}', type_line: 'Enchantment — Aura', colors: ['W'], oracle_text: "Enchant creature\nEnchanted creature can't attack or block." });
const GOAD = card({ name: 'Test Goad', mana_cost: '{R}', type_line: 'Sorcery', colors: ['R'], oracle_text: 'Goad target creature. Draw a card.' });
const SQUIRE = card({ name: 'Test Squire', mana_cost: '{W}', type_line: 'Creature — Human', power: '1', toughness: '1', colors: ['W'], oracle_text: '' });
const DEFS = [TEMPT, WALL, STATUE, RANCOR, PACIFY, GOAD, SQUIRE];
const REAL = ['Island', 'Forest', 'Plains', 'Mountain', 'Serra Angel', 'Grizzly Bears', 'Craw Wurm'];

const texts = (s: GameState): string[] => s.log.map((l) => (l as { text: string }).text);

/** Plays until the end of turn `last`: the computer for p1, and for p2 too when `both` (otherwise p2 passes priority). */
function play(s: GameState, last: number, both = false): GameState {
  for (let n = 0; n < 600 && !s.result && s.turn.number <= last; n++) {
    const d = s.pending!;
    const v = viewFor(s, d.player);
    s = applyAction(s, both || d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player }).state;
  }
  return s;
}
const game = (hand: string[], mine: (string | PutOptions)[], theirs: (string | PutOptions)[] = []): GameState =>
  scenario(REAL, { p1: { hand, battlefield: mine }, p2: { battlefield: theirs }, defs: DEFS });

describe('the Ring-bearer (CR 701.54a)', () => {
  it('Grizzly Bears, not the wall', () => {
    const log = texts(play(game(['Test Tempt'], ['Island', 'Test Big Wall', 'Grizzly Bears']), 1));
    expect(log).toContain("The Ring tempts Alice (1 time): Grizzly Bears is Alice's Ring-bearer.");
  });
  it('Grizzly Bears, not the creature that can\'t attack', () => {
    const log = texts(play(game(['Test Tempt'], ['Island', 'Test Statue', 'Grizzly Bears']), 1));
    expect(log).toContain("The Ring tempts Alice (1 time): Grizzly Bears is Alice's Ring-bearer.");
  });
  it('Serra Angel over Grizzly Bears and the wall', () => {
    const log = texts(play(game(['Test Tempt'], ['Island', 'Test Big Wall', 'Grizzly Bears', 'Serra Angel']), 1));
    expect(log).toContain("The Ring tempts Alice (1 time): Serra Angel is Alice's Ring-bearer.");
  });
  it('the wall when it is the only creature', () => {
    const log = texts(play(game(['Test Tempt'], ['Island', 'Test Big Wall']), 1));
    expect(log).toContain("The Ring tempts Alice (1 time): Test Big Wall is Alice's Ring-bearer.");
  });
});

describe('Auras (CR 303.4)', () => {
  it('+2/+0 and trample goes on Grizzly Bears, not the wall', () => {
    const log = texts(play(game(['Test Rancor'], ['Forest', 'Test Big Wall', 'Grizzly Bears'], ['Serra Angel']), 1));
    expect(log).toContain('Test Rancor is attached to Grizzly Bears.');
  });
  it('"can\'t attack or block" goes on Serra Angel, not the wall', () => {
    const log = texts(play(game(['Test Pacifism'], ['Plains', 'Plains', 'Grizzly Bears'], ['Serra Angel', 'Test Big Wall']), 1));
    expect(log).toContain('Test Pacifism is attached to Serra Angel.');
  });
});

describe('goad (CR 701.15a)', () => {
  it('Grizzly Bears is goaded, not the wall', () => {
    const log = texts(play(game(['Test Goad'], ['Mountain', 'Craw Wurm'], ['Test Big Wall', 'Grizzly Bears']), 1));
    expect(log.some((t) => /^Alice goads Grizzly Bears/.test(t))).toBe(true);
  });
  it('Serra Angel is goaded, not the creature that can\'t attack', () => {
    const log = texts(play(game(['Test Goad'], ['Mountain', 'Craw Wurm'], ['Test Statue', 'Serra Angel']), 1));
    expect(log.some((t) => /^Alice goads Serra Angel/.test(t))).toBe(true);
  });
});

describe('the monarch (CR 724.2)', () => {
  const monarch = (mine: string[], theirs: string[]): GameState => {
    const s = scenario(REAL, { p1: { battlefield: mine }, p2: { battlefield: theirs }, defs: DEFS });
    s.designations.monarch = 'p1';
    return play(s, 2, true);
  };
  it('a 1/1 chump-blocks Grizzly Bears and the computer stays the monarch', () => {
    const s = monarch(['Test Squire'], ['Grizzly Bears']);
    expect(texts(s)).toContain('Alice blocks: Test Squire blocks Grizzly Bears.');
    expect(s.designations.monarch).toBe('p1');
  });
  it('no chump block when two attackers get through anyway', () => {
    const s = monarch(['Test Squire'], ['Grizzly Bears', 'Grizzly Bears']);
    expect(texts(s).some((t) => /^Alice blocks:.*Test Squire/.test(t))).toBe(false);
  });
});
