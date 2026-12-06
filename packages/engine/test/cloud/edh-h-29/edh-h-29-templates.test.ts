/**
 * Commander group F, third wave, round edh-h-29 (list lanes-2026-11-10c/edh-h-9.txt, second round): the template data of parser/templates/zz-cloud/edh-h-29.json (see the file) and the
 * round's parser, engine and renderer changes. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example
 * does not parse or parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH29 from '../../../src/parser/templates/zz-cloud/edh-h-29.json';
import review from '../../m5/golden/cards/edh-h-29-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH29 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh29.player.gainsControlOfSelf.ifPermanentsEven': ['Chaos Lord'],
  'sta.edhh29.self.attackAsThoughHaste.unlessEnteredThisTurn': ['Chaos Lord'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-h-29 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-29.json, path order: after edh-e-99 and the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-29.json');
    expect(files.indexOf('zz-cloud/edh-h-29.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-h-29.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh29.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhh29\./);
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

describe('edh-h-29 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-29 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-29 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-h-29 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-29 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

describe('edh-h-29 parser changes (no template): "Sacrifice ~ and any number of other <permanents>" (CR 701.21a, 118.3, 601.2b; holes/cost.ts, lower/ability.ts costGroupMentions)', () => {
  const perm = (text: string) => parseCard(card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
  it('the cost is ~ and any number of other permanents of the description; "for each creature sacrificed this way" counts every permanent the cost sacrificed', () => {
    const f = perm('{T}, Sacrifice ~ and any number of other green creatures: You gain 1 life for each creature sacrificed this way.');
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    const j = JSON.stringify(bare(f.abilities));
    expect(j).toContain('{"kind":"sacrifice","filter":{"self":true},"count":1,"self":true},{"kind":"sacrifice","filter":{"other":true,"colors":["G"],"types":["Creature"]},"count":"any"}');
    expect(j).toContain('{"q":"count","of":{"ref":"costSacrificed"}}');
  });
  it('the object itself is counted only when it has the counted card type: a creature that sacrifices artifacts does not count as an artifact (stays manual)', () => {
    const f = parseCard(card('Example Scout', 'Creature — Human', '{T}, Sacrifice ~ and any number of other artifacts: You gain 1 life for each artifact sacrificed this way.', { power: '2', toughness: '2' }), OPTS).faces[0]!;
    expect(fullyAutomated(f)).toBe(false);
  });
  it('near misses stay manual: no "other", a count of another kind of permanent than the cost names', () => {
    for (const t of ['{T}, Sacrifice ~ and any number of green creatures: You gain 1 life for each creature sacrificed this way.', '{T}, Sacrifice ~ and any number of other green creatures: You gain 1 life for each artifact sacrificed this way.']) expect(fullyAutomated(perm(t)), t).toBe(false);
  });
});

describe('edh-h-29 lowering changes (no template): "put a <kind> counter on it or remove one from it. When you remove a counter this way, choose one --" (CR 603.12, 700.2, 122.1; lower/join-edhh29.ts, lower/ability.ts reflexiveHeader and reflexiveModes)', () => {
  const perm = (text: string) => parseCard(card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
  const MODES = '\n• ~ deals 2 damage to any target.\n• You gain 2 life.';
  it('a trigger of the object entering or attacking: the removal is named and the modes are a reflexive trigger in the branch of the removal', () => {
    const f = perm(`Whenever ~ enters or attacks, put a fuse counter on it or remove one from it. When you remove a counter this way, choose one —${MODES}`);
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    const j = JSON.stringify(bare(f.abilities));
    expect(j).toContain('{"op":"removeCounters","from":{"ref":"self"},"kind":"fuse","count":1,"as":"removed"},{"op":"reflexive","when":{"did":"removed","if":{"cond":"compare","left":{"q":"countersRemoved","step":"removed"},"op":">=","right":1}}');
  });
  it('the plain sentence in such a trigger puts the counter on the object itself', () => {
    const f = perm('Whenever ~ enters or attacks, put a fuse counter on it or remove one from it.');
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    expect(JSON.stringify(bare(f.abilities))).toContain('{"op":"putCounters","on":{"ref":"self"},"kind":"fuse","count":1}');
  });
  it('near misses stay manual: the header after another instruction, "When you do" after the choice', () => {
    for (const t of [
      `Whenever ~ enters or attacks, put a fuse counter on it. When you remove a counter this way, choose one —${MODES}`,
      `Whenever ~ enters or attacks, put a fuse counter on it or remove one from it. When you do, choose one —${MODES}`,
    ]) expect(fullyAutomated(perm(t)), t).toBe(false);
  });
  it('the rewrite is for the first instruction only: after a sentence that names a target, "it" is that target, never the object itself', () => {
    const f = perm('Whenever ~ enters or attacks, tap target creature. Put a fuse counter on it or remove one from it.');
    expect(JSON.stringify(bare(f.abilities))).not.toContain('"on":{"ref":"self"}');
  });
  it('a trigger about another creature is not rewritten: "it" stays the creature of the event (CR 603.2)', () => {
    const f = perm('Whenever another creature enters or attacks, put a fuse counter on it or remove one from it.');
    expect(JSON.stringify(bare(f.abilities))).toContain('{"op":"putCounters","on":{"ref":"event","role":"subject"},"kind":"fuse","count":1}');
    expect(JSON.stringify(bare(f.abilities))).not.toContain('"on":{"ref":"self"}');
  });
});
