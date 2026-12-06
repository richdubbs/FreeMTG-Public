/**
 * edh-j-422 template file: "As this permanent transforms into ~, attach it to a player." (Curse of Leeches). CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import file from '../../../src/parser/templates/zz-cloud/edh-j-422.json';
import review from '../../m5/golden/cards/edh-j-422-review.json';
import { automated, card, jsonKey } from '../../m5/templates/support';

const T = file as Template[];
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (text: string) => parseCard(card('Example Relic', 'Enchantment — Aura Curse', text), OPTS).faces[0]!;
const understood = (f: ReturnType<typeof face>): boolean => automated(f.abilities) && f.gate.every((g) => g.ok) && f.diagnostics.every((d) => d.level !== 'manual' || d.code === 'experimental');

describe('edh-j-422 template file', () => {
  it('is registered after edh-j-410 and its ids are unique and valid', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files.indexOf('zz-cloud/edh-j-422.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-j-410.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two or more examples and counter-examples; the golden card names it', () => {
    for (const t of T) {
      expect(t.id).toMatch(/^sta\.edhj422\./);
      expect(t.cr.length).toBeGreaterThan(0);
      expect(t.examples.length).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length).toBeGreaterThanOrEqual(2);
      expect((review as { verified: string }[]).some((g) => g.verified.includes(`(${t.id}`))).toBe(true);
    }
  });
  for (const t of T) {
    it(`${t.id}: examples are fully automated and pass the render gate; counter-examples and near misses never give the same JSON`, () => {
      const first = face(t.examples[0]!.text);
      for (const e of t.examples) {
        const f = face(e.text);
        expect(f.templatesUsed, e.text).toContain(t.id);
        expect(understood(f), e.text).toBe(true);
      }
      const near = [
        t.examples[0]!.text.replace('attach it to a player', 'attach it to an opponent'),
        t.examples[0]!.text.replace('As this permanent transforms', 'When this permanent transforms'),
        t.examples[0]!.text.replace('attach it to a player', 'attach it to a player unless it is blue'),
      ];
      for (const c of [...t.counterExamples, ...near]) {
        const f = face(c);
        expect(understood(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});
