/**
 * Group E, round edh-e-70 (Auras and Equipment leftovers of edh-e-23 and edh-e-53): the round's parser, lowering, engine and renderer changes, one test each, with their negatives.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to different JSON; near-miss
 * mutations fail or differ. Examples are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites are from memory, not checked against the Comprehensive
 * Rules text.
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';

import { card, fullyAutomated } from '../../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

describe('edh-e-70 parser, lowering and renderer changes (one test each)', () => {
  const aura = (text: string, enchant = 'creature') => parseCard(card('Example Aura', 'Enchantment — Aura', `Enchant ${enchant}\n${text}`), OPTS).faces[0]!;
  const gear = (text: string) => parseCard(card('Example Gear', 'Artifact — Equipment', text), OPTS).faces[0]!;
  const creature = (text: string) => parseCard(card('Example Imp', 'Creature — Imp', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;

  it("render/refs.ts#becomesController (CR 603.2, 109.4, 118.12a; Seizures): in a trigger on enchanted creature becoming tapped, 'that player' after 'that creature's controller' is the same player; other readings stay manual", () => {
    const seize = (rest: string) => aura(`Whenever enchanted creature becomes tapped, ~ deals 3 damage to ${rest}`);
    expect(fullyAutomated(seize("that creature's controller unless that player pays {3}."))).toBe(true);
    expect(fullyAutomated(seize('target player unless that player pays {3}.'))).toBe(false); // "that player" now has two candidates
  });
  it("template sta.edhe70.enchantedLand.colorCreature.stillLandInline + render/mods.ts#auraInline (CR 205.1b, 303.4, 613.1d; Living Terrain): the Aura's identity of the enchanted land with the rider inside the sentence; other shapes stay manual", () => {
    const land = (text: string, enchant = 'land') => aura(text, enchant);
    expect(fullyAutomated(land("Enchanted land is a 5/6 green Treefolk creature that's still a land."))).toBe(true);
    expect(fullyAutomated(land("Enchanted land is a 2/6 white Wall creature that's still a land."))).toBe(true);
    expect(fullyAutomated(land("Enchanted land is a 5/6 green Treefolk creature."))).toBe(false); // no rider: the land would lose its land type, a different reading
    expect(fullyAutomated(land("Enchanted creature is a 5/6 green Treefolk creature that's still a land.", 'creature'))).toBe(false);
    expect(fullyAutomated(land("Enchanted land is a 5/6 green Treefolk creature that's still a land until end of turn."))).toBe(false);
  });
  it("template eff.edhe70.damageEqual.unlessTheySacrificeAnother + render/costs.ts (CR 118.12a, 701.21a, 303.4; Unnatural Hunger): 'unless they sacrifice another <filter> of their choice' under an Aura means a permanent other than the enchanted creature", () => {
    const hunger = (cost: string) => aura(`At the beginning of the upkeep of enchanted creature's controller, ~ deals damage equal to that creature's power to that player unless they sacrifice ${cost} of their choice.`);
    expect(fullyAutomated(hunger('another creature'))).toBe(true);
    expect(fullyAutomated(hunger('another artifact'))).toBe(true);
    expect(fullyAutomated(hunger('a creature'))).toBe(true); // the older reading of eff.edhn127 stays
    expect(fullyAutomated(hunger('two other creatures'))).toBe(false);
  });
  it("parser/lower/ability.ts#auraOtherCreatures + render/mods.ts (CR 303.4, 109.1; Vampirism): an Aura's 'Other creatures you control get -1/-1' spares the enchanted creature; a creature's own 'other' stays the source", () => {
    expect(fullyAutomated(aura('Other creatures you control get -1/-1.'))).toBe(true);
    expect(fullyAutomated(aura('Other creatures you control get +1/+1 and have trample.'))).toBe(true);
    expect(JSON.stringify(aura('Other Goblins you control get -1/-1.').abilities)).not.toContain('"attachedToSource":false'); // only a group of creatures (the type word) is read as the creatures other than the enchanted one
    expect(fullyAutomated(creature('Other creatures you control get -1/-1.'))).toBe(true);
    expect(JSON.stringify(creature('Other creatures you control get -1/-1.').abilities)).toContain('"other":true');
    expect(JSON.stringify(aura('Other creatures you control get -1/-1.').abilities)).toContain('"attachedToSource":false');
  });
  it("template eff.edhe70.becomes.colorOrColorsOfChoice.forGood + render/fold-edhn140.ts (CR 105.3, 611.2a, 613.1e; Dream Coat): 'becomes the color or colors of your choice' with no duration is for good; the older reading with a duration stays", () => {
    expect(fullyAutomated(aura('{0}: Enchanted creature becomes the color or colors of your choice. Activate only once each turn.'))).toBe(true);
    expect(fullyAutomated(aura('{0}: Enchanted creature becomes the color or colors of your choice until end of turn.'))).toBe(false); // the older reading (a duration) names a target, ~ or a bound object, not the enchanted creature
    expect(fullyAutomated(aura('{0}: Enchanted creature becomes the color or colors of its controller\'s choice.'))).toBe(false);
  });
  it("render/fold-edhv10.ts (CR 120.3, 613.1f, 303.4; Earthbind): an Aura that deals damage and 'gains' a quoted ability of its own says the subject again; the older 'and gains indestructible until end of turn' reading stays", () => {
    const bind = (rest: string) => aura(`When ~ enters, if enchanted creature has flying, ~ deals 2 damage to that creature and ~ gains ${rest}`);
    expect(fullyAutomated(bind('"Enchanted creature loses flying."'))).toBe(true);
    expect(fullyAutomated(bind('"Enchanted creature loses reach."'))).toBe(true);
    expect(fullyAutomated(bind('"Enchanted creature loses flying." until end of turn.'))).toBe(false); // the quoted ability of an Aura lasts as long as it is attached
    expect(fullyAutomated(creature('When ~ enters, ~ deals 2 damage to target player and gains indestructible until end of turn.'))).toBe(true);
  });
  it("parser/holes/edhe70.ts + rules/filter.ts, statics/match.ts#attachedWithName + template sta.edhe70.additionalPump.andHas.aslong (CR 301.5, 201.2, 611.3a, 613.4c; Bride's Gown, Groom's Finery): 'an Equipment named X is attached to a creature you control' and the second sentence 'It gets an additional +N/+M and has K as long as C'", () => {
    const pair = (second: string) => gear(`Equipped creature gets +2/+0. ${second}\nEquip {2}`);
    expect(fullyAutomated(pair('It gets an additional +0/+2 and has first strike as long as an Equipment named Example Mate is attached to a creature you control.'))).toBe(true);
    expect(fullyAutomated(pair('It gets an additional +0/+2 as long as an Equipment named Example Mate is attached to a creature you control.'))).toBe(true);
    expect(fullyAutomated(pair('It has first strike as long as an Equipment named Example Mate is attached to a creature you control.'))).toBe(true);
    expect(fullyAutomated(pair('It has first strike. It has deathtouch as long as an Equipment named Example Mate is attached to a creature you control.'))).toBe(false); // an "It" sentence without a condition of its own continues the sentence before and stays unread
    expect(fullyAutomated(pair('It gets an additional +0/+2 and has first strike as long as an Equipment named Example Mate is attached to a creature an opponent controls.'))).toBe(false);
    expect(fullyAutomated(pair('It gets an additional +0/+2 and has first strike until end of turn.'))).toBe(false);
    expect(fullyAutomated(gear('Creatures you control get +1/+1 as long as an Equipment named Example Mate is attached to a creature you control.\nEquip {1}'))).toBe(true);
  });
  it("template eff.edhe70.player.sacrificesObject.thenDraws (CR 701.21a, 121.1, 608.2c; Soul Ransom): '<player> sacrifices <object>, then draws N cards' is two steps of one player; a tail on the draw stays unread", () => {
    const ransom = (rest: string) => aura(`Discard two cards: ${rest} Only your opponents may activate this ability.`);
    expect(fullyAutomated(ransom("This Aura's controller sacrifices it, then draws two cards."))).toBe(true);
    expect(fullyAutomated(ransom("This Aura's controller sacrifices it."))).toBe(true);
    expect(fullyAutomated(ransom("This Aura's controller sacrifices it, then draws two cards at random."))).toBe(false);
    expect(fullyAutomated(ransom("This Aura's controller sacrifices it, then draws two cards unless they pay {2}."))).toBe(false);
  });
  it("template sta.edhe70.equipmentNamedThree.have + render/mods.ts#namedEquipmentList (CR 201.2, 604.1, 613.1f; Shield of Kaldra): 'Equipment named A, ~, and B have <ability>'; another list shape stays manual", () => {
    const shield = (first: string) => gear(`${first}\nEquipped creature has indestructible.\nEquip {4}`);
    expect(fullyAutomated(shield('Equipment named Example Alpha, ~, and Example Gamma have indestructible.'))).toBe(true);
    expect(fullyAutomated(shield('Equipment named Example Alpha, Example Beta, and Example Gamma have indestructible.'))).toBe(false);
    expect(fullyAutomated(shield('Creatures named Example Alpha, ~, and Example Gamma have indestructible.'))).toBe(false);
  });
  it("templates eff.edhe70.player.mayAttachSelf.toChosen and eff.edhe70.player.attachesSelf.toChosen + render/fold-edhe70.ts (CR 303.4, 701.3a, 608.2d; Kudzu, Steam Vines): the named player chooses a land of their choice and the Aura is attached to it; a target, no choice or another chooser stay manual", () => {
    const moves = (rest: string) => aura(`When enchanted land becomes tapped, destroy it. ${rest}`, 'land');
    expect(fullyAutomated(moves("That land's controller may attach ~ to a land of their choice."))).toBe(true);
    expect(fullyAutomated(aura("When enchanted land becomes tapped, destroy it and ~ deals 1 damage to that land's controller. That player attaches ~ to a land of their choice.", 'land'))).toBe(true);
    expect(fullyAutomated(moves("That land's controller may attach ~ to target land."))).toBe(false);
    expect(fullyAutomated(moves("That land's controller may attach ~ to a land."))).toBe(false);
    expect(fullyAutomated(moves("You may attach ~ to a land of their choice."))).toBe(false);
  });
});
