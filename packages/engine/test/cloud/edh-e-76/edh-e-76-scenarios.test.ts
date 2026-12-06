/**
 * Round edh-e-76 (group E, less common paper cards outside the ranked Commander pool): CR 903.4, 903.5c, 113.6n: Rulebreaker commander statics (deckConstruction, commanderPool and
 * commanderExtraColor) do nothing in a game, and the card's other abilities play as usual. Synthetic cards (invented names, design 6.10).
 */
import { describe, expect, it } from 'vitest';
import { find, scenario } from '../../m3/scenario';
import { card, full, pt } from '../cmd3/helpers';

const RULE = card('Test Rulebreaker', 'Legendary Creature — Angel', 'Flying\nA deck with this commander can have Angel cards of any color identity and any basic land cards.', ['2', '2']);
const POOL = card('Test Rulebreaker Two', 'Legendary Creature — Soldier', 'A deck with this commander can have any land cards.\nVigilance', ['3', '3']);
const COLOR = card('Test Rulebreaker Three', 'Legendary Creature — Otter', "If ~ is your commander, the color identity of instant and sorcery cards in your deck can include one color of your choice not in your commander's color identity, and your deck can have any basic land cards.", ['1', '1']);

describe('CR 903.4, 903.5c, 113.6n: Rulebreaker deck-construction statics are no-ops in a game', () => {
  for (const d of [RULE, POOL, COLOR]) {
    it(`${d.name} is fully automated and plays as its other abilities say`, () => {
      expect(full(d), JSON.stringify(d.automation)).toBe(true);
      const s = scenario(['Plains'], { defs: [d], p1: { battlefield: [d.name] } });
      expect(pt(s, find(s, d.name, 'battlefield'))).toBe(`${d.faces[0]!.power}/${d.faces[0]!.toughness}`);
    });
  }
  it('negative: a different deck rule (a copy limit) is another template and not this one', () => {
    const other = card('Test Limit Card', 'Creature — Bear', 'A deck can have any number of cards named ~.', ['1', '1']);
    expect(JSON.stringify(other.faces[0]!.abilities)).not.toContain('commanderPool');
  });
});
