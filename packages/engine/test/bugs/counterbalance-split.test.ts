/**
 * CR 202.3, 708.4, 709.4 (cites from memory, unverified): outside the stack a split card's mana value is the total of its halves' mana values.
 * Counterbalance revealing Wear // Tear (mana value {1}{R} + {W} = 3) counters a mana value 3 spell and not a mana value 2 spell (Counterbalance itself, {U}{U}).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard } from '../../src/index';
import { act, find, scenario } from '../m3/scenario';
import { resolveAll, settle } from '../cloud/cmd3/helpers';

const THREE = compileCard({ name: 'Test Three Charm', layout: 'normal', mana_cost: '{2}{U}', type_line: 'Instant', oracle_text: 'You gain 3 life.', colors: ['U'], keywords: [] } as unknown as OracleCard);

function run(spell: string, top: string): GameState {
  let s = scenario(['Counterbalance', 'Wear // Tear', 'Mountain', 'Island'], { defs: [THREE], p2: { battlefield: ['Counterbalance'], library: [top] }, p1: { hand: [spell] } });
  for (const t of 'UUU') s.players[0]!.manaPool.push({ type: t } as never);
  s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 10; guard++) s = settle(s, { yes: true });
  return resolveAll(s, { yes: true });
}
const inYard = (s: GameState, name: string): boolean => s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === name);
const life = (s: GameState): number => s.players[0]!.life;

describe('Counterbalance revealing a split card uses the combined mana value (CR 202.3, 708.4, 709.4)', () => {
  it('Wear // Tear revealed (mana value 3) counters a mana value 3 spell', () => {
    const s = run('Test Three Charm', 'Wear // Tear');
    expect(inYard(s, 'Test Three Charm')).toBe(true);
    expect(life(s)).toBe(20);
  });
  it('Wear // Tear revealed does not counter Counterbalance (mana value 2); Counterbalance revealed does', () => {
    expect(inYard(run('Counterbalance', 'Wear // Tear'), 'Counterbalance')).toBe(false);
    expect(inYard(run('Counterbalance', 'Counterbalance'), 'Counterbalance')).toBe(true);
  });
});
