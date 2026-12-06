/**
 * Commander worker, round edh-k-1105 (small clusters of repeated failing sentences, EDHREC top 20,000; code edhk1105): the template data of parser/templates/zz-cloud/edh-k-1105.json (see the file) and the round's parser, lowering,
 * engine and renderer changes, tested at the end of this file and in edh-k-1105-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the Comprehensive Rules text of 2026-09-25 (media.wizards.com).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ389 from '../../../src/parser/templates/zz-cloud/edh-k-1105.json';
import review from '../../m5/golden/cards/edh-k-1105-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhJ389 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the one card whose Oracle text prints this wording (Spellweaver Volute); opened for verification
  'eff.edhk1105.copy.enchantedCard': ['Spellweaver Volute'],
  'rid.edhk1105.mayCastCopy.free.enchantedCard': ['Spellweaver Volute'],
  'eff.edhk1105.exileEnchanted.attachSelfToAnother': ['Spellweaver Volute'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability text, on a creature. */
const parsedWith = (_t: Template, text: string) => parseCard(card('Example Relic', 'Artifact', text), OPTS).faces[0]!;

describe('edh-k-1105 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-k-1105.json, path order: after edh-k-1016.json, before edh-k-12.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-k-1105.json');
    expect(files.indexOf('zz-cloud/edh-k-1105.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-k-1016.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 8; ids are *.edhk1105.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm|kw)\.edhk1105\./);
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

describe('edh-k-1105 guard G9 (design 6.8): examples and counter-examples', () => {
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
  const swaps: [RegExp, string][] = [[/\btwo\b/, 'three'], [/\bhaste\b/, 'flying'], [/\bWalls\b/, 'Wall'], [/\bone\b/, 'two']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-k-1105 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-k-1105 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?[.,]?$/.test(words[i + 1] ?? '')) return; // the name of a kind of counter is an open class of words (`CounterKind`): any word names one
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

describe.skipIf(index === null)('edh-k-1105 design 6.10 (local index): synthetic examples', () => {
  it('no edh-k-1105 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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



describe('edh-k-1105 parser, renderer and engine changes (one test each)', () => {
  const artifact = (text: string) => parseCard(card('Example Relic', 'Artifact', text), OPTS).faces[0]!;
  const PRE = 'Whenever you cast a sorcery spell, copy the enchanted instant card. You may cast the copy without paying its mana cost.';
  it('parser/lower/join-edhk1105.ts (CR 707.12, 608.2c): "its mana cost" of the copy is read in a spell-cast trigger only after exactly "copy the enchanted <type> card."; "cast it" or no "without paying" is not read', () => {
    expect(fullyAutomated(artifact(PRE))).toBe(true);
    expect(fullyAutomated(artifact('Whenever you cast a sorcery spell, copy the enchanted instant card. You may cast it without paying its mana cost.'))).toBe(false);
    expect(fullyAutomated(artifact('Whenever you cast a sorcery spell, copy the enchanted instant card. You may cast the copy.'))).toBe(false);
    expect(fullyAutomated(artifact('Whenever you cast a sorcery spell, you gain 1 life. You may cast the copy without paying its mana cost.'))).toBe(false);
  });
  it('parser/lower/normalize.ts#castsCopyOfUnexiled (CR 707.12): a copy of the card in a graveyard the Aura is attached to is allowed; a copy of a card in a graveyard named any other way is still manual', () => {
    expect(fullyAutomated(artifact(PRE))).toBe(true);
    expect(fullyAutomated(artifact('Whenever you cast a sorcery spell, copy target instant card in a graveyard. You may cast the copy without paying its mana cost.'))).toBe(false);
  });
  it('render/fold-edhk1105.ts (CR 707.12, 303.4a, 701.3a): "If you do, exile the enchanted card and attach ~ to another <type> card in a graveyard" is read after the free cast of the copy and nowhere else', () => {
    expect(fullyAutomated(artifact(`${PRE} If you do, exile the enchanted card and attach ~ to another instant card in a graveyard.`))).toBe(true);
    expect(fullyAutomated(artifact(`${PRE} If you do, exile the enchanted card and attach ~ to another creature card in a graveyard.`))).toBe(true);
    expect(fullyAutomated(artifact(`${PRE} If you do, exile the enchanted card and attach ~ to target instant card in a graveyard.`))).toBe(false);
    expect(fullyAutomated(artifact(`${PRE} If you do, exile the enchanted card and attach ~ to another instant card in your graveyard.`))).toBe(false);
    expect(fullyAutomated(artifact('Whenever you cast a sorcery spell, you gain 1 life. If you do, exile the enchanted card and attach ~ to another instant card in a graveyard.'))).toBe(false);
  });
});
