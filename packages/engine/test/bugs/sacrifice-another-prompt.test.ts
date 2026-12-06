/** A "Sacrifice another creature" cost (Woe Strider, CR 118.3) names what may be sacrificed, as Village Rites' question names a creature. */
import { expect, it } from 'vitest';
import type { CardDef, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, find, scenario } from '../m3/scenario';

const def = (name: string, type_line: string, oracle_text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line, oracle_text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard) as CardDef;
const STRIDER = def('Test Strider', 'Creature — Horror', 'Sacrifice another creature: Scry 1.', ['3', '2']);
const BEAR = def('Test Bear', 'Creature — Bear', '', ['2', '2']);
const GOAT = def('Test Goat', 'Creature — Goat', '', ['0', '1']);

it('Woe Strider-style cost asks "Sacrifice 1 other creature to pay for ..."', () => {
  let s = scenario([], { defs: [STRIDER, BEAR, GOAT], p1: { battlefield: ['Test Strider', 'Test Bear', 'Test Goat'] } });
  const strider = find(s, 'Test Strider', 'battlefield');
  s = act(s, { type: 'activate', player: 'p1', source: strider, ability: 'p:0:0' } as never);
  expect(s.pending?.kind).toBe('chooseObjects');
  expect(s.pending?.prompt).toBe("Sacrifice 1 other creature to pay for Test Strider's ability.");
  expect((s.pending as { options: string[] }).options).not.toContain(strider);
});
