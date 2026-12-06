/**
 * edh-n-10: the readings of the round (no template of its own: the generic "cast ~ only if {c:Cond}" of std-rl takes the new Cond reading, eff.damage the new Player reading) and their near
 * misses, which stay manual (design 6.8 G9). Synthetic wordings and names (design 6.10); CR cites from memory (unverified): CR 601.3, 120.1, 400.7.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import { full } from '../cmd3/helpers';

const spellCard = (text: string) => compileCard({ name: 'Test Probe', layout: 'normal', mana_cost: '{R}', type_line: 'Instant', oracle_text: text, colors: ['R'] } as OracleCard);
const R = 'red instant or sorcery spell';

describe('edh-n-10 readings and near misses (CR 601.3, 120.1, 400.7)', () => {
  it('"you were dealt damage this turn by a ..." and "the controller of the last ... that dealt damage to you this turn" are automated', () => {
    expect(full(spellCard(`Cast this spell only if you were dealt damage this turn by a ${R}.\n~ deals 3 damage to the controller of the last ${R} that dealt damage to you this turn.`))).toBe(true);
  });
  it('near misses stay manual: a controller in the description, another scope, another player, "first", a plural', () => {
    for (const t of [
      `Cast this spell only if you were dealt damage this turn by a ${R} you control.`,
      `Cast this spell only if you were dealt damage this game by a ${R}.`,
      `Cast this spell only if an opponent was dealt damage this turn by a ${R}.`,
      `~ deals 3 damage to the controller of the last ${R} that dealt damage to an opponent this turn.`,
      `~ deals 3 damage to the controller of the first ${R} that dealt damage to you this turn.`,
      `~ deals 3 damage to the controller of the last ${R} that dealt damage to you this game.`,
      `~ deals 3 damage to the controller of the last ${R}s that dealt damage to you this turn.`,
    ]) expect(full(spellCard(t)), t).toBe(false);
  });
});
