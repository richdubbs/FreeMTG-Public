/**
 * Commander group E, round edh-e-145: the template data of parser/templates/zz-cloud/edh-e-145.json and the round's parser, lowering and
 * renderer changes (hole readings, anaphora, folds), tested at the end of this file and played in edh-e-145-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to different JSON;
 * near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10), checked
 * against the local index when it is present. CR cites checked against the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE145 from '../../../src/parser/templates/zz-cloud/edh-e-145.json';
import review from '../../m5/golden/cards/edh-e-145-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE145 as Template[];
const MECH_COUNT = 5;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhe145.attach.toAnotherSameController': ['Simic Guildmage'],
  'eff.edhe145.attach.toAnotherOfThatType': ['Enchantment Alteration'],
  'eff.edhe145.attach.toAnotherItCanEnchant': ['Aura Graft'],
  'rid.edhe145.whenItRegenerates': ['Soldevi Sentry'],
  'rid.edhe145.ifItRegenerates': ['Debt of Loyalty'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /^(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-e-145 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-145.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-145.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhe145.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhe145\./);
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

describe('edh-e-145 guard G9 (design 6.8): examples and counter-examples', () => {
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
  const swaps: [RegExp, string][] = [[/\blibrary this turn\b/, 'hand this turn'], [/\bfreerunning\b/, 'prowl'], [/\bthat much\b/, 'twice that much'], [/\breduced by \{2\}/, 'reduced by {1}'], [/\bshuffle the rest\b/, 'put the rest']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-145 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-145 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000);
  }
});


describe('edh-e-145: the hole readings, lowering, renderer and engine changes (one test each)', () => {
  const spell = (text: string) => compiled('Instant', text);
  it('parser/holes/filter.ts + lower/targets.ts (CR 109.4, 115.1, 601.2c; filter marker $sameController): "another target creature with the same controller" is a target controlled by the controller of the target announced just before it; with no earlier target, or other words, it is not read', () => {
    const move = (to: string) => spell(`Move any number of +1/+1 counters from target creature onto ${to}.`);
    expect(fullyAutomated(move('another target creature with the same controller'))).toBe(true);
    expect(JSON.stringify(move('another target creature with the same controller').abilities)).toContain('"controller":{"ref":"controllerOf","object":{"ref":"target","id":"t0"}}');
    expect(JSON.stringify(move('another target creature with the same controller').abilities)).not.toContain('$sameController');
    expect(fullyAutomated(move('another target creature with the same owner'))).toBe(false);
    expect(fullyAutomated(spell('Destroy all creatures with the same controller.'))).toBe(false); // no earlier target: the marker stays unresolved and the lint refuses it
    expect(fullyAutomated(spell('Destroy target creature with the same controller.'))).toBe(false);
  });
  it('parser/holes/filter.ts (CR 303.4, 301.5): "an Aura attached to a permanent" and "attached to a creature or land" are hosts of any permanent / of either kind; "a creature or artifact" is not read', () => {
    const f = (host: string) => spell(`Attach target Aura attached to ${host} to another permanent it can enchant.`);
    expect(fullyAutomated(f('a permanent'))).toBe(true);
    expect(fullyAutomated(f('a creature or land'))).toBe(true);
    expect(fullyAutomated(f('a creature or artifact'))).toBe(false);
  });
  it('render/fold-edhe145.ts + rules/filter.ts (CR 701.3a-b, 303.4a, 109.4; filter auraMovesToSharing): only an Aura moves this way; "another permanent" alone, an Equipment and "of that type" after a creature-or-artifact host are other readings', () => {
    expect(fullyAutomated(spell('Attach target Aura attached to a permanent to another permanent with the same controller.'))).toBe(true);
    expect(JSON.stringify(spell('Attach target Aura attached to a permanent to another permanent with the same controller.').abilities)).toContain('"auraMovesToSharing":{"controller":true}');
    expect(fullyAutomated(spell('Attach target Aura attached to a creature or land to another permanent of that type.'))).toBe(true);
    expect(JSON.stringify(spell('Attach target Aura attached to a creature or land to another permanent of that type.').abilities)).toContain('"cardTypes":["Creature","Land"]');
    expect(fullyAutomated(spell('Attach target Aura attached to a permanent to another permanent.'))).toBe(false);
    expect(fullyAutomated(spell('Attach target Equipment attached to a creature to another permanent with the same controller.'))).toBe(false);
    expect(fullyAutomated(spell('Attach target Aura attached to a creature or artifact to another permanent of that type.'))).toBe(false);
  });
  it('parser (riders) + render/steps-zones.ts + rules/destroy.ts (CR 701.19a, 603.7; op regenerate.then): the rider is the regeneration\'s own triggered ability; after any other step, or without "this way", it is not read', () => {
    const r = (sentence: string) => compiled('Instant', `Regenerate target creature. ${sentence}`);
    expect(fullyAutomated(r('When it regenerates this way, you draw a card.'))).toBe(true);
    expect(JSON.stringify(r('When it regenerates this way, you draw a card.').abilities)).toContain('"op":"regenerate"');
    expect(JSON.stringify(r('You draw a card if it regenerates this way.').abilities)).toContain('"then"');
    expect(fullyAutomated(r('When it regenerates, you draw a card.'))).toBe(false);
    expect(fullyAutomated(compiled('Instant', 'Destroy target creature. When it regenerates this way, you draw a card.'))).toBe(false);
  });
  it('render/qty.ts + render/mods.ts (CR 107.14, 118.12): a change counted by the energy a payment of any amount paid is said "for each {E} paid this way"; a payment of life or mana is not said so', () => {
    const e = (tail: string) => compiled('Sorcery', `Choose target creature. You get {E}{E}, then you may pay any amount of {E}. The creature gets ${tail}.`);
    expect(fullyAutomated(e('-1/-1 until end of turn for each {E} paid this way'))).toBe(true);
    expect(fullyAutomated(e('-1/-1 until end of turn for each {E} paid this way, then draws a card'))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', 'Choose target creature. You may pay any amount of life. The creature gets -1/-1 until end of turn for each {E} paid this way.'))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-145 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-145 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
