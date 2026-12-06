/**
 * Round edh-j-328: the behaviour it added, played through the engine with synthetic cards (invented names, design 6.10).
 *
 *   CR 701.17a, 605.3b, 106.1, 107.4, 400.7j  "{T}, Mill a card: For each colored mana symbol in the milled card's mana cost, add one mana of that color." (Charmed Pendant):
 *      an activated ability (not a mana ability: its cost moves a card from a library, CR 605.1a as of 2026-09-25) whose cost mills; the mana is read from the card it milled; generic, {C} and {X} symbols add nothing (cites from memory, unverified)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, answer, legal, pass, pool, put, scenario } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';

const PENDANT = card('Test Milling Pendant', 'Artifact', "{T}, Mill a card: For each colored mana symbol in the milled card's mana cost, add one mana of that color.", undefined, '{1}');
const MULTI = card('Test Milled Multi', 'Sorcery', 'You gain 1 life.', undefined, '{2}{R}{R}{G}');
const GENERIC = card('Test Milled Generic', 'Sorcery', 'You gain 1 life.', undefined, '{3}');
const LAND = card('Test Milled Land', 'Land', '');
const TWOHYB = card('Test Milled TwoHybrid', 'Sorcery', 'You gain 1 life.', undefined, '{2/B}{2/B}{S}{C/W}');
const HYBRID = card('Test Milled Hybrid', 'Sorcery', 'You gain 1 life.', undefined, '{W/U}{B}');

const board = (top: string | null): GameState => {
  const s = scenario(['Mountain'], { defs: [PENDANT, MULTI, GENERIC, LAND, HYBRID, TWOHYB], p1: { battlefield: ['Test Milling Pendant'] } });
  s.zones.library['p1'] = []; // the scenario's 40-card library is emptied: only the card put here is milled
  if (top !== null) { const id = put(s, 'p1', 'library', top); const lib = s.zones.library['p1']!; lib.splice(lib.indexOf(id), 1); lib.unshift(id); }
  return s;
};
const activate = (s0: GameState): GameState => {
  const a = legal(s0, 'p1', 'activate').find((x) => /mill/i.test(x.label));
  expect(a, JSON.stringify(legal(s0, 'p1', 'activate').map((x) => x.label))).toBeDefined();
  const s1 = settle(act(s0, a!.action));
  expect(s1.zones.stack).toHaveLength(1); // CR 605.1a (2026-09-25 text): a cost that moves a card from a library makes it not a mana ability: it uses the stack
  expect(pool(s1, 'p1')).toBe('');
  return settle(pass(pass(s1)));
};
const inGy = (s: GameState, n: string): boolean => s.zones.graveyard['p1']!.some((id) => s.defs[s.objects[id]!.defId]!.name === n);

describe('CR 701.17a, 605.3b, 106.1: "{T}, Mill a card: For each colored mana symbol in the milled card\'s mana cost, add one mana of that color."', () => {
  it('the card is fully automated', () => {
    expect(full(PENDANT), JSON.stringify(PENDANT.automation)).toBe(true);
  });
  it('milling a {2}{R}{R}{G} card adds {R}{R}{G}: the generic symbol adds nothing', () => {
    const s = activate(board('Test Milled Multi'));
    expect(inGy(s, 'Test Milled Multi')).toBe(true);
    expect(pool(s, 'p1').split('').sort().join('')).toBe('GRR');
  });
  it('negative: a card with only generic mana in its cost adds no mana, and a land (no mana cost) adds none', () => {
    const s = activate(board('Test Milled Generic'));
    expect(inGy(s, 'Test Milled Generic')).toBe(true);
    expect(pool(s, 'p1')).toBe('');
    const t = activate(board('Test Milled Land'));
    expect(inGy(t, 'Test Milled Land')).toBe(true);
    expect(pool(t, 'p1')).toBe('');
  });
  it('negative: with an empty library the cost cannot be paid (CR 701.17b), so it cannot be activated', () => {
    const s = board(null);
    const a = legal(s, 'p1', 'activate').find((x) => /mill/i.test(x.label));
    let after: GameState | undefined;
    try { after = settle(act(s, a!.action)); } catch { after = undefined; } // paying the cost fails
    expect(after === undefined || after.zones.stack.length === 0).toBe(true);
  });
  it('the milled card is the one on top of the library, not a later one', () => {
    const s0 = board('Test Milled Multi');
    put(s0, 'p1', 'library', 'Test Milled Generic'); // below the top card
    const s = activate(s0);
    expect(inGy(s, 'Test Milled Generic')).toBe(false);
    expect(pool(s, 'p1').split('').sort().join('')).toBe('GRR');
  });
  it('a hybrid symbol adds one of its two colors (the player chooses), the {B} adds {B}', () => {
    let s = activate(board('Test Milled Hybrid'));
    expect(s.pending?.kind).toBe('chooseColor'); // the hybrid symbol: the player picks one of its colors (ruling 2005-11-01)
    s = settle(answer(s, { kind: 'chooseColor', color: 'U' }));
    expect(pool(s, 'p1')).toHaveLength(2);
    expect(pool(s, 'p1')).toContain('U');
    expect(pool(s, 'p1')).toContain('B');
  });
});

const RIP = card('Test Void Layer', 'Enchantment', 'If a card or token would be put into a graveyard from anywhere, exile it instead.', undefined, '{1}');
describe('edh-j-328 review fixes: symbol kinds and a replaced mill', () => {
  it('{2/B} counts as black, {C/W} as white, {S} adds nothing', () => {
    const s = activate(board('Test Milled TwoHybrid'));
    expect(pool(s, 'p1').split('').sort().join('')).toBe('BBW');
  });
  it('CR 701.17c: a milled card that a replacement exiled is still "the milled card" (read in exile)', () => {
    const s0 = scenario(['Mountain'], { defs: [PENDANT, MULTI, RIP], p1: { battlefield: ['Test Milling Pendant'] }, p2: { battlefield: ['Test Void Layer'] } });
    s0.zones.library['p1'] = [];
    const id = put(s0, 'p1', 'library', 'Test Milled Multi'); s0.zones.library['p1']!.splice(0, 1, id);
    const s = activate(s0);
    expect(inGy(s, 'Test Milled Multi')).toBe(false);
    expect(pool(s, 'p1').split('').sort().join('')).toBe('GRR');
  });
});
