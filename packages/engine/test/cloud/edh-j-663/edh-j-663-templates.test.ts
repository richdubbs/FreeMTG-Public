/**
 * edh-j-663 template file: "As this creature transforms into ~, it becomes a copy of a creature card exiled with it, except ..." (Olag, Ludevic's Hubris). CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import file from '../../../src/parser/templates/zz-cloud/edh-j-663.json';
import review from '../../m5/golden/cards/edh-j-663-review.json';
import { automated, jsonKey } from '../../m5/templates/support';

const T = file as Template[];
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
// the back face of a transforming card whose front face's activated ability exiles creature cards from the graveyard (the link of CR 607.2a reaches across the faces, CR 712.8)
const dfc = (text: string) => ({
  name: 'Example Front // Olag, Example', layout: 'transform', type_line: 'Legendary Creature — Human // Legendary Creature — Zombie', colors: [], mana_cost: '',
  card_faces: [
    { name: 'Example Front', mana_cost: '', type_line: 'Legendary Creature — Human', oracle_text: 'Exile two creature cards from your graveyard: Transform ~. Activate only as a sorcery.', colors: [], power: '2', toughness: '2' },
    { name: 'Olag, Example', mana_cost: '', type_line: 'Legendary Creature — Zombie', oracle_text: text, colors: [], power: '4', toughness: '4' },
  ],
}) as unknown as Parameters<typeof parseCard>[0];
const face = (text: string) => parseCard(dfc(text), OPTS).faces[1]!;
const understood = (f: ReturnType<typeof face>): boolean => automated(f.abilities) && f.gate.every((g) => g.ok) && f.diagnostics.every((d) => d.level !== 'manual' || d.code === 'experimental');

describe('edh-j-663 template file', () => {
  it('is registered after edh-j-55 and its ids are unique and valid', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files.indexOf('zz-cloud/edh-j-663.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-j-55.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two or more examples and counter-examples; the golden card names it', () => {
    for (const t of T) {
      expect(t.id).toMatch(/^sta\.edhj663\./);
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
        t.examples[0]!.text.replace('+1/+1 counters', '-1/-1 counters'),
        t.examples[0]!.text.replace('As this creature transforms', 'When this creature transforms'),
        t.examples[0]!.text.replace("it's 4/4", "it's 4/4 and has flying"),
      ];
      for (const c of [...t.counterExamples, ...near]) {
        const f = face(c);
        expect(understood(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});
