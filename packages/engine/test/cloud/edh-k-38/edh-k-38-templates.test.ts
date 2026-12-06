/**
 * Commander worker, round edh-k-38 (group E): the template data of parser/templates/zz-cloud/edh-k-38.json (see the file) and the round's parser, lowering, cost and renderer changes, tested in this
 * file and in edh-k-38-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhK38 from '../../../src/parser/templates/zz-cloud/edh-k-38.json';
import review from '../../m5/golden/cards/edh-k-38-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhK38 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the card of the EDHREC top 30,000 that prints the wording and is full
  'eff.edhk38.choose.cardName.notChosenAmongSix': ['Garth One-Eye'],
  'eff.edhk38.copy.cardWithChosenName': ['Garth One-Eye'],
  'eff.edhk38.choose.planeswalkerType': ['Leori, Sparktouched Hunter'],
  'eff.edhk38.untilEot.activatePlaneswalkerOfType.copyAbility': ['Leori, Sparktouched Hunter'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (_t: Template, text: string) => parseCard(card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
const ARTIFACT = (text: string) => parseCard(card('Example Relic', 'Artifact', text), OPTS).faces[0]!;

describe('edh-k-38 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-k-38.json, path order: after edh-k-33, before edh-k-7) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-k-38.json');
    expect(files.indexOf('zz-cloud/edh-k-38.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-k-33.json'));
    expect(files.indexOf('zz-cloud/edh-k-38.json')).toBeLessThan(files.indexOf('zz-cloud/edh-k-7.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhk38.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhk38\./);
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

describe('edh-k-38 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\bmore\b/, 'fewer'], [/\bup to\b/, 'at least'], [/\bexile\b/, 'sacrifice'], [/\bcan't\b/, 'can'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-k-38 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-k-38 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-k-38 design 6.10 (local index): synthetic examples', () => {
  it('no edh-k-38 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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







const LIST = 'Lightning Bolt, Giant Growth, Counterspell, Dark Ritual, Wrath of God, and Llanowar Elves';
const CHOOSE = `{T}: Choose a card name that hasn't been chosen from among ${LIST}.`;

describe('edh-k-38 parser, lowering and renderer changes (CR 201.3, 607.2d, 707.12; cites from memory, unverified)', () => {
  it('the card-name choice, the copy of the card with the chosen name and the rider "You may cast the copy" make one automated ability: the cast step is the optional copy in exile with the name link', () => {
    const f = ARTIFACT(`${CHOOSE} Create a copy of the card with the chosen name. You may cast the copy.`);
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    expect(f.gate.every((g) => g.ok)).toBe(true);
    const json = JSON.stringify(f.abilities);
    expect(json).toContain('"namedCard":"namedCardChoice"');
    expect(json).toContain('"copyIn":"exile"');
    expect(json).toContain('"keepEarlier":true');
    expect(json).toContain('"exclude":[{"chosen":"namedCardChoice"}]');
  });
  it('fail closed: the copy without the rider (no "You may cast the copy") is not automated', () => {
    expect(fullyAutomated(ARTIFACT(`${CHOOSE} Create a copy of the card with the chosen name.`))).toBe(false);
  });
  it('fail closed: the rider after the copy of the card, but a mandatory cast, other words or another list size, stay manual', () => {
    const FIVE = 'Lightning Bolt, Giant Growth, Counterspell, Dark Ritual, and Wrath of God';
    for (const text of [
      `${CHOOSE} Create a copy of the card with the chosen name. Cast the copy.`,
      `${CHOOSE} Create a copy of the card with the chosen name. You may cast the copy without paying its mana cost.`,
      `{T}: Choose a card name from among ${LIST}. Create a copy of the card with the chosen name. You may cast the copy.`,
      `{T}: Choose a card name that hasn't been chosen from among ${FIVE}. Create a copy of the card with the chosen name. You may cast the copy.`,
      `{T}: Choose a card name that hasn't been chosen from among ${LIST.replace(', and', ', or')}. Create a copy of the card with the chosen name. You may cast the copy.`,
    ]) expect(fullyAutomated(ARTIFACT(text)), text).toBe(false);
  });
  it('the names in the list are the options of the choice, in order, and the definitions the server must bring are exactly those (namedCardRefs)', async () => {
    const { namedCardRefs } = await import('../../../src/cards/named-refs');
    const f = ARTIFACT(`${CHOOSE} Create a copy of the card with the chosen name. You may cast the copy.`);
    const def = { faces: [{ abilities: f.abilities }] } as never;
    expect(namedCardRefs(def)).toEqual(['Lightning Bolt', 'Giant Growth', 'Counterspell', 'Dark Ritual', 'Wrath of God', 'Llanowar Elves']);
    const lone = ARTIFACT(CHOOSE);
    expect(namedCardRefs({ faces: [{ abilities: lone.abilities }] } as never)).toEqual([]);
  });
});
