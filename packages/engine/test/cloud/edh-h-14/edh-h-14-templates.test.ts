/**
 * Commander group F, round edh-h-14: the template data of parser/templates/zz-cloud/edh-h-14.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-14-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH14 from '../../../src/parser/templates/zz-cloud/edh-h-14.json';
import review from '../../m5/golden/cards/edh-h-14-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH14 as Template[];
const MECH_COUNT = 5;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh14.extraBlock.upTo': ['Yare'],
  'sta.edhh14.must.lure.filtered': ['Talruum Piper'],
  'rst.edhh14.cast.self.beforeBlockers': ['Rapid Fire'],
  'eff.edhh14.selfDamagesYou.andAttacks': ['Kookus'],
  'sta.edhh14.group.noLongerSnow': ['Melting'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.id === 'rst.edhh14.cast.self.beforeBlockers' ? card('Example Subject', 'Instant', text) :
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-14 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-14.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-14.json');
    expect(files.indexOf('zz-cloud/edh-h-14.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-h-14.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh14.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh14\./);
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

describe('edh-h-14 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-14 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-14 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-14: the renderer changes (render/stat.ts, render/mods.ts, render/fold-edhh14.ts) keep the older wordings and add only the new ones', () => {
  it('CR 615.1a, 603.2 (Ignoble Soldier): a source named by a role of the trigger around the prevention is rendered through that trigger; a role the trigger does not have stays unautomated', () => {
    const ok = compiled('Creature — Human Soldier', 'Whenever ~ becomes blocked, prevent all combat damage that would be dealt by it this turn.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"source":{"is":{"ref":"event","role":"attacker"}}');
    expect(fullyAutomated(compiled('Creature — Human Soldier', 'Whenever ~ becomes blocked, prevent all combat damage that would be dealt by them this turn.'))).toBe(false);
    expect(fullyAutomated(compiled('Enchantment', 'Whenever you gain life, prevent all combat damage that would be dealt by it this turn.'))).toBe(false);
  });
  it('CR 120.3, 508.1d (Kookus): the two sentences give the same program as the joined sentence, and a third instruction after them is still read', () => {
    const joined = compiled('Creature — Djinn', 'At the beginning of your upkeep, ~ deals 2 damage to you and attacks this turn if able.');
    const apart = compiled('Creature — Djinn', 'At the beginning of your upkeep, ~ deals 2 damage to you. ~ attacks this turn if able.');
    expect(fullyAutomated(joined) && fullyAutomated(apart)).toBe(true);
    expect(jsonKey(joined.abilities.map((a) => ({ ...a, text: '' })))).toBe(jsonKey(apart.abilities.map((a) => ({ ...a, text: '' }))));
    expect(fullyAutomated(compiled('Creature — Djinn', 'At the beginning of your upkeep, ~ deals 2 damage to you. ~ attacks this turn if able. You gain 1 life.'))).toBe(true);
    expect(fullyAutomated(compiled('Creature — Djinn', 'At the beginning of your upkeep, ~ deals X damage to you and attacks this turn if able.'))).toBe(false);
  });
  it('CR 509.1c (Talruum Piper): the plain lure keeps its own template; only creatures with one keyword are read by this round (a creature type is the wording of another round)', () => {
    const plain = compiled('Creature — Minotaur', 'All creatures able to block ~ do so.');
    expect(plain.templatesUsed).toContain('sta.must.lure');
    expect(plain.templatesUsed).not.toContain('sta.edhh14.must.lure.filtered');
    expect(compiled('Creature — Minotaur', 'All Walls able to block ~ do so.').templatesUsed).not.toContain('sta.edhh14.must.lure.filtered');
    expect(fullyAutomated(compiled('Creature — Minotaur', 'All creatures with power 2 or less able to block ~ do so.'))).toBe(false);
    const reach = compiled('Creature — Minotaur', 'All creatures with reach able to block ~ do so.');
    expect(JSON.stringify(reach.abilities)).toContain('"subject":{"ref":"each","filter":{"types":["Creature"],"keyword":"reach"}}');
  });
  it('CR 601.3 (Rapid Fire): the same steps as "before combat or during combat before blockers are declared"', () => {
    const short = compiled('Instant', 'Cast ~ only before blockers are declared.\nDraw a card.');
    const long = compiled('Instant', 'Cast ~ only before combat or during combat before blockers are declared.\nDraw a card.');
    expect(fullyAutomated(short) && fullyAutomated(long)).toBe(true);
    expect(jsonKey(short.abilities.map((a) => ({ ...a, text: '' })))).toBe(jsonKey(long.abilities.map((a) => ({ ...a, text: '' }))));
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-14 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-14 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
