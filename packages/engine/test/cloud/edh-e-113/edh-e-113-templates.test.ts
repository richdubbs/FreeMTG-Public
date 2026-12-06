/**
 * Group E, round edh-e-113 (the unclaimed cards of edh-e-84, -90 and -96: counters, battles, damage prevention): the template data of parser/templates/zz-cloud/edh-e-113.json and the round's parser, lowering, engine and renderer changes,
 * tested at the end of this file and in edh-e-113-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE113 from '../../../src/parser/templates/zz-cloud/edh-e-113.json';
import review from '../../m5/golden/cards/edh-e-113-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE113 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'rep.edhe113.dies.exileWithCounterInstead': ['Rayami, First of the Fallen'],
  'sta.edhe113.asLongAsExiledCreatureCardWithCounterHas.sameFor': ['Rayami, First of the Fallen'],
  'eff.edhe113.chooseBattle.defenseCountersByProtector': ['Portent Tracker', 'Etched Host Doombringer'],
  'eff.edhe113.prevent.bySourceOfYourChoice.sharesColorWithExiled': ["Mourner's Shield"],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || text.startsWith('~') ? card('Example Subject', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-e-113 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-113.json, path order: after edh-e-11.json, before edh-e-12.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-113.json');
    expect(files.indexOf('zz-cloud/edh-e-113.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-11.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhe113.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|rst|trg|ch|rid)\.edhe113\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(9);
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

describe('edh-e-113 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\bhaste\b/, 'x'], [/\bblocked\b/, 'x'], [/\buntapped\b/, 'x'], [/\btoughness\b/, 'power'], [/\battack\b/, 'block'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-113 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-113 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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
    });
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-113 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-113 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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



/** A parsed spell (or creature) card with the text, as a decklist card gets it. */
const parsedText = (text: string, type = 'Instant') => parseCard(type.startsWith('Creature') ? card('Example Subject', type, text, { power: '2', toughness: '2' }) : card('Example Plan', type, text), OPTS).faces[0]!;

describe('edh-e-113: the round\'s parser, lowering, trigger and renderer changes', () => {
  const suspend = 'Suspend 2--{U}\n';
  it('parser/holes/event.ts and triggers/match.ts: "the last time counter is removed from ~ while it\'s exiled" is read in exile only; another counter kind, place or "the last" elsewhere stays unread', () => {
    const base = `${suspend}When the last time counter is removed from this creature while it's exiled, you gain 3 life.`;
    expect(fullyAutomated(parsedText(base, 'Creature — Wizard'))).toBe(true);
    expect(fullyAutomated(parsedText(base.replace('while it\'s exiled', 'while it\'s on the battlefield'), 'Creature — Wizard'))).toBe(false);
    // edh-h-40 (Orcish Mine): without any "while" words the same sentence is the removal from the permanent on the battlefield (on:{self:true}, no zone), a different event from the exile one
    const bf = parsedText('When the last time counter is removed from this creature, you gain 3 life.', 'Creature — Wizard');
    expect(fullyAutomated(bf) && JSON.stringify(bf.abilities).includes('"last":true,"on":{"self":true}}') && !JSON.stringify(bf.abilities).includes('"zone":"exile"')).toBe(true);
    expect(fullyAutomated(parsedText(base.replace('the last time counter', 'the second time counter'), 'Creature — Wizard'))).toBe(false);
  });
  it('render/kw.ts#protectionAnywhere: one protection among plain keywords of a granted list or a token is said in any place, two protections or a quoted ability keep the older wording', () => {
    expect(fullyAutomated(parsedText('Create a 2/2 black Knight creature token with flanking, protection from white, and haste.'))).toBe(true);
    expect(fullyAutomated(parsedText('Create a 2/2 black Knight creature token with protection from white and haste.'))).toBe(true);
    expect(fullyAutomated(parsedText('Target creature gains protection from white, flying, and haste until end of turn.'))).toBe(true);
    expect(fullyAutomated(parsedText('Target creature gains protection from white, flying, and haste until end of turn and gains deathtouch.'))).toBe(false);
  });
  it('parser/lower/join-edhe113.ts: only the exact three sentences "Choose target battle. If an opponent protects it, remove N defense counters from it. Otherwise, put N defense counters on it." are joined', () => {
    const t = 'Choose target battle. If an opponent protects it, remove two defense counters from it. Otherwise, put two defense counters on it.';
    expect(fullyAutomated(parsedText(t))).toBe(true);
    expect(fullyAutomated(parsedText(t.replace('Otherwise, put', 'Otherwise, remove').replace('on it.', 'from it.')))).toBe(false);
    expect(fullyAutomated(parsedText(t.replace('an opponent', 'you')))).toBe(false);
    expect(fullyAutomated(parsedText(t.replace('target battle', 'target creature')))).toBe(false);
  });
});
