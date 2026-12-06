/**
 * Commander group F, round edh-h-4 (list lanes-2026-11-10c/edh-h-4.txt): the template data of parser/templates/zz-cloud/edh-h-4.json (see the file) and the round's parser and
 * renderer changes. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses
 * to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings
 * (design 6.10), checked against the local index when it is present. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH4 from '../../../src/parser/templates/zz-cloud/edh-h-4.json';
import review from '../../m5/golden/cards/edh-h-4-review.json';
import r5fxb from '../../m5/golden/cards/cloud-r5-fxb-promoted.json'; // Knowledge Vault's golden entry is the earlier round's, updated
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH4 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh4.move.allExiledWithIt.ownersGraveyard': ['Knowledge Vault'],
  'eff.edhh4.ifKicked.itDeals.anyTarget': ['Magma Burst'],
  'eff.edhh4.prevent.next.thatPermanentOrPlayer': ["Orim's Touch"],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-h-4 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-4.json, path order: after edh-f-9, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-4.json');
    expect(files.indexOf('zz-cloud/edh-h-4.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-4.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh4.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhh4\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(9);
    }
  });
  it('design 6.9: a stable template has its evidence: three or more hand-verified golden cards, or (a recorded deviation) the one card that prints the wording', () => {
    const golden = [...(review as { card: string; verified: string; expect?: string }[]), ...(r5fxb as { card: string; verified: string; expect?: string }[]).filter((g) => g.card === 'Knowledge Vault')];
    expect(golden.find((g) => g.card === 'Knowledge Vault')?.expect).toBe('full');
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

describe('edh-h-4 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-4 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-4 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-h-4 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-4 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

describe('edh-h-4 parser and renderer changes', () => {
  const spell = (text: string) => parseCard(card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
  const EXCESS = '~ deals damage to target creature equal to the number of creatures you control in excess of the number of creatures target opponent controls.';
  it('CR 107.1b, 608.2h (holes/edhh4.ts): "<count> in excess of <count>" is the greater of the two counts minus the second, so never below zero', () => {
    const f = spell(EXCESS);
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    const amount = (f.abilities[0] as unknown as { effect: { steps: { amount: unknown }[] } }).effect.steps[0]!.amount as { q: string; op: string; args: [{ q: string; op: string; args: unknown[] }, unknown] };
    expect([amount.q, amount.op, amount.args[0].q, amount.args[0].op]).toEqual(['math', '-', 'math', 'max']);
    expect(JSON.stringify(amount.args[0].args[1])).toBe(JSON.stringify(amount.args[1]));
    expect(JSON.stringify(amount.args[1])).toContain('"ref":"target"');
    expect(JSON.stringify(amount.args[0].args[0])).toContain('"controller":"you"');
  });
  it('the reading takes two counts of things only: a number, a hand size or a missing second count stays manual', () => {
    for (const t of [
      '~ deals damage to target creature equal to the number of creatures you control in excess of 2.',
      '~ deals damage to target creature equal to the number of creatures you control in excess of the number of cards in your hand.',
      '~ deals damage to target creature equal to the number of creatures you control in excess of.',
      '~ deals damage to target creature equal to 5 in excess of the number of creatures target opponent controls.',
      '~ deals damage to target creature equal to the number of creatures you control in excess the number of creatures target opponent controls.',
    ]) expect(fullyAutomated(spell(t)), t).toBe(false);
  });
  it('the reading does not change a plain count or a "minus" chain (their JSON has no max)', () => {
    for (const t of ['~ deals damage to target creature equal to the number of creatures you control.', '~ deals damage to target creature equal to the number of creatures you control minus 2.']) {
      const f = spell(t);
      expect(fullyAutomated(f), t).toBe(true);
      expect(JSON.stringify(f.abilities)).not.toContain('"op":"max"');
    }
  });
  it('render gate (G6, family dig-hand-comma-and-exile-rest): the list wording and the two-sentence wording of the same dig give the same JSON', () => {
    const a = parseCard(card('Example Relic', 'Artifact', '{3}: Look at the top six cards of your library, put one of them into your hand, and exile the rest.'), OPTS).faces[0]!;
    const b = parseCard(card('Example Relic', 'Artifact', '{3}: Look at the top six cards of your library. Put one of them into your hand and exile the rest.'), OPTS).faces[0]!;
    expect(fullyAutomated(a) && fullyAutomated(b)).toBe(true);
    expect(jsonKey(a.abilities)).toBe(jsonKey(b.abilities));
  });
  it('CR 702.33a, 120.3 (eff.edhh4.ifKicked.itDeals.anyTarget): "it" after "If ~ was kicked," is the spell, never the first target', () => {
    const f = spell('Kicker {7}\n~ deals 2 damage to target creature. If ~ was kicked, it deals 2 damage to another target.');
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    const steps = (f.abilities[1] as unknown as { effect: { steps: { op: string; then?: { source: unknown }[] }[] } }).effect.steps;
    expect(steps[1]!.then![0]!.source).toEqual({ ref: 'self' });
  });
  it('CR 615.1a, 608.2c (eff.edhh4.prevent.next.thatPermanentOrPlayer): "that permanent or player" is the one any-target of the ability; with no such target it is not automated', () => {
    const f = spell('Kicker {7}\nPrevent the next 1 damage that would be dealt to any target this turn. If ~ was kicked, prevent the next 5 damage that would be dealt to that permanent or player this turn instead.');
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    expect(JSON.stringify(f.abilities[1])).not.toContain('"bound"');
    for (const t of [
      'Prevent the next 5 damage that would be dealt to that permanent or player this turn.',
      'Draw a card. Prevent the next 5 damage that would be dealt to that permanent or player this turn.',
      'Kicker {7}\nPrevent the next 1 damage that would be dealt to target creature this turn. If ~ was kicked, prevent the next 5 damage that would be dealt to that permanent or player this turn instead.',
    ]) expect(fullyAutomated(spell(t)), t).toBe(false);
  });
});
