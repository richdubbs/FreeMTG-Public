/**
 * Round edh-j-15 (code edhj15): no template file; the round's readings and renderer changes, one test each, with near misses (synthetic wordings, design 6.10; CR cites from memory of the
 * 2026-09-25 text, unverified). The readings are played in edh-j-15-scenarios.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import review from '../../m5/golden/cards/edh-j-15-review.json';
import { card, fullyAutomated } from '../../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const parse = (type: string, text: string) => parseCard(card('Example Thing', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const json = (type: string, text: string): string => JSON.stringify(parse(type, text).abilities);

describe('edh-j-15 readings', () => {
  it('rules/targets.ts, triggers/stack.ts (CR 702.165a): "a backup ability" is a triggered ability with the backupAbility mark; "a triggered ability" and "an activated ability" do not carry it', () => {
    const f = parse('Creature — Soldier', 'Whenever a creature you control becomes the target of a backup ability, copy that ability.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"by":{"stackKind":"triggeredAbility","backupAbility":true}');
    expect(json('Creature — Soldier', 'Whenever a creature you control becomes the target of a triggered ability, copy that ability.')).not.toContain('backupAbility');
    expect(json('Creature — Soldier', 'Whenever a creature you control becomes the target of an activated ability, copy that ability.')).not.toContain('backupAbility');
    expect(json('Creature — Soldier', 'Whenever a creature you control becomes the target of a backup spell, copy that ability.')).not.toContain('"backupAbility":true');
  });
  it('render/steps-zones.ts (CR 608.2c, 701.8a): "..., then destroy that creature and it can\'t be regenerated" after another instruction renders and is read as one destroy with no regeneration', () => {
    const f = parse('Sorcery', "Draw a card, then destroy target creature and it can't be regenerated.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"regeneration":"cant"');
    expect(fullyAutomated(parse('Sorcery', "Draw a card, then destroy target creature and it can be regenerated."))).toBe(false);
  });
  it('the golden file lists the card of the round, with the template ids or readings it relies on', () => {
    expect((review as { card: string; expect: string; verified: string }[]).map((e) => e.card)).toEqual(['Mirror-Shield Hoplite']);
    for (const e of review as { expect: string; verified: string }[]) { expect(e.expect).toBe('full'); expect(e.verified.length).toBeGreaterThan(100); }
  });
});
