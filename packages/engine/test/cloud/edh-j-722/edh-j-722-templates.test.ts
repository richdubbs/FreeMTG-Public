/**
 * edh-j-722: the template data of parser/templates/zz-cloud/edh-j-722.json (False Orders). Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings
 * (design 6.10). The behavior is in edh-j-722-scenarios.test.ts. CR cites are from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ722 from '../../../src/parser/templates/zz-cloud/edh-j-722.json';
import review from '../../m5/golden/cards/edh-j-722-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhJ722 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one
 * card, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhj722.becomeUnblocked.onlyBlockedByObj': ['False Orders'],
  'eff.edhj722.haveBlockAttackerOfChoice': ['False Orders'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

const parsedWith = (_t: Template, text: string) => parseCard(card('Example Relic', 'Instant', text), OPTS).faces[0]!;

describe('edh-j-722 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-j-722.json, path order: after edh-j-7, before edh-j-8) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-722.json');
    expect(files.indexOf('zz-cloud/edh-j-722.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-j-7.json'));
    expect(files.indexOf('zz-cloud/edh-j-722.json')).toBeLessThan(files.indexOf('zz-cloud/edh-j-8.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 8; ids are *.edhj722.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rid|kw|cm|rst|trg|rep)\.edhj722\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(8);
    }
  });
  it('design 6.9: a stable template has its evidence: the one card that prints the wording (a recorded deviation), by hand against its Oracle text', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH.filter((x) => x.status === 'stable')) {
      const cards = golden.filter((g) => g.verified.includes(`(${t.id}`) || g.verified.includes(` ${t.id}`) || g.verified.includes(`${t.id},`)).map((g) => g.card);
      for (const n of NARROW[t.id] ?? []) expect(cards, t.id).toContain(n);
      expect(NARROW[t.id], t.id).toBeDefined();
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

describe('edh-j-722 guard G9 (design 6.8): examples and counter-examples', () => {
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
  const swaps: [RegExp, string][] = [[/\bwrong\b/, 'right'], [/\bhand\b/, 'graveyard'], [/\bX\b/, 'two'], [/\bcreatures\b/, 'artifacts'], [/\byour\b/, 'their'], [/\byou\b/, 'target player']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-j-722 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-j-722 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?\b/.test(words[i + 1] ?? '')) return; // a counter's kind is any word (CR 122.1)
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

describe.skipIf(index === null)('edh-j-722 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-722 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
    // the examples of these templates ARE the one wording the one card prints: a narrow wording (design 6.9 deviation), so a line equal to it is expected for the card named
    expect(verbatim).toEqual([]);
  }, 120_000);
});

describe('edh-j-722 lowering (CR 506.4, 509.1h; False Orders): the shape of the sentences', () => {
  const spell = (text: string) => parseCard(card('Example Orders', 'Instant', text), OPTS).faces[0]!;
  const lead = 'Remove target creature defending player controls from combat. ';
  it('"become unblocked" names the creature it removed: "this creature", a plural group or "two creatures" stay manual', () => {
    expect(fullyAutomated(spell(`${lead}Creatures it was blocking that had become blocked by only that creature this combat become unblocked.`))).toBe(true);
    expect(fullyAutomated(spell(`${lead}Creatures it was blocking that had become blocked by that creature this combat become unblocked.`))).toBe(false);
    expect(fullyAutomated(spell(`${lead}Creatures it was blocking that had become blocked by only those creatures this combat become unblocked.`))).toBe(false);
  });
  it('"have it block an attacking creature of your choice" is a step on the removed creature; another chooser or a target is another JSON or stays manual', () => {
    const ok = spell(`${lead}You may have it block an attacking creature of your choice.`);
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('blockAttackerOfChoice');
    expect(fullyAutomated(spell(`${lead}You may have it block target attacking creature.`))).toBe(false);
    expect(fullyAutomated(spell(`${lead}You may have it block an attacking creature of an opponent's choice.`))).toBe(false);
  });
});

describe('edh-j-722 readings (CR 509.1h, 115.1; Glyph of Delusion): "target creature that target Wall blocked this turn" and "that blocked creature"', () => {
  const spell = (text: string) => parseCard(card('Example Glyph', 'Instant', text), OPTS).faces[0]!;
  const lead = 'Put X glyph counters on target creature that target Wall blocked this turn, where X is the power of that blocked creature.';
  it('the Wall is a target of its own, announced first; the creature names it; X reads the blocked creature', () => {
    const f = spell(lead);
    expect(fullyAutomated(f)).toBe(true);
    const json = JSON.stringify(f.abilities);
    expect(json).toContain('"blockedWithThisTurn":{"role":"blocked","with":{"ref":"target","id":"t0"}}');
    expect(json).toContain('"on":{"ref":"target","id":"t1"}');
  });
  it('near misses stay manual or differ: "blocked by" a plural group, a Wall you control as a second target, another noun for the anaphor', () => {
    expect(fullyAutomated(spell(lead.replace('that blocked creature', 'that blocking creature')))).toBe(false);
    expect(fullyAutomated(spell(lead.replace('target Wall', 'target Walls')))).toBe(false);
    expect(JSON.stringify(spell('Destroy target creature that target Wall blocked this turn.').abilities)).not.toBe(JSON.stringify(spell('Destroy target creature that blocked target Wall this turn.').abilities));
  });
});
