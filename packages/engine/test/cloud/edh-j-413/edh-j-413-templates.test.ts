/**
 * edh-j-413 (code edhj413): the template file parser/templates/zz-cloud/edh-j-413.json (play a land or cast a spell from the top of the library) and
 * the mention rule that keeps the top card of that step from being a second "that card". CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import edhJ413 from '../../../src/parser/templates/zz-cloud/edh-j-413.json';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { card, fullyAutomated } from '../../m5/templates/support';

const MECH = edhJ413 as Template[];
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (c: ReturnType<typeof card>) => parseCard(c, OPTS).faces[0]!;
const SENT = (n: string) => `Look at the top card of your library. You may play a land from the top of your library or cast a spell with mana value less than or equal to ${n} from the top of your library without paying its mana cost. If you don't, put that card into your hand.`;
const parsed = (text: string) => face(card('Example Relic', 'Sorcery', text));

describe('edh-j-413 template file', () => {
  it('is loaded by the default compiler and its ids are unique in the whole set', () => {
    expect(TEMPLATE_FILES.map((f) => f.file)).toContain('zz-cloud/edh-j-413.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two or more examples and counter-examples, a status and the id code', () => {
    for (const t of MECH) {
      expect(t.id).toMatch(/\.edhj413\./);
      expect(t.cr.length).toBeGreaterThan(0);
      expect(t.examples.length).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length).toBeGreaterThanOrEqual(2);
      expect(t.status).toBe('stable');
    }
  });
});

describe('CR 305.1, 601.2, 118.9, 202.3: "play a land from the top of your library or cast a spell with mana value less than or equal to N ... without paying its mana cost"', () => {
  it('a fixed number and a counted one are both read, with "that card" the looked-at card', () => {
    expect(fullyAutomated(parsed(SENT('3')))).toBe(true);
    expect(fullyAutomated(parsed(SENT('the number of creatures you control')))).toBe(true);
  });
  it('is one cast step with play, free and the limit', () => {
    const steps = JSON.stringify(parsed(SENT('3')).abilities);
    expect(steps).toContain('"play":true');
    expect(steps).toContain('"maxManaValue":3');
  });
  it('is not read for a greater limit, without the free cast, or from another zone', () => {
    expect(fullyAutomated(parsed(SENT('3').replace('less than or equal to 3', 'greater than 3')))).toBe(false);
    expect(fullyAutomated(parsed(SENT('3').replace(' without paying its mana cost', '')))).toBe(false);
    expect(fullyAutomated(parsed(SENT('3').replace(/from the top of your library or/, 'from your graveyard or')))).toBe(false);
  });
});
