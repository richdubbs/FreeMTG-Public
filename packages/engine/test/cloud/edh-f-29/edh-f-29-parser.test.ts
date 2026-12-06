/**
 * Commander group F, part 4, round edh-f-29 (2026-11-10): the round has no template of its own; it adds one Cond reading (parser/holes/edhf29.ts, weak) and the meaning of
 * "defending player" at announcement for an object that is not attacking in a multiplayer combat (actions/announce-cond.ts#someDefendingPlayerControls). CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import review from '../../m5/golden/cards/edh-f-29-review.json';
import { card, fullyAutomated } from '../../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-f-29: "defending player controls a <description>" as a condition (CR 506.2, 602.5b)', () => {
  it('in an activation restriction it is the existence of such a permanent under the defending player\'s control, beside the timing', () => {
    const f = face('Artifact', '{2}, {T}: Target creature gains haste until end of turn. Activate only during combat and only if defending player controls an Island.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('{"cond":"exists","of":{"ref":"each","filter":{"subtypes":["Island"],"controller":{"ref":"defending"}}}}');
  });
  it('the older templates keep their own sentences (weak, design 6.3 rule 2)', () => {
    const f = face('Creature — Serpent', "~ can't attack unless defending player controls an Island.");
    expect(fullyAutomated(f)).toBe(true);
    expect(f.templatesUsed).toContain('rst.t16.cantattack.unless.defending.controls');
  });
  it('a counted or plural description, or one with its own controller, is not read by it (the negative cases)', () => {
    for (const w of ['defending player controls two snow lands you control', 'defending player controls a snow land in a graveyard']) {
      expect(JSON.stringify(face('Artifact', `{T}: Draw a card. Activate only if ${w}.`).abilities), w).toContain('"cond":"ask"'); // an unread condition: the player is asked (the card is partial)
    }
  });
  it('the golden entry of the round expects a full card', () => {
    for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full');
  });
});
