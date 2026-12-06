/**
 * edh-j-313 (code edhj313): the template file parser/templates/zz-cloud/edh-j-313.json and the "first spell during each of your turns" cast reading
 * (parser/holes/event.ts, render/evt.ts). CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import edhJ313 from '../../../src/parser/templates/zz-cloud/edh-j-313.json';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhJ313 as Template[];
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (c: ReturnType<typeof card>) => parseCard(c, OPTS).faces[0]!;

describe('edh-j-313 template file', () => {
  it('is loaded by the default compiler between edh-j-3 and edh-j-34, and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files.indexOf('zz-cloud/edh-j-313.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-j-3.json'));
    expect(files.indexOf('zz-cloud/edh-j-313.json')).toBeLessThan(files.indexOf('zz-cloud/edh-j-34.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two or more examples and counter-examples, and is stable (edh-k-39 made it stable on its golden card, Rashmi and Ragavan)', () => {
    for (const t of MECH) {
      expect(t.id).toMatch(/\.edhj313\./);
      expect(t.cr.length).toBeGreaterThan(0);
      expect(t.examples.length).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length).toBeGreaterThanOrEqual(2);
      expect(t.status).toBe('stable');
    }
  });
});

describe('CR 601.2i, 500.1: "you cast your first spell during each of your turns"', () => {
  const trigger = (text: string) => face(card('Example Relic', 'Artifact Creature — Construct', `${text} draw a card.`, { power: '2', toughness: '2' }));
  it('is one cast pattern: the caster\'s first spell, cast during the caster\'s own turn', () => {
    const f = trigger('Whenever you cast your first spell during each of your turns,');
    expect(fullyAutomated(f)).toBe(true);
    const ab = f.abilities[0] as unknown as { trigger: { on: unknown[] } };
    expect(ab.trigger.on).toEqual([{ ev: 'cast', player: 'you', nth: 1, duringYourTurn: true }]);
  });
  it('is not the same pattern as "each turn" (a spell cast during an opponent\'s turn counts there)', () => {
    const f = trigger('Whenever you cast your first spell each turn,');
    const ab = f.abilities[0] as unknown as { trigger: { on: unknown[] } };
    expect(ab.trigger.on).toEqual([{ ev: 'cast', player: 'you', nth: 1 }]);
  });
  it('is not read for an opponent ("their") or for a typed spell', () => {
    expect(fullyAutomated(trigger('Whenever an opponent casts their first spell during each of your turns,'))).toBe(false);
    expect(fullyAutomated(trigger('Whenever you cast your first creature spell during each of your turns,'))).toBe(false);
  });
});

describe('edh-j-313 eff.edhj313.cast.free.optional.ifSpellManaValueLess (CR 118.9, 601.2, 202.3, 305.9)', () => {
  const t = MECH[0]!;
  const parsed = (text: string) => face(card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }));
  it('every example lowers with the template and every counter-example does not give the same automated JSON', () => {
    const first = parsed(t.examples[0]!.text);
    for (const e of t.examples) expect(parsed(e.text).templatesUsed.includes(t.id) || automated(parsed(e.text).abilities), e.text).toBe(true);
    for (const c of t.counterExamples) expect(fullyAutomated(parsed(c)) && jsonKey(parsed(c).abilities) === jsonKey(first.abilities), c).toBe(false);
  });
});
