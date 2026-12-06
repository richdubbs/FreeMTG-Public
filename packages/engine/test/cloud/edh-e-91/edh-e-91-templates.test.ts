/**
 * Group E, round edh-e-91 (players-life, third pass over the leftover of edh-e-54): the round's parser, lowering and renderer changes, one test each, with the near misses that
 * must stay manual (fail closed). Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); counter-examples do not parse or
 * parse to different JSON. Examples are synthetic wordings (design 6.10). CR cites are from memory, not checked against the Comprehensive Rules text.
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';

import { card, fullyAutomated } from '../../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

describe('edh-e-91 parser, lowering and renderer changes (one test each)', () => {
  const spell = (text: string, type = 'Instant') => parseCard(card('Example Plan', type, text), OPTS).faces[0]!;
  const creature = (text: string) => parseCard(card('Example Imp', 'Creature — Imp', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
  it('parser/cleave.ts#selfTilde (CR 702.148a-b; Parasitic Grasp): a cleave spell whose bracketed line names the card is read in both ways; the brackets must still surround whole words', () => {
    const grasp = (line: string) => spell(`Cleave {1}{B}{B}\n${line}`);
    expect(fullyAutomated(grasp('Example Plan deals 3 damage to target [Human] creature. You gain 3 life.'))).toBe(true);
    expect(fullyAutomated(grasp('Example Plan deals 3 damage to target [Human] creature.'))).toBe(true);
    expect(fullyAutomated(grasp('Example Plan deals 3 damage to target [Human] creature. You gain 3 life'))).toBe(false); // the last sentence has no full stop: the printed line is not the readings'
    expect(fullyAutomated(spell('Example Plan deals 3 damage to target [Human] creature. You gain 3 life.'))).toBe(false); // no cleave line: brackets mean nothing
    expect(fullyAutomated(grasp('Example Plan deals 3 damage to target [Human] creature. You gain [3] life.'))).toBe(false); // a bracket the cleaved reading cannot parse
  });
  it('parser/holes/qty.ts + render/qty.ts (CR 614.12a, 607.2d; Minion of the Wastes): "the life paid as it entered" is the amount "As ~ enters, pay any amount of life." paid; other quantities ("the life gained as it entered") stay manual', () => {
    const minion = (cda: string, pay = 'As Example Imp enters, pay any amount of life.\n') => creature(`${pay}Example Imp's power and toughness are each equal to ${cda}.`);
    expect(fullyAutomated(minion('the life paid as it entered'))).toBe(true);
    expect(fullyAutomated(minion('the life paid as Example Imp entered'))).toBe(true);
    expect(fullyAutomated(minion('the life gained as it entered'))).toBe(false);
    expect(fullyAutomated(minion('the life paid as it entered', 'As Example Imp enters, pay any amount of life. The amount you pay can\'t be more than the number of lands you control.\n'))).toBe(true); // Nameless Race (2cb7de5a50): the payment with its maximum is read now and makes the amount (CR 614.12a, 119.4)
    expect(fullyAutomated(minion('the life paid as it entered', ''))).toBe(false); // no payment at all
  });
  it('eff.edhe91.forEach.destroyThat.unlessAnyPlayerPaysLife (CR 118.12, 101.4; Cleansing): "For each <kind>, destroy that <kind> unless any player pays N life"; each opponent, each player, mana and "destroy each" stay manual', () => {
    const clean = (text: string) => spell(text, 'Sorcery');
    expect(fullyAutomated(clean('For each land, destroy that land unless any player pays 1 life.'))).toBe(true);
    expect(fullyAutomated(clean('For each artifact, destroy that artifact unless any player pays 2 life.'))).toBe(true);
    expect(fullyAutomated(clean('For each land, destroy that land unless each player pays 1 life.'))).toBe(false);
    expect(fullyAutomated(clean('For each land, destroy that land unless any opponent pays 1 life.'))).toBe(false);
    expect(fullyAutomated(clean('For each land, exile that land unless any player pays 1 life.'))).toBe(false);
  });
  it('eff.edhe91.ifCantSacrifice + render/fold-edhe91.ts (CR 701.21a, 608.2c; Xathrid Demon): "If you can\'t sacrifice a creature, tap ~ and you lose N life" after the sacrifice of another creature that names it; with a different sacrifice or a missing step it stays manual', () => {
    const demon = (rest: string) => creature(`At the beginning of your upkeep, sacrifice a creature other than ~, then each opponent loses life equal to the sacrificed creature's power. ${rest}`);
    expect(fullyAutomated(demon("If you can't sacrifice a creature, tap ~ and you lose 7 life."))).toBe(true);
    expect(fullyAutomated(demon("If you can't sacrifice a creature, tap ~ and you lose 3 life."))).toBe(true);
    expect(fullyAutomated(demon("If you can't sacrifice a creature, you lose 7 life."))).toBe(false);
    expect(fullyAutomated(demon("If you can't, tap ~ and you lose 7 life."))).toBe(false);
    expect(fullyAutomated(creature("At the beginning of your upkeep, draw a card. If you can't sacrifice a creature, tap ~ and you lose 7 life."))).toBe(false);
  });
  it("eff.edhe91.eachPlayer.chooses.destroyAllOtherPermanents + render/fold-edhe91.ts (CR 101.4, 608.2d, 701.8a; Urza's Sylex): \"Each player chooses N <kind> they control. Destroy all other permanents.\"; exile, \"you control\" and each opponent stay manual", () => {
    const sylex = (text: string) => spell(text, 'Sorcery');
    expect(fullyAutomated(sylex('Each player chooses six lands they control. Destroy all other permanents.'))).toBe(true);
    expect(fullyAutomated(sylex('Each player chooses two creatures they control. Destroy all other permanents.'))).toBe(true);
    expect(fullyAutomated(sylex('Each player chooses two creatures they control. Destroy all other creatures.'))).toBe(true); // the older reading (edh-d-98), still said its own way
    expect(fullyAutomated(sylex('Each player chooses six lands you control. Destroy all other permanents.'))).toBe(false);
    expect(fullyAutomated(sylex('Each opponent chooses six lands they control. Destroy all other permanents.'))).toBe(false);
    expect(fullyAutomated(sylex('Each player chooses six lands they control. Exile all other permanents.'))).toBe(false);
  });
  it("eff.edhe91.startingWithYou.eachChoosesUpTo.they + eff.edhe91.allOtherNotChosen.phaseOut (CR 101.4, 608.2d, 702.26a; Disciple of Caelus Nin): \"Starting with you, each player chooses up to N <kind> they control. All permanents other than ~ that weren't chosen this way phase out.\"; a missing \"starting with you\", other verbs and other objects stay manual", () => {
    const disciple = (text: string) => creature(`When ~ enters, ${text}`);
    expect(fullyAutomated(disciple("starting with you, each player chooses up to five permanents they control. All permanents other than ~ that weren't chosen this way phase out."))).toBe(true);
    expect(fullyAutomated(disciple("starting with you, each player chooses up to two creatures they control. All permanents other than ~ that weren't chosen this way phase out."))).toBe(true);
    expect(fullyAutomated(disciple("each player chooses up to five permanents they control. All permanents other than ~ that weren't chosen this way phase out."))).toBe(false);
    expect(fullyAutomated(disciple("starting with you, each player chooses up to five permanents you control. All permanents other than ~ that weren't chosen this way phase out."))).toBe(false);
    expect(fullyAutomated(disciple("starting with you, each player chooses up to five permanents they control. All permanents that weren't chosen this way phase out."))).toBe(false);
    expect(fullyAutomated(disciple("starting with you, each player chooses up to five permanents they control. All permanents other than ~ that weren't chosen this way are destroyed."))).toBe(false);
  });
});
