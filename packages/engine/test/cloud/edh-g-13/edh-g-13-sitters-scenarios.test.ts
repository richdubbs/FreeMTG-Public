/**
 * edh-g-13 (Commander group B/D, part 13): "When ~ enters, choose one or both. Each mode must target a different player. • Target player chooses a creature they control and puts two
 * +1/+1 counters on it. • Target player returns a creature or land card from their graveyard to their hand." played through the engine with a synthetic card (invented name, design 6.10).
 * CR cites from memory (unverified): CR 700.2 (modes), 115.3 (the same target only once per mode), 608.2d (the chosen player decides), 122.1.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { act, answer } from '../../m5/helpers';
import { castWith, drive, namesIn, resolveAll, scenario, synthetic, target } from '../../m6/costs/support';

const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const modes = (...ids: number[]): DecisionAnswer => ({ kind: 'chooseOption', ids: ids.map(String) });
const counters = (s: GameState, id: ObjectId): number => s.objects[id]!.counters?.['+1/+1'] ?? 0;

const SITTERS = synthetic('Test Sitter Twins', 'Creature — Human', '{2}{G}', 'When ~ enter, choose one or both. Each mode must target a different player.\n• Target player chooses a creature they control and puts two +1/+1 counters on it.\n• Target player returns a creature or land card from their graveyard to their hand.', { power: '2', toughness: '2' });
const BEAR = synthetic('Test Bear Two', 'Creature — Bear', '{1}{G}', '', { power: '2', toughness: '2' });
const CUB = synthetic('Test Cub Two', 'Creature — Bear', '{1}{G}', '', { power: '2', toughness: '1' });
const OX = synthetic('Test Ox Three', 'Creature — Ox', '{2}{G}', '', { power: '3', toughness: '3' });
const DEFS = [SITTERS, BEAR, CUB, OX];
const idOf = (s: GameState, name: string, owner: 'p1' | 'p2'): ObjectId => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === owner)!.id;

describe('edh-g-13: "Target player chooses a creature they control and puts two +1/+1 counters on it." in a modal enters trigger (CR 700.2, 115.3, 608.2d)', () => {
  it('the card compiles fully automated', () => expect(full(SITTERS)).toBe(true));
  const enter = (p2: string[], p1gy: string[] = []): GameState => {
    const s0 = scenario(['Forest'], { defs: DEFS, p1: { hand: ['Test Sitter Twins'], battlefield: ['Forest', 'Forest', 'Forest'], graveyard: p1gy }, p2: { battlefield: p2 } });
    let s = castWith(s0, 'Test Sitter Twins');
    s = drive(act(s, { type: 'pass', player: 'p1' }));
    return drive(act(s, { type: 'pass', player: s.pending!.player })); // the creature resolves; the enters trigger asks for its modes
  };
  it('the chosen player decides which of their creatures gets the counters, and only that one does; the other mode returns the other player\'s card', () => {
    let s = enter(['Test Bear Two', 'Test Cub Two'], ['Test Ox Three']);
    expect(s.pending?.kind).toBe('chooseOption');
    s = answer(s, modes(0, 1));
    s = answer(s, target('p2')); // mode 1: p2 chooses and puts the counters
    s = answer(s, target('p1')); // mode 2: p1 returns a card from their own graveyard
    expect([...(s.pending as unknown as { players?: string[] }).players ?? []]).toEqual([]);
    s = resolveAll(s);
    // p2 is asked which creature (two candidates)
    for (let g = 0; g < 5 && s.pending && s.pending.kind !== 'priority'; g++) {
      const p = s.pending as unknown as { kind: string; player: string; options?: ObjectId[]; min?: number };
      expect(p.kind).toBe('chooseObjects');
      expect(p.player).toBe('p2');
      s = resolveAll(answer(s, { kind: 'chooseObjects', ids: [idOf(s, 'Test Cub Two', 'p2')] }));
    }
    expect(counters(s, idOf(s, 'Test Cub Two', 'p2'))).toBe(2);
    expect(counters(s, idOf(s, 'Test Bear Two', 'p2'))).toBe(0);
    expect(namesIn(s, 'graveyard', 'p1')).not.toContain('Test Ox Three');
  });
  it('the choice is the chosen player\'s: choosing the other creature puts the counters on that one', () => {
    let s = enter(['Test Bear Two', 'Test Cub Two'], ['Test Ox Three']);
    expect(s.pending?.kind).toBe('chooseOption');
    s = answer(s, modes(0, 1));
    s = answer(s, target('p2')); // mode 1: p2 chooses and puts the counters
    s = answer(s, target('p1')); // mode 2: p1 returns a card from their own graveyard
    expect([...(s.pending as unknown as { players?: string[] }).players ?? []]).toEqual([]);
    s = resolveAll(s);
    // p2 is asked which creature (two candidates)
    for (let g = 0; g < 5 && s.pending && s.pending.kind !== 'priority'; g++) {
      const p = s.pending as unknown as { kind: string; player: string; options?: ObjectId[]; min?: number };
      expect(p.kind).toBe('chooseObjects');
      expect(p.player).toBe('p2');
      s = resolveAll(answer(s, { kind: 'chooseObjects', ids: [idOf(s, 'Test Bear Two', 'p2')] }));
    }
    expect(counters(s, idOf(s, 'Test Bear Two', 'p2'))).toBe(2);
    expect(counters(s, idOf(s, 'Test Cub Two', 'p2'))).toBe(0);
    expect(namesIn(s, 'graveyard', 'p1')).not.toContain('Test Ox Three');
  });
  it('negative: choosing only the second mode puts no counters on anything', () => {
    let s = enter(['Test Bear Two'], ['Test Ox Three']);
    s = answer(s, modes(1));
    s = resolveAll(answer(s, target('p1')));
    expect(counters(s, idOf(s, 'Test Bear Two', 'p2'))).toBe(0);
    expect(namesIn(s, 'graveyard', 'p1')).not.toContain('Test Ox Three');
  });
  it('negative: the same player for both modes is refused (CR 115.3)', () => {
    let s = enter(['Test Bear Two'], ['Test Ox Three']);
    s = answer(s, modes(0, 1));
    s = answer(s, target('p2'));
    expect(() => answer(s, target('p2'))).toThrow();
  });
  it('a player with no creature puts no counters (nothing to choose), the other mode still happens', () => {
    let s = enter([], ['Test Ox Three']);
    s = answer(s, modes(0, 1));
    s = answer(s, target('p2'));
    s = resolveAll(answer(s, target('p1')));
    expect(namesIn(s, 'graveyard', 'p1')).not.toContain('Test Ox Three');
  });
});
