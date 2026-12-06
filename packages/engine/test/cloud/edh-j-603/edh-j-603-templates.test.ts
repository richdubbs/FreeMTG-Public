/**
 * Commander round edh-j-603: the template data of parser/templates/zz-cloud/edh-j-603.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-j-603-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ603 from '../../../src/parser/templates/zz-cloud/edh-j-603.json';
import review from '../../m5/golden/cards/edh-j-603-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhJ603 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhj603.cast.costsLessThisWay': ['Uvilda, Dean of Perfection // Nassari, Dean of Expression'],
  'eff.edhj603.creatureCastThisWay.gainsDur': ['Alaundo the Seer'],
  'eff.edhj603.removeCounter.eachOtherCardYouOwnInExile': ['Alaundo the Seer'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string, extra: Record<string, string> = {}) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2', ...extra } : extra), OPTS).faces[0]!;

describe('edh-j-603 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-j-603.json, path order: after edh-j-55, before edh-j-7) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-603.json');
    expect(files.indexOf('zz-cloud/edh-j-603.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-j-55.json'));
    expect(files.indexOf('zz-cloud/edh-j-603.json')).toBeLessThan(files.indexOf('zz-cloud/edh-j-7.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhj603.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhj603\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(603);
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

describe('edh-j-603 guard G9 (design 6.8): examples and counter-examples', () => {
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
  const out = [`${body} unless it is blue.`, `${body} at random.`, `${body} twice.`, `${body} if able.`];
  const swaps: [RegExp, string][] = [[/instant/, 'sorcery'], [/this card/, 'a card'], [/discard/, 'exile']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-j-603 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of MECH) {
    it(`${t.id}: an appended "unless/at random/twice/if able" or a swapped key word never gives the example's JSON`, () => {
      for (const e of t.examples) {
        const orig = parsedWith(t, e.text);
        for (const m of nearMisses(e.text)) {
          if (m === e.text) continue;
          const f = parsedWith(t, m);
          expect(automated(f.abilities) && f.gate.every((g) => g.ok) && jsonKey(f.abilities) === jsonKey(orig.abilities), m).toBe(false);
        }
      }
    }, 120_000);
  }
});

describe('edh-j-603 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?[.,]?$/.test(words[i + 1] ?? '')) return; // a counter kind is any word (CR 122.1b)
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000);
  }
});

describe('edh-j-603: the readings and folds', () => {
  const UV = 'Exile target card from your hand. It gains "When the last refine counter is removed from this card, if it\'s exiled, you may cast it. It costs {4} less to cast this way."';
  const AL = 'Exile target card from your hand. It gains "When the last time counter is removed from this card, if it\'s exiled, you may cast it without paying its mana cost. If you cast a creature spell this way, it gains haste until end of turn."';
  const differs = (base: string, t: string): boolean => { const ok = compiled('Instant', base); const f = compiled('Instant', t); return !(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(ok.abilities)); };
  it('Uvilda (CR 601.2f): the cast with a reduction is one instruction; a different amount, "more", or a free cast are other programs', () => {
    expect(fullyAutomated(compiled('Instant', UV))).toBe(true);
    expect(JSON.stringify(compiled('Instant', UV).abilities)).toContain('"costChange":{"kind":"reduce"');
    expect(differs(UV, UV.replace('{4} less', '{3} less'))).toBe(true);
    expect(differs(UV, UV.replace('less', 'more'))).toBe(true);
    expect(differs(UV, UV.replace('you may cast it. It costs {4} less to cast this way.', 'you may cast it without paying its mana cost.'))).toBe(true);
  });
  it('Alaundo (CR 603.4, 113.6m): "if it\'s exiled" is the card itself in exile, the haste lasts until end of turn and only a creature spell gets it', () => {
    const f = compiled('Instant', AL);
    expect(fullyAutomated(f)).toBe(true);
    const json = JSON.stringify(f.abilities);
    expect(json).toContain('"zone":["exile"]');
    expect(json).toContain('"d":"endOfTurn"');
    expect(differs(AL, AL.replace('creature spell', 'instant spell'))).toBe(true);
    expect(differs(AL, AL.replace('until end of turn', 'until your next turn'))).toBe(true);
    expect(differs(AL, AL.replace('removed from this card, if it\'s exiled', 'removed from this card, if it\'s tapped'))).toBe(true);
  });
  it('Alaundo (CR 109.2, 608.2c): "each other card you own in exile" leaves out the card exiled earlier by the same ability, and needs one', () => {
    const OK = '{T}: Exile a card from your hand and put three time counters on it. Then remove a time counter from each other card you own in exile.';
    const f = compiled('Creature — Human', OK, { power: '1', toughness: '1' });
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"not":{"is":{"ref":"bound","name":"exiled"}}');
    // without a card the ability exiled, the template's mark has nothing to bind: the lint refuses it and the older reading ("other than this permanent") stays as before
    const none = compiled('Creature — Human', '{T}: Draw a card. Then remove a time counter from each other card you own in exile.', { power: '1', toughness: '1' });
    expect(none.templatesUsed.includes('eff.edhj603.removeCounter.eachOtherCardYouOwnInExile')).toBe(false);
    const theirs = compiled('Creature — Human', OK.replace('each other card you own', 'each other card an opponent owns'), { power: '1', toughness: '1' });
    expect(theirs.templatesUsed.includes('eff.edhj603.removeCounter.eachOtherCardYouOwnInExile')).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-j-603 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-603 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
    const OWN_WORDING = new Set<string>();
    const verbatim = MECH.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()) && !OWN_WORDING.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);
});
