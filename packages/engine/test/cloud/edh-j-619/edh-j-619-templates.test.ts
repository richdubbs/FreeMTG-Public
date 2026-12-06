/**
 * Commander replacement worker, round edh-j-619: the template data of parser/templates/zz-cloud/edh-j-619.json and the round's parser, lowering, renderer and engine changes.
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
import edhJ619 from '../../../src/parser/templates/zz-cloud/edh-j-619.json';
import review from '../../m5/golden/cards/edh-j-619-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhJ619 as Template[];
/** design 6.9 deviation ("Narrow wordings"): the wording is printed by one card each. */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'rst.edhj619.cast.self.combatYourTurnBeforeBlockers': ['Melee'],
  'eff.edhj619.whenever.event.thisCombat': ['Melee'],
  'eff.edhj619.swapBlocks.blockers': ["Sorrow's Path"],
  'eff.edhj619.swapBlocks.attackers': ['General Jarkeld'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const parsedWith = (text: string) => parseCard(/^(When|Whenever|At the beginning)/.test(text) ? card('Example Relic', 'Enchantment', text) : /\{T\}:/.test(text) ? card('Example Warden', 'Creature — Human', text) : card('Example Subject', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-j-619 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler (path order: after edh-j-55.json, before edh-j-7.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-619.json');
    expect(files.indexOf('zz-cloud/edh-j-619.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-j-55.json'));
    expect(files.indexOf('zz-cloud/edh-j-619.json')).toBeLessThan(files.indexOf('zz-cloud/edh-j-7.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has examples and counter-examples, a status, and is of version 619; ids are *.edhj619.*', () => {
    expect(MECH.length).toBe(4);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhj619\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(1);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(619);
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

describe('edh-j-619 guard G9 (design 6.8): examples and counter-examples', () => {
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
  const swaps: [RegExp, string][] = [[/\bany\b/, 'no'], [/\bthey control\b/, "they don't control"], [/\bthat damage\b/, 'half that damage'], [/\bunblocked\b/, 'blocked']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-j-619 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-j-619 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-j-619 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-619 line of an example or counter-example is a line of a real card', () => {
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


describe('edh-j-619 renderer, lowering, parser and engine changes (one test each)', () => {
  it('render/stat.ts#CAST_SELF_ONLY_TURN (CR 506.1, 509.1): "during combat on your turn before blockers are declared" is said only for exactly those steps of its caster\'s turn', () => {
    const ok = parsedWith('Cast ~ only during combat on your turn before blockers are declared.\nTarget creature gets +2/+0 until end of turn.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(fullyAutomated(parsedWith('Cast ~ only during combat on your turn before blockers are declared by an opponent.\nTarget creature gets +2/+0 until end of turn.'))).toBe(false);
  });
  it('parser/lower/join-edhj619.ts (CR 509.1h): the three sentences of the blocker swap are one instruction only in exactly that run', () => {
    const t = '{T}: Choose two target blocking creatures controlled by the same opponent. If each of those creatures could block all creatures that the other is blocking, remove both of them from combat. Each one then blocks all creatures the other was blocking.';
    expect(fullyAutomated(parsedWith(t))).toBe(true);
    expect(jsonKey(parsedWith(t).abilities)).toContain('"op":"swapBlocks"');
    expect(fullyAutomated(parsedWith(t.replace('Each one then blocks all creatures the other was blocking.', 'Each one then blocks all creatures.')))).toBe(false);
    expect(fullyAutomated(parsedWith(t.replace('Choose two target blocking creatures', 'Choose two target attacking creatures')))).toBe(false);
  });
  it('effects/handlers/edh-j-619.ts: the swap step is a registered capability and its schema is generated', () => {
    expect(ENGINE_CAPABILITIES.has('op:swapBlocks')).toBe(true);
  });
});
