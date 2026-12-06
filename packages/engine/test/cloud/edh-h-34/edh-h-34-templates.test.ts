/**
 * Commander group F, round edh-h-34: the template data of parser/templates/zz-cloud/edh-h-34.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-34-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH34 from '../../../src/parser/templates/zz-cloud/edh-h-34.json';
import review from '../../m5/golden/cards/edh-h-34-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH34 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'rep.edhh34.escapes.choiceOfTwoCounters': ['Tizerus Charger'],
  'rep.edhh34.eachDamageToSelf.removeCounter.prevent': ['Rock Hydra'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-34 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-34.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-34.json');
    expect(files.indexOf('zz-cloud/edh-h-34.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-h-34.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh34.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh34\./);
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

describe('edh-h-34 guard G9 (design 6.8): examples and counter-examples', () => {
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
  const swaps: [RegExp, string][] = [[/\bthat much\b/, 'twice that much'], [/\bnext 3\b/, 'next 4'], [/\bunblocked\b/, 'blocked'], [/\bshuffle the rest\b/, 'put the rest']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-h-34 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-34 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-34: the parser and renderer changes (parser/cleave.ts, parser/parse.ts, parser/holes/misc.ts, render/mods.ts, render/stat.ts)', () => {
  const instant = (text: string, cost = '{R}') => parseCard({ name: 'Example Plan', layout: 'normal', mana_cost: cost, type_line: 'Instant', oracle_text: text, colors: ['R'] } as never, OPTS);
  it('CR 702.148a, 107.3a, 107.3c (Lantern Flare): a cleave cost with X is announced; the bracketed "X is ..." sentence defines X for the uncleaved reading only', () => {
    const r = instant('Cleave {X}{R}\nExample Plan deals X damage to target creature and you gain X life. [X is the number of artifacts you control.]');
    const spell = r.faces[0]!.abilities.find((a) => a.kind === 'spell')! as { text: string; effect: unknown; cleave?: unknown };
    expect(fullyAutomated(r.faces[0]!)).toBe(true);
    expect(spell.text).toBe('~ deals X damage to target creature and you gain X life. [X is the number of artifacts you control.]');
    expect(JSON.stringify(spell.effect)).toContain('"amount":{"q":"count","of":{"ref":"each","filter":{"types":["Artifact"],"controller":"you"}}}');
    expect(JSON.stringify(spell.effect)).not.toContain('"q":"X"');
    expect(JSON.stringify(spell.cleave)).toContain('"amount":{"q":"X"}');
    // the ledger tiles the printed text: every entry lies inside it and the last one ends where the text ends
    const printed = 'Cleave {X}{R}\nExample Plan deals X damage to target creature and you gain X life. [X is the number of artifacts you control.]';
    const ledger = r.faces[0]!.ledger;
    expect(ledger[ledger.length - 1]!.range[1]).toBe(printed.length);
    for (const e of ledger) expect(e.range[0] <= e.range[1] && e.range[1] <= printed.length).toBe(true);
  });
  it('a cleave cost without X leaves an X of the text undefined (negative, CR 107.3): not automated', () => {
    const r = instant('Cleave {2}{R}\nExample Plan deals X damage to target [nonartifact] creature.');
    expect(fullyAutomated(r.faces[0]!)).toBe(false);
  });
  it('a bracketed "X is" sentence that follows no sentence (negative): the brackets keep their printed words', () => {
    const r = instant('Cleave {X}{R}\n[X is the number of artifacts you control.] Example Plan deals X damage to target creature.');
    expect(fullyAutomated(r.faces[0]!)).toBe(false);
  });
  it('the older cleave cards read as before: a bracketed word inside a sentence', () => {
    const r = instant('Cleave {3}{R}\nExample Plan deals 3 damage to target [attacking] creature.', '{R}');
    const spell = r.faces[0]!.abilities.find((a) => a.kind === 'spell')! as { text: string; cleave?: unknown };
    expect(fullyAutomated(r.faces[0]!)).toBe(true);
    expect(spell.text).toBe('~ deals 3 damage to target [attacking] creature.');
    expect(spell.cleave).toBeDefined();
  });
  it('CR 702.47a, 118.3 (Roar of Jukai): "An opponent gains N life" is a splice cost; an activated ability\'s cost never reads it (negative)', () => {
    const ok = compiled('Instant — Arcane', 'You gain 2 life.\nSplice onto Arcane—An opponent gains 4 life.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"cost":{"other":[{"kind":"opponentGainsLife","amount":4}]}');
    expect(fullyAutomated(compiled('Artifact', 'An opponent gains 4 life: Draw a card.'))).toBe(false);
    expect(fullyAutomated(compiled('Instant — Arcane', 'You gain 2 life.\nSplice onto Arcane—An opponent gains X life.'))).toBe(false);
    expect(fullyAutomated(compiled('Instant — Arcane', 'You gain 2 life.\nSplice onto Arcane—Each opponent gains 4 life.'))).toBe(false);
  });
  it('CR 707.9b, 201.5 (Hulkling, Young Avenger): the clauses of a copy exception with a kept name may name the card itself, only when the card itself becomes the copy', () => {
    const self = compiled('Legendary Creature — Shapeshifter', "Whenever you cast a noncreature spell, ~ becomes a copy of up to one other target creature until end of turn, except ~'s name is ~, ~ is 3/3, and ~ has reach and this ability.");
    expect(fullyAutomated(self)).toBe(true);
    expect(JSON.stringify(self.abilities)).toContain('"except":[{"retain":["name"]},{"layer":"7b","power":3,"toughness":3},{"layer":6,"add":[{"kind":"keyword","keyword":"reach","text":"reach"}]},{"thisAbility":true}]');
    const it = compiled('Legendary Creature — Shapeshifter', "Whenever you cast a noncreature spell, ~ becomes a copy of up to one other target creature until end of turn, except its name is ~, it's 3/3, and it has reach and this ability.");
    expect(jsonKey(it.abilities.map((a) => ({ ...a, text: '' })))).toBe(jsonKey(self.abilities.map((a) => ({ ...a, text: '' }))));
    // another object that becomes the copy is never "~" (negative)
    expect(fullyAutomated(compiled('Legendary Creature — Shapeshifter', "Whenever you cast a noncreature spell, target creature you control becomes a copy of up to one other target creature until end of turn, except ~'s name is ~, ~ is 3/3, and ~ has reach and this ability."))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-34 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-34 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
