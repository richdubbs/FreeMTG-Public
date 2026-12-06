/**
 * CR 107.4h, 205.4g: paying by hand, a snow permanent whose mana ability has more costs than {T} (Arcum's Astrolabe: "{1}, {T}: Add one mana of any color.")
 * is marked snow like a snow land, so the player sees that its mana pays {S}.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type OracleCard, type PayCostDecision } from '../../src/index';
import { act, find, scenario } from '../m3/scenario';

const synthetic = (name: string, type: string, cost: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', type_line: type, mana_cost: cost, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
const ASTROLABE = synthetic('Test Astrolabe', 'Snow Artifact', '{S}', '{1}, {T}: Add one mana of any color.');
const PLAIN_LABE = synthetic('Test Labe', 'Artifact', '{1}', '{1}, {T}: Add one mana of any color.');
const TROLL = synthetic('Test Troll', 'Creature — Troll', '{1}{S}', '', ['2', '3']);

describe('pay by hand: a snow source with a mana cost says it is snow', () => {
  it('Test Astrolabe is snow, Test Labe is not', () => {
    const s = scenario(['Forest'], { defs: [ASTROLABE, PLAIN_LABE, TROLL], p1: { hand: ['Test Troll'], battlefield: ['Forest', 'Forest', 'Forest', 'Test Astrolabe', 'Test Labe'] } });
    const pay = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Troll', 'hand', 'p1') });
    expect(pay.pending?.kind).toBe('payCost');
    const srcs = (pay.pending as PayCostDecision).manaSources;
    expect(srcs.find((m) => m.objectId === find(s, 'Test Astrolabe', 'battlefield'))?.snow).toBe(true);
    expect(srcs.find((m) => m.objectId === find(s, 'Test Labe', 'battlefield'))?.snow).toBeUndefined();
  });
});
