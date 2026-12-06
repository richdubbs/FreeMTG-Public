/**
 * The graveyard viewer's "Not now" reasons (`graveyardWaits`) are only for cards that have a way to be cast or used from the graveyard (CR 601.3,
 * 702.34a): a plain card (a delve sorcery, an Aura, a creature) has none and gets no reason, so it never looks like it will be usable later.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, OracleCard } from '../../src/index';
import { compileCard, graveyardWaits, viewFor } from '../../src/index';
import { find, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Think Twice', 'Instant', 'Draw a card.\nFlashback {2}{U} (You may cast this card from your graveyard for its flashback cost. Then exile it.)', '{1}{U}'),
  card('Treasure Cruise', 'Sorcery', 'Delve (Each card you exile from your graveyard while casting this spell pays for {1}.)\nDraw three cards.', '{7}{U}'),
  card('Animate Dead', 'Enchantment — Aura', 'Enchant creature card in a graveyard\nWhen this Aura enters, if it\'s on the battlefield, it loses "enchant creature card in a graveyard" and gains "enchant creature put onto the battlefield with this Aura." Return enchanted creature card to the battlefield under your control and attach this Aura to it. When this Aura leaves the battlefield, that creature\'s controller sacrifices it.\nEnchanted creature gets -1/-0.', '{1}{B}'),
  card("Stitcher's Supplier", 'Creature — Zombie', 'When this creature enters or dies, mill three cards. (Put the top three cards of your library into your graveyard.)', '{B}', ['1', '1']),
];

describe('graveyard viewer: no "Not now" note under a card that has no way to be used from the graveyard', () => {
  it('CR 601.3: Treasure Cruise, Animate Dead and a creature get no reason; Think Twice is offered', () => {
    const s = scenario(['Island', 'Swamp'], { p1: { battlefield: ['Island', 'Island', 'Island', 'Swamp'], graveyard: ['Think Twice', 'Treasure Cruise', 'Animate Dead', "Stitcher's Supplier"] }, defs: DEFS });
    const waits = graveyardWaits(viewFor(s, 'p1'), 'p1');
    const why = (n: string) => waits.get(find(s, n, 'graveyard', 'p1'));
    expect(why('Treasure Cruise')).toBeUndefined();
    expect(why('Animate Dead')).toBeUndefined();
    expect(why("Stitcher's Supplier")).toBeUndefined();
    expect(why('Think Twice')).toBeUndefined();
  });
});
