/**
 * Casting and activating from the graveyard, as the player sees it (CR 601.3, 118.9, 702.34a, 702.138a, 702.81a, 702.133a, 702.146a, 602.5d): each way from
 * the graveyard carries its cost (`costNote`: flashback, escape, disturb; retrace and jump-start are cast for the mana cost plus a discard), and
 * `graveyardWaits` says why a card with such a way can't be used right now (a sorcery during combat, unearth "only as a sorcery", a cost that can't be paid).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard, graveyardWaits, viewFor } from '../../src/index';
import { find, legal, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Think Twice', 'Instant', 'Draw a card.\nFlashback {2}{U} (You may cast this card from your graveyard for its flashback cost. Then exile it.)', '{1}{U}'),
  card('Deep Analysis', 'Sorcery', 'Target player draws two cards.\nFlashback—{1}{U}, Pay 3 life.', '{3}{U}'),
  card('Cling to Dust', 'Instant', 'Exile target card from a graveyard. If it was a creature card, you gain 3 life. Otherwise, you draw a card.\nEscape—{3}{B}, Exile five other cards from your graveyard. (You may cast this card from your graveyard for its escape cost.)', '{B}'),
  card('Mind Rot', 'Sorcery', 'Target player discards two cards.\nRetrace (You may cast this card from your graveyard by discarding a land card in addition to paying its other costs.)', '{2}{B}'),
  card("Chemister's Insight", 'Instant', 'Draw two cards.\nJump-start (You may cast this card from your graveyard by discarding a card in addition to paying its other costs. Then exile this card.)', '{3}{U}'),
  card('Dregscape Zombie', 'Creature — Zombie', 'Unearth {B} ({B}: Return this card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step or if it would leave the battlefield. Unearth only as a sorcery.)', '{1}{B}', ['2', '1']),
  card('Gravedigger', 'Creature — Zombie', 'When this creature enters, you may return another target creature card from your graveyard to your hand.', '{3}{B}', ['2', '2']),
  card('Test Pricey Recall', 'Instant', 'Draw a card.\nFlashback {9}{U}', '{1}{U}'),
  card('Test Filler', 'Artifact', '', '{1}'),
];
const GY = ['Think Twice', 'Deep Analysis', 'Cling to Dust', 'Mind Rot', "Chemister's Insight", 'Dregscape Zombie', 'Gravedigger', 'Test Pricey Recall', ...Array(5).fill('Test Filler')];

function start(): GameState {
  return scenario(['Island', 'Swamp', 'Forest'], { p1: { battlefield: [...Array(4).fill('Island'), ...Array(5).fill('Swamp')], graveyard: GY, hand: ['Forest'] }, defs: DEFS });
}

describe('casting from the graveyard: what the menu says it costs, and why a card waits', () => {
  it('CR 118.9, 601.3: each way from the graveyard carries its cost; the labels are unchanged', () => {
    const s = start();
    const notes = Object.fromEntries(legal(s, 'p1', 'cast').map((a) => [a.label, a.costNote]));
    expect(notes).toMatchObject({
      'Cast Think Twice with flashback': '{2}{U}',
      'Cast Deep Analysis with flashback': '{1}{U}, Pay 3 life',
      'Cast Cling to Dust (escape)': '{3}{B}, Exile 5 cards from your graveyard',
      'Cast Mind Rot': 'from your graveyard: its mana cost, and discard a land card',
      "Cast Chemister's Insight": 'from your graveyard: its mana cost, and discard 1 card',
    });
    expect(legal(s, 'p1').find((a) => a.label === 'Dregscape Zombie: Unearth {B}')).toBeDefined(); // an ability's label already shows its cost
  });
  it('CR 307.1, 602.5d: during combat the sorcery-speed ways wait and say why; an instant is offered; a card with no graveyard way is left out', () => {
    let s = start();
    for (let i = 0; i < 40 && s.turn.step !== 'beginCombat'; i++) s = pass(s);
    expect(s.turn.step).toBe('beginCombat');
    const waits = graveyardWaits(viewFor(s, 'p1'), 'p1');
    const why = (n: string) => waits.get(find(s, n, 'graveyard', 'p1'));
    expect(why('Deep Analysis')).toBe('You can only cast a sorcery during your main phase.');
    expect(why('Mind Rot')).toBe('You can only cast a sorcery during your main phase.');
    expect(why('Dregscape Zombie')).toBe('You can only activate this ability during your main phase.');
    expect(why('Test Pricey Recall')).toMatch(/^You can't pay \{9\}\{U\}/);
    expect(why('Think Twice')).toBeUndefined();
    expect(why('Gravedigger')).toBeUndefined();
    expect(why('Test Filler')).toBeUndefined();
  });
  it('in the main phase only the card whose cost can not be paid waits', () => {
    const s = start();
    expect([...graveyardWaits(viewFor(s, 'p1'), 'p1').keys()].map((id) => s.objects[id]!.defId)).toEqual(['Test Pricey Recall']);
  });
});
