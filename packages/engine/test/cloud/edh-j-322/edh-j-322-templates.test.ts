/**
 * Commander replacement worker 6, round edh-j-322: the template data of parser/templates/zz-cloud/edh-j-322.json and the round's parser, renderer and engine changes, tested at the end of
 * this file and in edh-j-322-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does
 * not parse or parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic
 * wordings (design 6.10), checked against the local index when it is present. CR cites are from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ322 from '../../../src/parser/templates/zz-cloud/edh-j-322.json';
import review from '../../m5/golden/cards/edh-j-322-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhJ322 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhj322.chooseN.forEachMySearch.sameName.putTapped.shuffle': ['Clarion Ultimatum'],
  'eff.edhj322.forEachTargetOppPermanent.searchTheirs.sameName.putUnderYourControl': ['Dichotomancy'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-j-322 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-j-322.json, path order: after edh-j-3, before edh-j-34) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-322.json');
    expect(files.indexOf('zz-cloud/edh-j-322.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-j-3.json'));
    expect(files.indexOf('zz-cloud/edh-j-322.json')).toBeLessThan(files.indexOf('zz-cloud/edh-j-34.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhj322.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhj322\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(322);
    }
  });
  it('design 6.9: a stable template has its evidence: three or more hand-verified golden cards, or (a recorded deviation) the one card that prints the wording', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH.filter((x) => x.status === 'stable')) {
      const cards = golden.filter((g) => g.verified.includes(`(${t.id}`) || g.verified.includes(` ${t.id}`) || g.verified.includes(`${t.id},`)).map((g) => g.card);
      if (NARROW[t.id] !== undefined) for (const n of NARROW[t.id]!) expect(cards, t.id).toContain(n);
      else expect(cards.length, t.id).toBeGreaterThanOrEqual(3);
    }
    for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full');
  });
  it('guard G3: a critical word a pattern spells out is listed in `consumes`', () => {
    for (const t of MECH) {
      const words = t.pattern.toLowerCase().replace(/\{[^}]*:[^}]*\}/g, ' ').split(/[^a-z']+/).filter(Boolean);
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'chosen', 'additional', 'except', "can't", 'would', 'next', 'then', 'during']) {
        if (words.includes(w)) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
      }
    }
  });
});

describe('edh-j-322 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id} (${t.cr.join(', ')}): every example parses with it, is automated and passes the render gate; counter-examples do not give the same JSON`, () => {
      const first = parsedWith(t, t.examples[0]!.text);
      for (const e of t.examples) {
        const f = parsedWith(t, e.text);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities), `${e.text}: ${JSON.stringify(f.abilities)} ${JSON.stringify(f.diagnostics)}`).toBe(true);
        expect(f.gate.every((g) => g.ok), `${e.text}: ${JSON.stringify(f.gate)}`).toBe(true);
        expect(f.diagnostics.filter((d) => d.level === 'manual'), e.text).toEqual([]);
        if (e.expect !== undefined) expect(bare(f.abilities), e.text).toEqual(e.expect);
      }
      for (const c of t.counterExamples) {
        const f = parsedWith(t, c);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});

/** Near-miss mutations of one example (design 6.8 G9): each must not parse, or parse to different JSON. */
function nearMisses(text: string): string[] {
  const body = text.replace(/\.$/, '');
  const out = [`${body} unless it is blue.`, `${body} instead.`, `${body} at random.`, `${body} twice.`, `${body} if able.`, `${body} until end of turn.`];
  const swaps: [RegExp, string][] = [
    [/\bmore\b/, 'fewer'], [/\badditional\b/, 'other'], [/\bshares\b/, 'lacks'], [/\bor less\b/, 'or greater'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-j-322 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of MECH) {
    it(`${t.id}: an appended "unless/instead/at random/twice/if able/until end of turn" or a swapped key word never gives the example's JSON`, () => {
      for (const e of t.examples) {
        const orig = parsedWith(t, e.text);
        for (const m of nearMisses(e.text)) {
          if (m === e.text) continue;
          const f = parsedWith(t, m);
          expect(automated(f.abilities) && f.gate.every((g) => g.ok) && jsonKey(f.abilities) === jsonKey(orig.abilities), m).toBe(false);
        }
      }
    });
  }
});

describe('edh-j-322 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?\b/.test(words[i + 1] ?? '')) return; // a counter's kind is any word (CR 122.1): "a blorfty counter" is a counter kind, not nonsense
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000);
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-j-322 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-322 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
    const lines = new Set<string>();
    for (const c of index ?? []) {
      for (const text of [c.oracle_text, ...(c.card_faces ?? []).map((x) => x.oracle_text)]) {
        if (typeof text !== 'string') continue;
        for (const l of text.split('\n')) {
          lines.add(l.trim());
          lines.add(l.replaceAll(c.name, '~').replace(/\bthis (creature|land|artifact|enchantment|Aura|spell|card|Equipment)\b/gi, '~').trim());
        }
      }
    }
    const verbatim = MECH.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);
});




