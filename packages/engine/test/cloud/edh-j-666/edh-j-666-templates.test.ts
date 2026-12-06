/**
 * edh-j-666: the template data of parser/templates/zz-cloud/edh-j-666.json and the round's other changes (the Cond reading "you control all three", parser/holes/edhj666.ts, patched by
 * parser/lower/join-edhj666.ts; the fold render/fold-edhj666.ts; the phrase in render/cond.ts). Examples are synthetic (design 6.10). The behavior is in edh-j-666-scenarios.test.ts.
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ666 from '../../../src/parser/templates/zz-cloud/edh-j-666.json';
import review from '../../m5/golden/cards/edh-j-666-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const EJ = edhJ666 as Template[];
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (text: string, type = 'Enchantment') => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : undefined), OPTS).faces[0]!;
const understood = (f: ReturnType<typeof face>): boolean => automated(f.abilities) && f.gate.every((g) => g.ok) && f.diagnostics.every((d) => d.level !== 'manual' || d.code === 'experimental');

const IDS = ['eff.edhj666.getTickets3', 'eff.edhj666.getTickets1.bare', 'eff.edhj666.youMayEither'];

describe('edh-j-666 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler and its ids are unique in the whole set', () => {
    expect(TEMPLATE_FILES.map((f) => f.file)).toContain('zz-cloud/edh-j-666.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two or more examples and counter-examples, a status and version 9; the golden card is verified', () => {
    expect(EJ.map((t) => t.id)).toEqual(IDS);
    for (const t of EJ) {
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.since, t.id).toBe(9);
      expect(t.status, t.id).toBe('stable');
    }
    for (const g of review as { card: string; expect: string; verified: string }[]) { expect(g.expect).toBe('full'); expect(g.verified).toMatch(/CR \d{3}/); }
  });
  it('guard G3: a critical word a pattern spells out is listed in `consumes`', () => {
    for (const t of EJ) {
      const words = t.pattern.toLowerCase().replace(/\{[^}]*:[^}]*\}/g, ' ').split(/[^a-z']+/).filter(Boolean);
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'then', 'when', 'also', 'and', 'or']) {
        if (words.includes(w)) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
      }
    }
  });
  it('design 6.10: no example is a real Oracle line of the local index', () => {
    const lines = new Set<string>();
    for (const c of localIndex() ?? []) for (const l of String((c as { oracle_text?: string }).oracle_text ?? '').split('\n')) lines.add(l.trim());
    for (const t of EJ) for (const e of t.examples) expect(lines.has(e.text.trim()), `${t.id}: ${e.text}`).toBe(false);
  });
});

describe('edh-j-666 guard G9: examples and counter-examples', () => {
  for (const t of EJ) {
    it(`${t.id}: every example parses with it, is automated and passes the render gate; counter-examples do not give the same JSON`, () => {
      const first = face(t.examples[0]!.text);
      for (const e of t.examples) {
        const f = face(e.text);
        expect(f.templatesUsed, e.text).toContain(t.id);
        expect(understood(f), `${e.text}: ${JSON.stringify(f.diagnostics)}`).toBe(true);
        expect(fullyAutomated(f), e.text).toBe(true);
      }
      for (const c of t.counterExamples) {
        const f = face(c);
        expect(understood(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
  it('near misses of "you may A or B" never give a one-of-two choice', () => {
    const base = face('At the beginning of your end step, you may get {TK} or create a Treasure token.');
    expect(understood(base)).toBe(true);
    for (const m of [
      'At the beginning of your end step, you may get {TK} and create a Treasure token.',
      'At the beginning of your end step, you get {TK} or create a Treasure token.',
      'At the beginning of your end step, each opponent may get {TK} or create a Treasure token.',
    ]) { const f = face(m); expect(understood(f) && jsonKey(f.abilities) === jsonKey(base.abilities), m).toBe(false); }
  });
});

describe('edh-j-666: "If you control all three" (CR 603.4, 608.2c)', () => {
  const SENT = 'If you control all three, you may put a sticker on a nonland permanent you own.';
  it('reads the three conditions of the intervening "if" and renders as printed', () => {
    const f = face(`At the beginning of your end step, if you control an Elf, a Dwarf, or a Gnome, you may draw a card. ${SENT}`);
    expect(understood(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"cond":"all"');
  });
  it('fails closed: no intervening "if", an "if" of two things, or an "if" that is not a list of "you control" leave the unit manual', () => {
    for (const lead of [
      'At the beginning of your end step, you may draw a card.',
      'At the beginning of your end step, if you control an Elf or a Dwarf, you may draw a card.',
      'At the beginning of your end step, if you have 10 or more life, you may draw a card.',
    ]) expect(understood(face(`${lead} ${SENT}`)), lead).toBe(false);
  });
});
