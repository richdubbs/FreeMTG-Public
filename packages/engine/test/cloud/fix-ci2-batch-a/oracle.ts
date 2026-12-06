/**
 * Oracle fields of the real cards these tests use that the shared fixture does not hold, copied from the local Scryfall index
 * (`.cache/scryfall/cards.jsonl`) and compiled by the default pipeline, so the tests run offline.
 */
import { compileCard, type CardDef, type OracleCard } from '../../../src/index';
import { compiledDef } from '../../fixtures';

const ORACLE: Record<string, Partial<OracleCard>> = Object.fromEntries(([
  {"name":"Viscera Seer","layout":"normal","mana_cost":"{B}","type_line":"Creature — Vampire Wizard","oracle_text":"Sacrifice a creature: Scry 1. (Look at the top card of your library. You may put that card on the bottom.)","power":"1","toughness":"1","colors":["B"],"keywords":["Scry"]},
  {"name":"Kitchen Finks","layout":"normal","mana_cost":"{1}{G/W}{G/W}","type_line":"Creature — Ouphe","oracle_text":"When this creature enters, you gain 2 life.\nPersist (When this creature dies, if it had no -1/-1 counters on it, return it to the battlefield under its owner's control with a -1/-1 counter on it.)","power":"3","toughness":"2","colors":["G","W"],"keywords":["Persist"]},
  {"name":"Solemnity","layout":"normal","mana_cost":"{2}{W}","type_line":"Enchantment","oracle_text":"Players can't get counters.\nCounters can't be put on artifacts, creatures, enchantments, or lands.","colors":["W"],"keywords":[]},
  {"name":"Doubling Cube","layout":"normal","mana_cost":"{2}","type_line":"Artifact","oracle_text":"{3}, {T}: Double the amount of each type of unspent mana you have.","colors":[],"keywords":["Double"]},
  {"name":"Mana Reflection","layout":"normal","mana_cost":"{4}{G}{G}","type_line":"Enchantment","oracle_text":"If you tap a permanent for mana, it produces twice as much of that mana instead.","colors":["G"],"keywords":[]},
  {"name":"Nyxbloom Ancient","layout":"normal","mana_cost":"{4}{G}{G}{G}","type_line":"Enchantment Creature — Elemental","oracle_text":"Trample\nIf you tap a permanent for mana, it produces three times as much of that mana instead.","power":"5","toughness":"5","colors":["G"],"keywords":["Trample"]},
  {"name":"Clever Impersonator","layout":"normal","mana_cost":"{2}{U}{U}","type_line":"Creature — Shapeshifter","oracle_text":"You may have this creature enter as a copy of any nonland permanent on the battlefield.","power":"0","toughness":"0","colors":["U"],"keywords":[]},
  {"name":"Control Magic","layout":"normal","mana_cost":"{2}{U}{U}","type_line":"Enchantment — Aura","oracle_text":"Enchant creature\nYou control enchanted creature.","colors":["U"],"keywords":["Enchant"]},
  {"name":"Ixidron","layout":"normal","mana_cost":"{3}{U}{U}","type_line":"Creature — Illusion","oracle_text":"As this creature enters, turn all other nontoken creatures face down. (They're 2/2 creatures.)\nIxidron's power and toughness are each equal to the number of face-down creatures on the battlefield.","power":"*","toughness":"*","colors":["U"],"keywords":[]},
  {"name":"Sedgemoor Witch","layout":"normal","mana_cost":"{2}{B}","type_line":"Creature — Human Warlock","oracle_text":"Menace\nWard—Pay 3 life. (Whenever this creature becomes the target of a spell or ability an opponent controls, counter it unless that player pays 3 life.)\nMagecraft — Whenever you cast or copy an instant or sorcery spell, create a 1/1 black and green Pest creature token with \"When this token dies, you gain 1 life.\"","power":"3","toughness":"2","colors":["B"],"keywords":["Magecraft","Menace","Ward"]},
  {"name":"Satyr Wayfinder","layout":"normal","mana_cost":"{1}{G}","type_line":"Creature — Satyr","oracle_text":"When this creature enters, reveal the top four cards of your library. You may put a land card from among them into your hand. Put the rest into your graveyard.","power":"1","toughness":"1","colors":["G"],"keywords":[]},
  {"name":"The Ozolith","layout":"normal","mana_cost":"{1}","type_line":"Legendary Artifact","oracle_text":"Whenever a creature you control leaves the battlefield, if it had counters on it, put those counters on The Ozolith.\nAt the beginning of combat on your turn, if The Ozolith has counters on it, you may move all counters from The Ozolith onto target creature.","colors":[],"keywords":[]},
  {"name":"Walking Ballista","layout":"normal","mana_cost":"{X}{X}","type_line":"Artifact Creature — Construct","oracle_text":"This creature enters with X +1/+1 counters on it.\n{4}: Put a +1/+1 counter on this creature.\nRemove a +1/+1 counter from this creature: It deals 1 damage to any target.","power":"0","toughness":"0","colors":[],"keywords":[]},
  {"name":"Urza's Saga","layout":"saga","mana_cost":"","type_line":"Enchantment Land — Urza's Saga","oracle_text":"(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nI — This Saga gains \"{T}: Add {C}.\"\nII — This Saga gains \"{2}, {T}: Create a 0/0 colorless Construct artifact creature token with 'This token gets +1/+1 for each artifact you control.'\"\nIII — Search your library for an artifact card with mana cost {0} or {1}, put it onto the battlefield, then shuffle.","colors":[],"keywords":[]},
] as Partial<OracleCard>[]).map((c) => [c.name!, c]));

const CACHE = new Map<string, CardDef>();
/** The compiled definition of a card: from the list above, else from the shared fixture. */
export function def(name: string): CardDef {
  let d = CACHE.get(name);
  if (!d) CACHE.set(name, (d = ORACLE[name] ? compileCard(ORACLE[name] as OracleCard) : compiledDef(name)));
  return d;
}
export const defs = (...names: string[]): CardDef[] => names.map(def);