// ---- the round's parser, renderer and engine changes ----------------------------------------------------------------------------------------------------------------------

const level = (type: string, text: string): string => compileCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {})).automation.level;
const json = (type: string, text: string): string => JSON.stringify(parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!.abilities);

const CLARION = 'Choose five permanents you control. For each of those permanents, you may search your library for a card with the same name as that permanent. Put those cards onto the battlefield tapped, then shuffle.';
const DICHO = "For each tapped nonland permanent target opponent controls, search that player's library for a card with the same name as that permanent. Put those cards onto the battlefield under your control, then that player shuffles.";

describe('edh-j-322 the joined sentences (parser/lower/join-edhj322.ts, render/fold-edhj322.ts)', () => {
  it('Clarion Ultimatum: the chosen permanents are the group of one search (oneForEachNameOf), the cards enter tapped, the shuffle is outside the "may"', () => {
    const j = json('Sorcery', CLARION);
    expect(j).toContain('"op":"chooseObjects"');
    expect(j).toContain('"oneForEachNameOf":{"ref":"bound","name":"chosen"}');
    expect(j).toContain('"tapped":true');
    expect(j.match(/"op":"search"/g)?.length).toBe(1);
    expect(j).toMatch(/\{"op":"may".*\]\},\{"op":"shuffle","who":\{"ref":"you"\}\}/);
    expect(level('Sorcery', CLARION)).toBe('full');
  });
  it('Clarion Ultimatum negative cases: a sentence missing or changed, another count of permanents, or not yours is not that procedure', () => {
    expect(level('Sorcery', CLARION.replace(' Put those cards onto the battlefield tapped, then shuffle.', ''))).not.toBe('full');
    expect(level('Sorcery', CLARION.replace('tapped, then shuffle', 'tapped'))).not.toBe('full');
    expect(level('Sorcery', CLARION.replace('onto the battlefield tapped', 'into your hand'))).not.toBe('full');
    expect(level('Sorcery', CLARION.replace('permanents you control', 'permanents your opponents control'))).not.toBe('full');
    expect(level('Sorcery', CLARION.replace('same name', 'same mana value'))).not.toBe('full');
    expect(level('Sorcery', CLARION.replace('you may search', 'search'))).not.toBe('full');
    expect(level('Sorcery', CLARION.replace('Choose five permanents you control.', 'Choose up to five permanents you control.'))).not.toBe('full');
    expect(level('Sorcery', CLARION.replace('Choose five permanents', 'Choose five creatures'))).not.toBe('full');
  });
  it("Dichotomancy: the search is of the target opponent's library, a card for each tapped nonland permanent they control, under your control; they shuffle", () => {
    const j = json('Sorcery', DICHO);
    expect(j).toContain('"owner":{"ref":"target"');
    expect(j).toContain('"oneForEachNameOf":{"ref":"each","filter":{"tapped":true,"notTypes":["Land"],"controller":{"ref":"target"');
    expect(j).toMatch(/"op":"move".*"controller":\{"ref":"you"\}/);
    expect(j).toMatch(/"op":"shuffle","who":\{"ref":"target"/);
    expect(level('Sorcery', DICHO)).toBe('full');
    expect([...ENGINE_CAPABILITIES]).toEqual(expect.arrayContaining(['op:search.oneForEachNameOf', 'op:search.oneForEachNameOf.owner']));
  });
  it('Dichotomancy negative cases: the sentences changed, or another group, owner or controller, are not that procedure', () => {
    expect(level('Sorcery', DICHO.replace(' Put those cards onto the battlefield under your control, then that player shuffles.', ''))).not.toBe('full');
    expect(level('Sorcery', DICHO.replace('under your control', 'under their control'))).not.toBe('full');
    expect(level('Sorcery', DICHO.replace('tapped nonland', 'untapped nonland'))).not.toBe('full');
    expect(level('Sorcery', DICHO.replace('tapped nonland permanent', 'tapped permanent'))).not.toBe('full');
    expect(level('Sorcery', DICHO.replace('target opponent controls', 'you control'))).not.toBe('full');
    expect(level('Sorcery', DICHO.replace('then that player shuffles', 'then shuffle'))).not.toBe('full');
    expect(level('Sorcery', DICHO.replace('same name', 'same mana value'))).not.toBe('full');
  });
  it('the searches stay narrow: a search of another library for one card of a name per object is only these two shapes (capability forms)', () => {
    expect(level('Sorcery', "For each creature target opponent controls, search that player's library for a creature card with the same name as that creature. Put those cards onto the battlefield under your control, then that player shuffles.")).not.toBe('full');
  });
});
