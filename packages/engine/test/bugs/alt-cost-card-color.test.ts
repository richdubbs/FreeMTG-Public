/** CR 118.9: the price of Force of Will's alternative cost names the color of the card to exile ("Exile 1 blue card from your hand"), in the menu and the log. */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type OracleCard } from '../../src';
import { act, castAuto, scenario } from '../m3/scenario';

const card = (name: string, type: string, cost: string, text: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: ['U'], keywords: [] } as OracleCard) as CardDef;
const FOW = card('Force of Will', 'Instant', '{3}{U}{U}', "You may pay 1 life and exile a blue card from your hand rather than pay this spell's mana cost.\nCounter target spell.");
const COUNTER = card('Counterspell', 'Instant', '{U}{U}', 'Counter target spell.');
const BEARS = card('Runeclaw Bear', 'Creature — Bear', '{1}{G}', '');

describe('alternative cost words', () => {
  it('CR 118.9: Force of Will says "Exile 1 blue card from your hand"', () => {
    let s = scenario(['Forest'], { p1: { hand: ['Runeclaw Bear'], battlefield: ['Forest', 'Forest'] }, p2: { hand: ['Force of Will', 'Counterspell'] }, defs: [FOW, COUNTER, BEARS] });
    s = castAuto(s, 'Runeclaw Bear');
    s = act(s, { type: 'pass', player: 'p1' });
    const fow = legalActions(s, 'p2').find((a) => a.action.type === 'cast' && a.label.startsWith('Cast Force of Will'));
    expect(fow?.cost).toBe('Pay 1 life, Exile 1 blue card from your hand');
  });
});
