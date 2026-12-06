/**
 * Commander group E worker K=1, round edh-n-1: the template data of parser/templates/zz-cloud/edh-n-1.json, the sentence join (parser/lower/join-edhn1.ts) and the fold
 * (render/fold-edhnr1.ts). Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses
 * to different JSON; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10). CR cites from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhN1 from '../../../src/parser/templates/zz-cloud/edh-n-1.json';
import review from '../../m5/golden/cards/edh-n-1-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhN1 as Template[];
/** design 6.9 deviation ("Narrow wordings"): the one card that prints the wording. */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhn1.opponentRevealsHand.alternateExile.returnTheirs': ['Struggle for Sanity'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const parsedWith = (text: string) => parseCard(text.includes(':') ? card('Example Relic', 'Artifact', text) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-n-1 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler (path order: after edh-misc-6, before edh-next-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-n-1.json');
    expect(files.indexOf('zz-cloud/edh-n-1.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-misc-6.json'));
    expect(files.indexOf('zz-cloud/edh-n-1.json')).toBeLessThan(files.indexOf('zz-cloud/edh-next-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has two or more examples and counter-examples, a status, and is of version 9; ids are *.edhn1.*', () => {
    expect(MECH.length).toBe(1);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^eff\.edhn1\./);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.since, t.id).toBe(9);
    }
  });
  it('design 6.9: the stable template has its evidence: the one card that prints the wording (a recorded deviation)', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH.filter((x) => x.status === 'stable')) {
      const cards = golden.filter((g) => g.verified.includes(`(${t.id}`)).map((g) => g.card);
      for (const n of NARROW[t.id] ?? []) expect(cards, t.id).toContain(n);
    }
    for (const g of golden) expect(g.expect, g.card).toBe('full');
  });
});

describe('edh-n-1 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id}: every example parses with it, is automated and passes the render gate; counter-examples do not give the same JSON`, () => {
      const first = parsedWith(t.examples[0]!.text);
      for (const e of t.examples) {
        const f = parsedWith(e.text);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities), e.text).toBe(true);
        expect(f.gate.every((g) => g.ok), `${e.text}: ${JSON.stringify(f.gate)}`).toBe(true);
        expect(f.diagnostics.filter((d) => d.level === 'manual'), e.text).toEqual([]);
      }
      for (const c of t.counterExamples) {
        const f = parsedWith(c);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});

describe('edh-n-1 lower/join-edhn1.ts: the four sentences are joined only in their exact shape (CR 608.2c)', () => {
  const S = [
    'Target opponent reveals their hand.',
    'That player exiles a card from it, then you exile a card from it.',
    'Repeat this process until all cards in that hand have been exiled.',
    'That player returns the cards they exiled this way to their hand and puts the rest into their graveyard.',
  ];
  it('the exact paragraph is automated', () => expect(fullyAutomated(parsedWith(S.join(' ')))).toBe(true));
  it('each deviation stays manual (the negative cases): a player target, you first, the other end condition, the other return', () => {
    expect(fullyAutomated(parsedWith(S.join(' ').replace('Target opponent', 'Target player')))).toBe(false);
    expect(fullyAutomated(parsedWith(S.join(' ').replace('That player exiles a card from it, then you exile a card from it.', 'You exile a card from it, then that player exiles a card from it.')))).toBe(false);
    expect(fullyAutomated(parsedWith(S.join(' ').replace('until all cards in that hand have been exiled', 'once')))).toBe(false);
    expect(fullyAutomated(parsedWith(S.join(' ').replace('the cards they exiled this way to their hand and puts the rest into their graveyard', 'the cards you exiled this way to their hand and puts the rest into their graveyard')))).toBe(false);
  });
});

describe('edh-n-1 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  it('replacing any one word of the example by an invented word makes the card not fully automated', () => {
    const e = MECH[0]!.examples[0]!;
    const words = e.text.split(' ');
    words.forEach((w, i) => {
      const lead = w.match(/^["\n]+/)?.[0] ?? '';
      const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
      const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
      expect(fullyAutomated(parsedWith(mutated)), mutated).toBe(false);
    });
  }, 120_000);
});
