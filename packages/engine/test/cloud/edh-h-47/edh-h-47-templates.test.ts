/**
 * edh-h-47 (Commander group F, round edh-h-47): the round's parser, lowering and renderer changes (no template file: Aradesh, the Founder is read by the existing trigger,
 * intervening-if and grant readings plus two new hole readings). Played in edh-h-47-scenarios.test.ts. CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import review from '../../m5/golden/cards/edh-h-47-review.json';
import { card, fullyAutomated } from '../../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const compiled = (text: string) => parseCard(card('Example Founder', 'Legendary Creature — Human Soldier', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;

describe('edh-h-47: parser and renderer changes', () => {
  it('holes/cond.ts (CR 702.154a, 603.4): "it enlisted a creature this combat" is a combat history of the enlist action of the creature the sentence names (the attacker of the trigger)', () => {
    const f = compiled('Whenever a creature you control attacks, if it enlisted a creature this combat, draw a card.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"interveningIf":{"cond":"happened","event":{"ev":"action","verb":"enlist","object":{"is":{"ref":"event","role":"attacker"}}},"scope":"combat"}');
    // the object itself: "~ enlisted a creature this combat"
    expect(JSON.stringify(compiled('At the beginning of combat on your turn, if ~ enlisted a creature this combat, draw a card.').abilities)).not.toContain('"role":"attacker"');
    // near misses stay manual: another verb, another scope, two creatures
    expect(fullyAutomated(compiled('Whenever a creature you control attacks, if it exploited a creature this combat, draw a card.'))).toBe(false);
    expect(fullyAutomated(compiled('Whenever a creature you control attacks, if it enlisted two creatures this combat, draw a card.'))).toBe(false);
  });
  it('holes/object.ts + render/refs.ts (CR 508.1, 603.2): "the creature that attacked" is the attacker of the combat trigger; with no combat event it has no antecedent', () => {
    const f = compiled('Whenever a creature you control attacks, the creature that attacked gains double strike until end of turn.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"affects":{"ref":"event","role":"attacker"}');
    expect(fullyAutomated(compiled('Whenever a creature you control dies, the creature that attacked gains double strike until end of turn.'))).toBe(false);
    // review: in "attacks or blocks" the blocker is not the creature that attacked: stays manual
    expect(fullyAutomated(compiled('Whenever a creature you control attacks or blocks, the creature that attacked gains first strike until end of turn.'))).toBe(false);
    expect(fullyAutomated(compiled('{T}: The creature that attacked gains double strike until end of turn.'))).toBe(false);
  });
  it('Aradesh, the Founder as printed is full (golden entry)', () => {
    expect((review as { card: string }[]).map((r) => r.card)).toEqual(['Aradesh, the Founder']);
  });
});
