/**
 * Commander group B/D, part 2, round edh-j-2 (EDHREC top 30,000, list lanes-2026-11-10b/edh-g-2.txt, first round): the round's parser, lowering and renderer changes
 * (the round has no template file). CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { card, fullyAutomated } from '../../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A card whose only text is `text`, parsed by the game's default compiler. */
const whole = (name: string, type: string, text: string, extra: Partial<OracleCard> = {}) => parseCard(card(name, type, text, extra), OPTS).faces[0]!;

describe('edh-j-2 readings that are not templates (parser, lowering and renderer)', () => {
  it('holes/misc.ts#abilitiesFor: a token with two quoted abilities whose list comma is inside the quotes and an equip ability reads and renders as printed', () => {
    const text = 'When ~ dies, create a white Equipment artifact token with "Equipped creature gets +2/+0," "Equipped creature has flying," and equip {2}.';
    const f = whole('Example Wyrm', 'Creature — Dragon', text, { power: '2', toughness: '2' });
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    expect(f.gate.every((g) => g.ok)).toBe(true);
  });
  it('render/steps-zones.ts#tokenAbilityWords: the same two quotes with no equip ability, in the other printed order, or with a third quote are not the same card', () => {
    for (const t of [
      'When ~ dies, create a white Equipment artifact token with "Equipped creature gets +2/+0," "Equipped creature has flying," and equip.',
      'When ~ dies, create a white Equipment artifact token with equip {2}, "Equipped creature gets +2/+0," and "Equipped creature has flying."',
      'When ~ dies, create a white Equipment artifact token with "Equipped creature gets +2/+0," "Equipped creature has flying," "Equipped creature has vigilance," and equip {2}.',
    ]) {
      const f = whole('Example Wyrm', 'Creature — Dragon', t, { power: '2', toughness: '2' });
      expect(fullyAutomated(f) && f.gate.every((g) => g.ok) && JSON.stringify(f.abilities).includes('"keyword":"equip"') && (JSON.stringify(f.abilities).match(/Equipped creature/g) ?? []).length === 3 && !t.includes('with equip'), t).toBe(false);
    }
  });
  it('parser/front/selfref.ts: a token named with the short name of the card ("create Examplo, Ice Fang, a legendary ... token") keeps that name; a plain use of the short name is still the card', () => {
    const f = whole('Examplo, Frost Wyrm', 'Legendary Creature — Dragon', 'When Examplo dies, create Examplo, Ice Fang, a legendary white Equipment artifact token with "Equipped creature gets +2/+0," "Equipped creature has flying," and equip {2}.\nWhenever Examplo attacks, you gain 1 life.', { power: '3', toughness: '3' });
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    const json = JSON.stringify(f.abilities);
    expect(json).toContain('"name":"Examplo, Ice Fang"');
    expect(json).toContain('"self":true');
  });
  it('render/steps-zones.ts#tokenAbilityWords: a token\'s cumulative upkeep is said quoted, "It has flying and \\"Cumulative upkeep {G}.\\"" (a keyword that is a line of its own)', () => {
    const f = whole('Example Spell', 'Sorcery', 'Create a 1/1 green Insect creature token. It has flying and "Cumulative upkeep {G}."');
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    const g = whole('Example Spell', 'Sorcery', 'Create a 1/1 green Insect creature token with flying and cumulative upkeep {G}.');
    expect(fullyAutomated(g) && g.gate.every((x) => x.ok)).toBe(false);
  });
  it('parser/lower/anaphora.ts#resolveEventDelay and holes/object.ts#thatToken: "When it leaves the battlefield, it ..." after a token is made is the token; "it" of a target is never the token', () => {
    const ok = whole('Example Font', 'Enchantment', '{1}: Create a 1/1 white Soldier creature token. When it leaves the battlefield, it deals 1 damage to you and each creature you control.');
    expect(fullyAutomated(ok), JSON.stringify(ok.diagnostics)).toBe(true);
    const withTarget = whole('Example Font', 'Enchantment', '{1}: ~ deals 1 damage to target creature. Create a 1/1 white Soldier creature token. When it leaves the battlefield, it deals 1 damage to you and each creature you control.');
    expect(fullyAutomated(withTarget), JSON.stringify(withTarget.diagnostics)).toBe(true);
    for (const t of [
      "Exile target creature. Create a 1/1 white Soldier creature token. When it leaves the battlefield, return it to the battlefield under its owner's control.",
      'Tap target creature. Create a 1/1 white Soldier creature token. When that token leaves the battlefield, untap it.',
      "Exile target creature. Create a 1/1 white Soldier creature token. Return it to the battlefield under its owner's control when it dies.",
      'Return target creature card from your graveyard to the battlefield. When it leaves the battlefield, you lose 2 life.',
      'Exile target creature you control, then return it to the battlefield under its owner\'s control. When it leaves the battlefield, draw a card.',
    ]) expect(fullyAutomated(whole('Example Rite', 'Sorcery', t)), t).toBe(false);
  });
});
