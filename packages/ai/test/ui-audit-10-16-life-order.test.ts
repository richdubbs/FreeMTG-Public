/**
 * The computer as the player who chooses the order of replacement effects on its own life gain (CR 616.1): it applies first the effect that leaves it with
 * the most life, as the options' "(This first: ...)" endings say (effects/propose.ts#lifeGainOutcomes).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, find, pass, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (name: string, text: string, type = 'Enchantment'): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [] } as OracleCard);
const DEFS = [
  card('Boon Reflection', 'If you would gain life, you gain twice that much life instead.'),
  card('Tainted Remedy', 'If an opponent would gain life, that player loses that much life instead.'),
  card('Sulfuric Vortex', "At the beginning of each player's upkeep, this enchantment deals 2 damage to that player.\nIf a player would gain life, that player gains no life instead."),
  card('Test Life', 'You gain 3 life.', 'Sorcery'),
];

function gainWith(mine: string): { life: number; asked: string[] } {
  let s: GameState = scenario([], { p1: { hand: ['Test Life'], battlefield: [mine] }, p2: { battlefield: ['Tainted Remedy'] }, defs: DEFS });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Life', 'hand', 'p1') } as never);
  const asked: string[] = [];
  for (let i = 0; i < 30 && s.pending && !s.result && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) {
    if (s.pending.kind === 'chooseReplacement') {
      asked.push(s.pending.prompt);
      const v = viewFor(s, s.pending.player);
      const r = applyAction(s, chooseAction(v, v.pending!, 'life-order'));
      if (r.error) throw new Error(r.error.message);
      s = r.state;
    } else if (s.pending.kind === 'priority') s = pass(s);
    else {
      const v = viewFor(s, s.pending.player);
      s = applyAction(s, chooseAction(v, v.pending!, 'life-order')).state;
    }
  }
  return { life: s.players[0]!.life, asked };
}

describe('the computer orders replacement effects on its own life gain for the most life (CR 616.1, 119.10)', () => {
  it('Sulfuric Vortex and an opponent\'s Tainted Remedy: Vortex first, so it gains nothing and loses nothing', () => {
    const r = gainWith('Sulfuric Vortex');
    expect(r.asked.length).toBe(1);
    expect(r.life).toBe(20);
  });
  it('Boon Reflection and an opponent\'s Tainted Remedy: Tainted Remedy first, so it loses 3, not 6', () => {
    const r = gainWith('Boon Reflection');
    expect(r.asked.length).toBe(1);
    expect(r.life).toBe(17);
  });
});
