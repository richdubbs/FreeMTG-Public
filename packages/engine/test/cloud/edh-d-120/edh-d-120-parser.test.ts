/**
 * edh-d-120 (Commander group D, own round 2026-11-10): the round's templates and renderer changes, with their negative cases (synthetic wordings, design 6.10).
 * CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { card, fullyAutomated } from '../../m5/templates/support';
import review from '../../m5/golden/cards/edh-d-120-review.json';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-d-120: "Simultaneously untap all tapped creatures and tap all untapped creatures." (CR 701.26a-b)', () => {
  it('untaps the tapped ones, then taps those that were untapped and not just untapped', () => {
    const f = face('Sorcery', 'Simultaneously untap all tapped creatures and tap all untapped creatures.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('{"op":"untap","what":{"ref":"each","filter":{"types":["Creature"],"tapped":true}},"as":"swapped"},{"op":"tap","what":{"ref":"each","filter":{"types":["Creature"],"tapped":false,"not":{"is":{"ref":"bound","name":"swapped"}}}}}');
  });
  it('two different kinds, or one half alone, are not read by it (the negative cases)', () => {
    expect(fullyAutomated(face('Sorcery', 'Simultaneously untap all tapped creatures and tap all untapped artifacts.'))).toBe(false);
    expect(fullyAutomated(face('Sorcery', 'Simultaneously untap all tapped creatures.'))).toBe(false);
  });
});

describe('edh-d-120: "other than the creature tapped this way" after the cost "Tap enchanted creature" (CR 602.2b, 303.4)', () => {
  it('is the enchanted creature', () => {
    const f = face('Enchantment — Aura', 'Enchant creature you control\nTap enchanted creature: Target creature other than the creature tapped this way gets +2/+1 until end of turn. Activate only if enchanted creature is untapped.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"filter":{"types":["Creature"],"attachedToSource":false}');
  });
  it('with another cost the phrase names nothing (the negative case)', () => {
    expect(fullyAutomated(face('Enchantment — Aura', 'Enchant creature you control\n{1}: Target creature other than the creature tapped this way gets +2/+1 until end of turn.'))).toBe(false);
  });
});

describe('edh-d-120: a pump with your choice of four keywords (CR 608.2d, 613.4c)', () => {
  it('one choice as it resolves, then that change and that keyword', () => {
    const f = face('Artifact Creature — Shapeshifter', '{0}: ~ gets -1/-1 and gains your choice of banding, flying, first strike, or trample until end of turn.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"options":["banding","flying","first strike","trample"]');
    expect(s.split('"cond":"chosen"').length - 1).toBe(4);
  });
  it('"and" for "or" in the list is not read (the negative case)', () => {
    expect(fullyAutomated(face('Artifact Creature — Shapeshifter', '{0}: ~ gets -1/-1 and gains your choice of banding, flying, first strike, and trample until end of turn.'))).toBe(false);
  });
});

describe('edh-d-120: "returns a creature they control to its owner\'s hand, then repeats this process for an artifact, an enchantment, and a land" (CR 608.2c-d)', () => {
  it('is four choices and returns by that player, in that order', () => {
    const f = face('Sorcery', "Target player returns a creature they control to its owner's hand, then repeats this process for an artifact, an enchantment, and a land.");
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    for (const [i, t] of ['Creature', 'Artifact', 'Enchantment', 'Land'].entries()) expect(s).toContain(`"filter":{"types":["${t}"],"controller":{"ref":"target","id":"t0"}}},"min":1,"max":1,"as":"bounce${i + 1}"`);
  });
  it('another list of kinds is not read by it (the negative case)', () => {
    expect(fullyAutomated(face('Sorcery', "Target player returns a creature they control to its owner's hand, then repeats this process for an artifact and a land."))).toBe(false);
  });
});

describe('edh-d-120 golden entries', () => {
  it('every card is pinned full', () => { for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full'); });
});
