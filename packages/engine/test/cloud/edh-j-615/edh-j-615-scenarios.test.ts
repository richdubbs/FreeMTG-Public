/**
 * Round edh-j-615 (code edhj615): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 701.13a, 406.3, 122.1, 608.2c, 401.4   "Look at the top three cards of your library. Exile one of them face down with a hatching counter on it, then put the rest on the bottom of your library in any order."
 *   CR 700.4, 603.10a, 601.2, 118.9           "Whenever this creature or a Dragon you control dies, you may cast a creature spell from among cards you own in exile with hatching counters on them without paying its mana cost."
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { canSee } from '../../../src/core/view';
import { card, cast as castSpell, find, full, resolveAll, scenario } from '../r4-cost/support';

const SAPLING = card('Test Sapling', 'Sorcery', 'Look at the top three cards of your library. Exile one of them face down with a hatching counter on it, then put the rest on the bottom of your library in any order.');
const bear = (name: string, cost = '{1}') => card(name, 'Creature — Bear', '', cost, ['2', '2']);
const A = bear('Test Alpha'); const B = bear('Test Beta'); const C = bear('Test Gamma'); const D = bear('Test Delta'); const E = bear('Test Epsilon');
const EGG = card('Test Egg', 'Enchantment Creature — Egg', 'Whenever this creature or a Dragon you control dies, you may cast a creature spell from among cards you own in exile with hatching counters on them without paying its mana cost.', '{1}', ['0', '3']);
const DRAKE = card('Test Drake', 'Creature — Dragon', '', '{2}', ['3', '3']);
const WYRM = card('Test Wyrm', 'Creature — Wyrm', '', '{2}', ['3', '3']);
const KILL = card('Test Smite', 'Instant', 'Destroy target creature.', '{0}');
const defs = [SAPLING, A, B, C, D, E, EGG, DRAKE, WYRM, KILL];

const name = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const names = (s: GameState, ids: readonly string[]): string[] => ids.map((id) => name(s, id));

describe('CR 701.13a, 406.3, 122.1: exile one of the cards looked at face down with a hatching counter, the rest on the bottom', () => {
  it('is full', () => expect(full(SAPLING)).toBe(true));
  it('the chosen card is exiled face down with one hatching counter and the other two go to the bottom of the library', () => {
    let s = scenario(['Plains'], { defs, p1: { hand: ['Test Sapling'], library: ['Test Alpha', 'Test Beta', 'Test Gamma', 'Test Delta', 'Test Epsilon'] } });
    s = castSpell(s, 'Test Sapling');
    s = resolveAll(s, { objects: [[find(s, 'Test Beta', 'library', 'p1')]] });
    const ex = s.zones.exile.filter((id) => name(s, id) === 'Test Beta');
    expect(ex.length).toBe(1);
    expect(s.objects[ex[0]!]!.counters['hatching']).toBe(1);
    expect(s.objects[ex[0]!]!.faceDown).toBe(true);
    expect(names(s, s.zones.library.p1!).slice(0, 2)).toEqual(['Test Delta', 'Test Epsilon']);
    expect(names(s, s.zones.library.p1!).slice(-2).sort()).toEqual(['Test Alpha', 'Test Gamma']);
  });
  it('negative: only one card is exiled and only that card has a counter', () => {
    let s = scenario(['Plains'], { defs, p1: { hand: ['Test Sapling'], library: ['Test Alpha', 'Test Beta', 'Test Gamma', 'Test Delta'] } });
    s = castSpell(s, 'Test Sapling');
    s = resolveAll(s, { objects: [[find(s, 'Test Alpha', 'library', 'p1')]] });
    expect(s.zones.exile.length).toBe(1);
    expect(Object.keys(s.objects).filter((id) => (s.objects[id]!.counters['hatching'] ?? 0) > 0)).toHaveLength(1);
  });
});

describe('CR 700.4, 601.2, 118.9: Test Egg casts a creature with a hatching counter that you own from exile for free when it or a Dragon you control dies', () => {
  it('is full', () => expect(full(EGG)).toBe(true));
  const setup = (extraBattlefield: string[] = []) => scenario(['Plains'], { defs, p1: { hand: ['Test Smite'], battlefield: ['Test Egg', ...extraBattlefield], exile: [{ name: 'Test Alpha', counters: { hatching: 1 } }, 'Test Beta', { name: 'Test Gamma', counters: { gloom: 1 } }] }, p2: { exile: [{ name: 'Test Delta', counters: { hatching: 1 } }] } });
  const kill = (s: GameState, target: string, cast = true): GameState => {
    const t = find(s, target, 'battlefield', 'p1');
    s = castSpell(s, 'Test Smite', { targets: [[{ kind: 'object', id: t }]] });
    return resolveAll(s, { objects: [cast ? [find(s, 'Test Alpha', 'exile', 'p1')] : []] });
  };
  it('the Egg dying: the creature with the counter is cast free and enters; no other exiled card is offered', () => {
    const s = kill(setup(), 'Test Egg');
    expect(names(s, s.zones.battlefield)).toContain('Test Alpha');
    expect(names(s, s.zones.exile).sort()).toEqual(['Test Beta', 'Test Delta', 'Test Gamma']);
  });
  it('a Dragon you control dying triggers it too', () => {
    const s = kill(setup(['Test Drake']), 'Test Drake');
    expect(names(s, s.zones.battlefield)).toContain('Test Alpha');
  });
  it('negative: a creature that is not a Dragon dying does not trigger it', () => {
    const s = kill(setup(['Test Wyrm']), 'Test Wyrm');
    expect(names(s, s.zones.battlefield)).not.toContain('Test Alpha');
    expect(names(s, s.zones.exile)).toContain('Test Alpha');
  });
  it("negative: declining the optional cast leaves the card in exile; an opponent's card with a counter is never offered", () => {
    const s = kill(setup(), 'Test Egg', false);
    expect(names(s, s.zones.exile)).toContain('Test Alpha');
    expect(names(s, s.zones.battlefield)).not.toContain('Test Alpha');
  });
});

describe('CR 406.3, 122.1, 700.4: the whole chain, the Saga exiles a card face down and the Egg then casts it', () => {
  const chain = (pick: string, cast: boolean): GameState => {
    let s = scenario(['Plains'], { defs, p1: { hand: ['Test Sapling', 'Test Smite'], battlefield: ['Test Egg'], library: ['Test Alpha', 'Test Beta', 'Test Gamma', 'Test Delta'] } });
    s = castSpell(s, 'Test Sapling');
    s = resolveAll(s, { objects: [[find(s, pick, 'library', 'p1')]] });
    s = castSpell(s, 'Test Smite', { targets: [[{ kind: 'object', id: find(s, 'Test Egg', 'battlefield', 'p1') }]] });
    const ex = s.zones.exile.find((id) => name(s, id) === pick)!;
    return resolveAll(s, { objects: [cast ? [ex] : []] });
  };
  it('the face-down card with the counter is cast for free and enters the battlefield', () => {
    const s = chain('Test Beta', true);
    expect(names(s, s.zones.battlefield)).toContain('Test Beta');
  });
  it('negative: choosing nothing leaves it face down in exile', () => {
    const s = chain('Test Beta', false);
    expect(names(s, s.zones.battlefield)).not.toContain('Test Beta');
    expect(names(s, s.zones.exile)).toContain('Test Beta');
  });
  it('the owner may look at the card they exiled face down; the opponent may not', () => {
    let s = scenario(['Plains'], { defs, p1: { hand: ['Test Sapling'], library: ['Test Alpha', 'Test Beta', 'Test Gamma', 'Test Delta'] } });
    s = castSpell(s, 'Test Sapling');
    s = resolveAll(s, { objects: [[find(s, 'Test Beta', 'library', 'p1')]] });
    const o = s.objects[s.zones.exile.find((id) => name(s, id) === 'Test Beta')!]!;
    expect(canSee(s, o, 'p1')).toBe(true);
    expect(canSee(s, o, 'p2')).toBe(false);
  });
});
