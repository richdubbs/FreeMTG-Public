/**
 * Commander worker, round edh-j-404: Desolation's two sentences played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * CR cites are written from memory: unverified.
 *
 *   CR 106.12, 605.1a   "each player who tapped a land for mana this turn" (turn statistics, not the history: mana abilities are not kept there)
 *   CR 701.21a, 608.2c  "sacrifices a land of their choice. ... deals 2 damage to each player who sacrificed a Plains this way."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { activatedAbilities } from '../../../src/rules/abilities';
import { act, advanceTo, answer, find, life, pass, scenario } from '../../m3/scenario';
import { full } from '../cmd3/helpers';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const TEXT = 'At the beginning of each end step, each player who tapped a land for mana this turn sacrifices a land of their choice. ~ deals 2 damage to each player who sacrificed a Plains this way.';
const BLIGHT = card('Test Dusk Blight', 'Enchantment', TEXT);
const PLAINS = 'Plains';
const ROCK = card('Test Mana Rock', 'Artifact', '{T}: Add {C}.');

/** Tap p1's named land for mana (its first ability). */
const tap = (s: GameState, name: string): GameState => {
  const id = find(s, name, 'battlefield', 'p1');
  return act(s, { type: 'activate', player: 'p1', source: id, ability: activatedAbilities(s, s.objects[id]!)[0]!.key } as never);
};
/** Pass priority until the end step's trigger has resolved, choosing the land named `give` when asked which to sacrifice (the first offered otherwise). */
function throughEnd(s0: GameState, give?: string): GameState {
  let s = advanceTo(s0, s0.turn.number, 'end');
  for (let guard = 0; guard < 60; guard++) {
    const p = s.pending as unknown as { kind: string; options?: string[]; min?: number; player?: string } | null;
    if (p === null || (s.turn.step !== 'end' && s.turn.step !== 'cleanup') || (p.kind === 'priority' && s.zones.stack.length === 0)) break;
    if (p.kind === 'chooseObjects') {
      const opts = p.options ?? [];
      const pick = give !== undefined ? opts.find((o) => s.objects[o]!.defId === give) ?? opts[0]! : opts[0]!;
      s = answer(s, { kind: 'chooseObjects', ids: [pick] });
    } else if (p.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const lands = (s: GameState, player: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === player && s.objects[id]!.defId !== 'Test Dusk Blight').map((id) => s.objects[id]!.defId).sort();
const game = (p1: string[], p2: string[]): GameState => scenario(['Plains', 'Forest'], { defs: [BLIGHT, ROCK], p1: { battlefield: ['Test Dusk Blight', ...p1] }, p2: { battlefield: p2 } } as never);

describe('CR 106.12, 701.21a, 608.2c: Desolation-style end step (each player who tapped a land for mana sacrifices a land; those who sacrificed a Plains are dealt 2)', () => {
  it('is full', () => expect(full(BLIGHT)).toBe(true));
  it('the player who tapped a land for mana sacrifices a land of their choice and is dealt 2 damage when it was a Plains', () => {
    const s0 = tap(game([PLAINS, 'Forest'], [PLAINS]), PLAINS);
    expect(s0.players.find((p) => p.id === 'p1')!.turnStats.tappedLandForMana).toBe(true);
    const s1 = throughEnd(s0, PLAINS);
    expect(lands(s1, 'p1')).toEqual(['Forest']);
    expect(life(s1, 'p1')).toBe(18);
  });
  it('negative: sacrificing a Forest is no Plains: the sacrificing player takes no damage', () => {
    const s1 = throughEnd(tap(game([PLAINS, 'Forest'], [PLAINS]), PLAINS), 'Forest');
    expect(lands(s1, 'p1')).toEqual([PLAINS]);
    expect(life(s1, 'p1')).toBe(20);
  });
  it('negative: the opponent tapped no land: they sacrifice nothing and take no damage', () => {
    const s1 = throughEnd(tap(game([PLAINS, 'Forest'], [PLAINS, PLAINS]), PLAINS), PLAINS);
    expect(lands(s1, 'p2')).toEqual([PLAINS, PLAINS]);
    expect(life(s1, 'p2')).toBe(20);
  });
  it('negative: nobody tapped a land for mana: nobody sacrifices anything', () => {
    const s1 = throughEnd(game([PLAINS, 'Forest'], [PLAINS]), PLAINS);
    expect(lands(s1, 'p1')).toEqual(['Forest', PLAINS]);
    expect(life(s1, 'p1')).toBe(20);
    expect(life(s1, 'p2')).toBe(20);
  });
  it('negative: a mana ability of an artifact is no land tapped for mana: the player sacrifices nothing', () => {
    const s0 = tap(game([PLAINS, 'Test Mana Rock'], [PLAINS]), 'Test Mana Rock');
    expect(s0.players.find((p) => p.id === 'p1')!.turnStats.tappedLandForMana).toBeUndefined();
    const s1 = throughEnd(s0, PLAINS);
    expect(lands(s1, 'p1')).toEqual([PLAINS, 'Test Mana Rock']);
    expect(life(s1, 'p1')).toBe(20);
  });
  it('the flag is a fact of the turn: it is gone in the next turn', () => {
    const s1 = advanceTo(tap(game([PLAINS], [PLAINS]), PLAINS), 2, 'upkeep');
    expect(s1.players.find((p) => p.id === 'p1')!.turnStats.tappedLandForMana).toBeUndefined();
  });
});
