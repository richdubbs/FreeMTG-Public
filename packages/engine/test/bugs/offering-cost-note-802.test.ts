/**
 * Offering (CR 702.48a): the button's cost "{4}{R}{R}, Sacrifice 1 Goblin" says that the mana is reduced by the sacrificed Goblin's mana cost, as emerge's
 * does: with four lands the player read "4RR" and could not tell it was castable.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type OracleCard } from '../../src/index';
import { find, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: ['R'], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const PATRON = card('Test Patron', 'Legendary Creature — Spirit', 'Goblin offering (You may cast this card any time you could cast an instant by sacrificing a Goblin and paying the difference in mana costs between this and the sacrificed Goblin. Mana cost includes color.)', '{4}{R}{R}', ['5', '5']);
const GOBLIN = card('Test Goblin', 'Creature — Goblin', '', '{1}{R}', ['1', '1']);

describe('offering: the cost on the button says it is reduced', () => {
  it('"... (the mana is reduced by the sacrificed permanent\'s mana cost)"', () => {
    const s = scenario(['Mountain'], { p1: { hand: ['Test Patron'], battlefield: ['Test Goblin', 'Mountain', 'Mountain', 'Mountain', 'Mountain'] }, defs: [PATRON, GOBLIN] });
    const patron = find(s, 'Test Patron', 'hand', 'p1');
    const offering = legalActions(s, 'p1').find((a) => a.object === patron && a.action.type === 'cast' && /offering/.test(String((a.action as { method?: string }).method)));
    expect(offering).toBeDefined();
    expect(offering!.cost).toMatch(/\(the mana is reduced by the sacrificed permanent's mana cost\)$/);
  });
});
