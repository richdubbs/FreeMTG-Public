/**
 * Commander replacement worker, round edh-j-327: the template data of parser/templates/zz-cloud/edh-j-327.json and the round's parser, lowering, renderer and engine changes.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to different JSON;
 * near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10). CR cites are
 * from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ327 from '../../../src/parser/templates/zz-cloud/edh-j-327.json';
import review from '../../m5/golden/cards/edh-j-327-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhJ327 as Template[];
/** design 6.9 deviation ("Narrow wordings"): the wording is printed by one card each. */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhj327.chooseOneAtATime.pumpPerChosenBefore': ['Starlight Spectacular'],
  'eff.edhj327.ifControlNamedEquipment.createAttach': ['Helm of Kaldra'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const parsedWith = (text: string) => parseCard(/^(When|Whenever|At the beginning)/.test(text) ? card('Example Relic', 'Enchantment', text) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-j-327 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler (path order: after edh-j-3.json, before edh-j-34.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-327.json');
    expect(files.indexOf('zz-cloud/edh-j-327.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-j-3.json'));
    expect(files.indexOf('zz-cloud/edh-j-327.json')).toBeLessThan(files.indexOf('zz-cloud/edh-j-34.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has examples and counter-examples, a status, and is of version 327; ids are *.edhj327.*', () => {
    expect(MECH.length).toBe(2);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhj327\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(1);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(327);
    }
  });
  it('design 6.9: a stable template has its evidence: the one card that prints the wording (a recorded deviation), in the round\'s golden file', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH.filter((x) => x.status === 'stable')) {
      const cards = golden.filter((g) => g.verified.includes(`(${t.id}`) || g.verified.includes(` ${t.id}`) || g.verified.includes(`${t.id},`)).map((g) => g.card);
      for (const n of NARROW[t.id]!) expect(cards, t.id).toContain(n);
    }
    for (const g of golden) expect(g.expect, g.card).toBe('full');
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

describe('edh-j-327 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id}: every example parses with it, is automated and passes the render gate; counter-examples do not give the same JSON`, () => {
      const first = parsedWith(t.examples[0]!.text);
      for (const e of t.examples) {
        const f = parsedWith(e.text);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities), `${e.text}: ${JSON.stringify(f.diagnostics)}`).toBe(true);
        expect(f.gate.every((g) => g.ok), `${e.text}: ${JSON.stringify(f.gate)}`).toBe(true);
        expect(f.diagnostics.filter((d) => d.level === 'manual'), e.text).toEqual([]);
        if (e.expect !== undefined) expect(bare(f.abilities), e.text).toEqual(e.expect);
      }
      for (const c of t.counterExamples) {
        const f = parsedWith(c);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    }, 120_000);
  }
});

function nearMisses(text: string): string[] {
  const body = text.replace(/\.$/, '');
  const out = [`${body} unless it is blue.`, `${body} instead.`, `${body} at random.`, `${body} twice.`, `${body} if able.`, `${body} until end of turn.`];
  const swaps: [RegExp, string][] = [[/\bone at a time\b/, 'two at a time'], [/\+1\/\+1/, '+2/+2'], [/\bthose Equipment\b/, 'that Equipment'], [/\bEquipment named\b/, 'Equipment not named'], [/\bcontrol\b/, "don't control"]];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-j-327 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of MECH) {
    it(`${t.id}: an appended "unless/instead/at random/twice/if able/until end of turn" or a swapped key word never gives the example's JSON`, () => {
      for (const e of t.examples) {
        const orig = parsedWith(e.text);
        for (const m of nearMisses(e.text)) {
          if (m === e.text) continue;
          const f = parsedWith(m);
          expect(automated(f.abilities) && f.gate.every((g) => g.ok) && jsonKey(f.abilities) === jsonKey(orig.abilities), m).toBe(false);
        }
      }
    }, 120_000);
  }
});

describe('edh-j-327 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(mutated)), mutated).toBe(false);
        });
      }
    }, 120_000);
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-j-327 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-327 line of an example or counter-example is a line of a real card', () => {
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

describe('edh-j-327 renderer, lowering, parser and engine changes (one test each)', () => {
  it('parser/lower/join-edhj327.ts joins the two sentences only for exactly the two shapes (the group named the second time must be the first one)', () => {
    const ok = parsedWith('Choose creatures you control one at a time until each creature you control has been chosen. Each of those creatures gets +1/+1 until end of turn for each creature chosen before it.');
    expect(fullyAutomated(ok)).toBe(true);
    const other = parsedWith('Choose creatures you control one at a time until each creature an opponent controls has been chosen. Each of those creatures gets +1/+1 until end of turn for each creature chosen before it.');
    expect(fullyAutomated(other)).toBe(false);
  });
  it('render/steps-lasting.ts#orderedPump (CR 608.2d): only creatures, and a positive whole bonus per creature chosen before', () => {
    const f = parsedWith('Choose creatures you control one at a time until each creature you control has been chosen. Each of those creatures gets +1/+1 until end of turn for each creature chosen before it.');
    expect(jsonKey(f.abilities)).toContain('"op":"orderedPump"');
    expect(fullyAutomated(parsedWith('Choose Goblins you control one at a time until each Goblin you control has been chosen. Each of those creatures gets +1/+1 until end of turn for each creature chosen before it.'))).toBe(false);
    expect(fullyAutomated(parsedWith('Choose creatures you control one at a time until each creature you control has been chosen. Each of those creatures gets -1/-1 until end of turn for each creature chosen before it.'))).toBe(false);
  });
  it('render/fold-edhj327.ts: the Equipment of the condition are the Equipment attached, in the same order, each one of the three names', () => {
    const f = parsedWith('If you control Equipment named Example Helm, Example Sword, and Example Shield, create Example Hero, a legendary 4/4 colorless Avatar creature token. Attach those Equipment to it.');
    expect(f.diagnostics.filter((d) => d.level === 'manual')).toEqual([]);
    expect(fullyAutomated(f)).toBe(true);
    expect(fullyAutomated(parsedWith('If you control Equipment named Example Helm, Example Sword, and Example Shield, create Example Hero, a legendary 4/4 colorless Avatar creature token. Attach those Equipment to that creature.'))).toBe(false);
  });
});
