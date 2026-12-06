import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';

function card(partial: Partial<OracleCard> & { name: string; oracle_text: string; type_line: string }): OracleCard {
  return {
    id: `test-${partial.name}`,
    oracle_id: `oid-${partial.name}`,
    layout: 'normal',
    mana_cost: '{2}{U}',
    cmc: 3,
    colors: ['U'],
    color_identity: ['U'],
    ...partial,
  } as OracleCard;
}

describe('nau-dune-1: Nauctis & Secret Lair x Dune preview cards', () => {
  it("compiles Muad'Dib, Prophet Foretold to full", () => {
    const def = compileCard(card({
      name: "Muad'Dib, Prophet Foretold",
      mana_cost: '{1}{G}{U}',
      type_line: 'Legendary Creature — Human Mystic',
      power: '3',
      toughness: '3',
      oracle_text: 'You may look at the top card of your library any time.\nLandfall — Whenever a land you control enters, you may mill a card.\nDelirium — As long as there are four or more card types among cards in your graveyard, you may play the top card of your library.',
    }));
    expect(def.automation.level).toBe('full');
  });

  it('compiles Reverend Mother Jessica to full', () => {
    const def = compileCard(card({
      name: 'Reverend Mother Jessica',
      mana_cost: '{1}{U}{R}',
      type_line: 'Legendary Creature — Human Noble Advisor',
      power: '2',
      toughness: '2',
      oracle_text: 'Prowess, prowess (Whenever you cast a noncreature spell, this creature gets +1/+1 until end of turn twice.)\nWhenever Reverend Mother Jessica attacks, for each opponent, tap up to one target creature that player controls with lesser power and goad it. (Until your next turn, that creature attacks each combat if able and attacks a player other than you if able.)',
    }));
    expect(def.automation.level).toBe('full');
  });

  it('compiles Shai-Hulud to full with distinctControllers resultCount', () => {
    const def = compileCard(card({
      name: 'Shai-Hulud',
      mana_cost: '{6}{G}{G}{G}',
      type_line: 'Creature — Wurm',
      power: '12',
      toughness: '12',
      oracle_text: 'Trample, indestructible\nWhen this creature enters, destroy all artifacts and enchantments. For each player who controlled a permanent destroyed this way, search your library for a basic land card or a Desert card. Put those cards onto the battlefield tapped, then shuffle.',
    }));
    expect(def.automation.level).toBe('full');
    const json = JSON.stringify(def.faces[0]!.abilities);
    expect(json).toContain('"distinctControllers":true');
  });

  it('compiles Mohiam, Imperial Truthsayer to full with plotted designation', () => {
    const def = compileCard(card({
      name: 'Mohiam, Imperial Truthsayer',
      mana_cost: '{1}{U}{B}',
      type_line: 'Legendary Creature — Human Advisor',
      power: '1',
      toughness: '3',
      oracle_text: "{T}: Look at the top card of target player's library. You may put it into their graveyard.\nAt the beginning of your end step, you may pay {2}. When you do, exile the top card of two target players' libraries. For each nonland card exiled this way, its owner loses life equal to its mana value and it becomes plotted. (Its owner may cast it as a sorcery on a later turn without paying its mana cost.)",
    }));
    expect(def.automation.level).toBe('full');
    const json = JSON.stringify(def.faces[0]!.abilities);
    expect(json).toContain('"designation":"plotted"');
  });

  it('compiles "The Ignoble Serpent" to full with command-zone trigger and sea monster batching', () => {
    const def = compileCard(card({
      name: '"The Ignoble Serpent"',
      mana_cost: '{5}{U}{B}',
      type_line: 'Legendary Creature — Serpent',
      power: '7',
      toughness: '9',
      oracle_text: 'At the beginning of your first upkeep, if "The Ignoble Serpent" is in your command zone, mill four cards.\nAt the beginning of your end step, return target sea monster creature card from your graveyard to the battlefield. (Krakens, Leviathans, Octopuses, Serpents, and Whales are sea monsters.)',
    }));
    expect(def.automation.level).toBe('full');
    const json = JSON.stringify(def.faces[0]!.abilities);
    expect(json).toContain('"Kraken","Leviathan","Octopus","Serpent","Whale"');
  });

  it('compiles "Zekes, Acid Rock Fan" to full with sea monster emerge grant and emerge enters trigger', () => {
    const def = compileCard(card({
      name: '"Zekes, Acid Rock Fan"',
      mana_cost: '{2}{G}{U}',
      type_line: 'Legendary Creature — Human',
      power: '?',
      toughness: '?',
      oracle_text: 'Each sea monster spell you cast has emerge. The emerge cost is equal to its mana cost. (You may cast those spells by sacrificing a creature and paying the emerge cost reduced by the sacrificed creature\'s mana value. Krakens, Leviathans, Octopuses, Serpents, and Whales are sea monsters.)\nWhenever a creature you control enters, if it was cast for its emerge cost, draw two cards, then discard a card.',
    }));
    expect(def.automation.level).toBe('full');
    const json = JSON.stringify(def.faces[0]!.abilities);
    expect(json).toContain('"via":"emerge"');
  });
});
