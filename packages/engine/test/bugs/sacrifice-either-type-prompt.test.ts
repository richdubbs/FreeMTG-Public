/** The sacrifice question of Deadly Dispute ("sacrifice an artifact or creature", CR 118.3) names what may be sacrificed, as Village Rites' names a creature. */
import { expect, it } from 'vitest';
import type { CardDef, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, find, scenario } from '../m3/scenario';

const def = (name: string, type_line: string, oracle_text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line, oracle_text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard) as CardDef;
const DISPUTE = def('Deadly Dispute', 'Instant', 'As an additional cost to cast this spell, sacrifice an artifact or creature.\nDraw two cards and create a Treasure token.');
const TRINKET = def('Test Trinket', 'Artifact', '');
const BEAR = def('Test Bear', 'Creature — Bear', '', ['2', '2']);

it('Deadly Dispute asks "Sacrifice 1 artifact or creature to pay for Deadly Dispute."', () => {
  let s = scenario([], { defs: [DISPUTE, TRINKET, BEAR], p1: { hand: ['Deadly Dispute'], battlefield: ['Test Bear', 'Test Trinket'] } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Deadly Dispute', 'hand') });
  expect(s.pending?.kind).toBe('chooseObjects');
  expect(s.pending?.prompt).toBe('Sacrifice 1 artifact or creature to pay for Deadly Dispute.');
});
