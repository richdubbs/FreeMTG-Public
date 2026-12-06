/**
 * edh-k-1102 (Commander group E): Imprison, played through the engine with the Oracle wording on an invented name (design 6.10), compiled by the game's default compiler.
 * Bob (p2) controls the Aura, Alice (p1) the enchanted creature. CR cites from memory: unverified.
 *
 *   CR 602.2, 605.1a, 107.5, 701.6a   "Whenever a player activates an ability of enchanted creature with {T} in its activation cost that isn't a mana ability, you may pay {1}. If you do, counter that ability. If you don't, destroy this Aura."
 *   CR 508.1, 506.4, 509.1            "Whenever enchanted creature attacks or blocks, you may pay {1}. If you do, tap the creature, remove it from combat, ... If you don't, destroy this Aura."
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, type GameState } from '../../../src/index';
import { act, find, life, put, scenario } from '../../m3/scenario';
import { declareBlockers, passUntil } from '../../m4/helpers';
import { attackWith, card, full, resolveAll, settle } from '../cmd3/helpers';

const IMPRISON = card('Test Imprison', 'Enchantment — Aura', "Enchant creature\nWhenever a player activates an ability of enchanted creature with {T} in its activation cost that isn't a mana ability, you may pay {1}. If you do, counter that ability. If you don't, destroy this Aura.\nWhenever enchanted creature attacks or blocks, you may pay {1}. If you do, tap the creature, remove it from combat, and creatures it was blocking that had become blocked by only that creature this combat become unblocked. If you don't, destroy this Aura.".replace(/this Aura/g, '~'));
const TAPPER = card('Test Tap Imp', 'Creature — Imp', '{T}: You gain 1 life.', ['1', '1']);
const FREE = card('Test Free Imp', 'Creature — Imp', '{0}: You gain 1 life.', ['1', '1']);
const MANA = card('Test Mana Imp', 'Creature — Imp', '{T}: Add {C}.', ['1', '1']);
const OTHER = card('Test Other Imp', 'Creature — Imp', '{T}: You gain 1 life.', ['1', '1']);
const defs = [IMPRISON, TAPPER, FREE, MANA, OTHER];

const game = (creature: string): GameState => {
  const s0 = scenario([], { defs, p1: { battlefield: [creature, 'Test Other Imp'] }, p2: { battlefield: ['Plains'] } });
  s0.objects[put(s0, 'p2', 'battlefield', 'Test Imprison')]!.attachedTo = find(s0, creature, 'battlefield', 'p1');
  return s0;
};
const activate = (s: GameState, name: string, yes: boolean): GameState => {
  const src = find(s, name, 'battlefield', 'p1');
  const a = act(s, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key });
  return resolveAll(settle(a, { targets: [], yes }), { yes });
};
const auraThere = (s: GameState): boolean => s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Imprison');

describe('CR 602.2, 701.6a: Imprison counters an activated {T} ability of the enchanted creature when its controller pays {1}', () => {
  it('is full', () => expect(full(IMPRISON)).toBe(true));
  it('paying {1}: the ability is countered (no life gained) and the Aura stays', () => {
    const s0 = game('Test Tap Imp');
    const s = activate(s0, 'Test Tap Imp', true);
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
    expect(auraThere(s)).toBe(true);
    expect(s.zones.stack.length).toBe(0);
  });
  it('not paying: the Aura is destroyed and the ability resolves', () => {
    const s0 = game('Test Tap Imp');
    const s = activate(s0, 'Test Tap Imp', false);
    expect(auraThere(s)).toBe(false);
    expect(life(s, 'p1')).toBe(life(s0, 'p1') + 1);
  });
  it('negative: an ability with no {T} in its cost does not trigger it', () => {
    const s0 = game('Test Free Imp');
    const s = activate(s0, 'Test Free Imp', false);
    expect(auraThere(s)).toBe(true);
    expect(life(s, 'p1')).toBe(life(s0, 'p1') + 1);
  });
  it('negative: a mana ability with {T} does not trigger it', () => {
    const s0 = game('Test Mana Imp');
    const s = activate(s0, 'Test Mana Imp', false);
    expect(auraThere(s)).toBe(true);
  });
  it('negative: the ability of a creature that is not enchanted does not trigger it', () => {
    const s0 = game('Test Tap Imp');
    const s = activate(s0, 'Test Other Imp', false);
    expect(auraThere(s)).toBe(true);
    expect(life(s, 'p1')).toBe(life(s0, 'p1') + 1);
  });
});

describe('CR 508.1, 506.4, 509.1: "Whenever enchanted creature attacks or blocks": pay {1} to tap it and remove it from combat, or destroy the Aura', () => {
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2']);
  const base = (): GameState => {
    const s0 = scenario([], { defs: [...defs, BEAR], p1: { battlefield: [{ name: 'Test Free Imp', since: -1 }, { name: 'Test Plain Bear', since: -1 }] }, p2: { battlefield: ['Plains', 'Test Plain Bear'] } });
    s0.objects[put(s0, 'p2', 'battlefield', 'Test Imprison')]!.attachedTo = find(s0, 'Test Free Imp', 'battlefield', 'p1');
    return s0;
  };
  it('attacking, paying {1}: the attacker is removed from combat (no damage) and the Aura stays', () => {
    const s0 = base();
    const a = attackWith(s0, [find(s0, 'Test Free Imp', 'battlefield', 'p1')]);
    expect(a.zones.stack.length).toBe(1);
    const r = resolveAll(a, { yes: true });
    expect(auraThere(r)).toBe(true);
    const r2 = passUntil(r, (x) => x.turn.step === 'endCombat' || x.turn.step === 'main2', 'the end of combat');
    expect(life(r2, 'p2')).toBe(life(s0, 'p2'));
  });
  it('attacking, not paying: the Aura is destroyed and the attacker deals its damage', () => {
    const s0 = base();
    const r = resolveAll(attackWith(s0, [find(s0, 'Test Free Imp', 'battlefield', 'p1')]), { yes: false });
    expect(auraThere(r)).toBe(false);
    const r1 = passUntil(r, (x) => x.pending?.kind === 'declareBlockers', 'the declare blockers decision');
    const r2 = passUntil(declareBlockers(r1, []), (x) => x.turn.step === 'endCombat' || x.turn.step === 'main2', 'the end of combat');
    expect(life(r2, 'p2')).toBe(life(s0, 'p2') - 1);
  });
  it('negative: an attacking creature that is not enchanted does not trigger it', () => {
    const s0 = base();
    const a = attackWith(s0, [find(s0, 'Test Plain Bear', 'battlefield', 'p1')]);
    expect(a.zones.stack.length).toBe(0);
    expect(auraThere(a)).toBe(true);
  });
  it('blocking: an enchanted blocker, paying {1}, is removed from combat and the attacker it blocked is unblocked', () => {
    const s0 = base();
    s0.objects[find(s0, 'Test Imprison', 'battlefield', 'p2')]!.attachedTo = find(s0, 'Test Plain Bear', 'battlefield', 'p2');
    const atk = find(s0, 'Test Plain Bear', 'battlefield', 'p1');
    const blocker = find(s0, 'Test Plain Bear', 'battlefield', 'p2');
    let s = passUntil(attackWith(s0, [atk]), (x) => x.pending?.kind === 'declareBlockers', 'the declare blockers decision');
    s = declareBlockers(s, [[blocker, atk]]);
    s = resolveAll(passUntil(s, (x) => x.zones.stack.length > 0, 'the Imprison trigger'), { yes: true });
    expect(auraThere(s)).toBe(true);
    const r = passUntil(s, (x) => x.turn.step === 'endCombat' || x.turn.step === 'main2', 'the end of combat');
    expect(life(r, 'p2')).toBe(life(s0, 'p2') - 2); // the attacker became unblocked: its damage goes to the player
  });
});
