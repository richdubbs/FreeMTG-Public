/**
 * edh-e-123 (Commander group E, unclaimed cards of edh-e-100/102/103): the template data of parser/templates/zz-cloud/edh-e-123.json (see the file) and the round's parser, lowering,
 * engine and renderer changes, tested at the end of this file and in edh-e-123-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE123 from '../../../src/parser/templates/zz-cloud/edh-e-123.json';
import review from '../../m5/golden/cards/edh-e-123-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE123 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the card of the EDHREC top 30,000 that prints the wording and is full (each wording is printed on that one card; owner's)
  'eff.edhe123.mayExileSelf.thenExileTarget.timeCounters.gainSuspend': ['Sinister Concierge'],
  'eff.edhe123.castSpell.exileWithTimeCountersAsItResolves.gainSuspend': ['Gandalf of the Secret Fire'],
  'eff.edhe123.drawThenEachExileHandCard.timeCountersEqualMv.gainSuspend': ['The Wedding of River Song'],
  'eff.edhe123.cast.anyNumber.linkedExiled.totalMv.free': ['Rod of Absorption'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /^[+\u2212-]\d+:/.test(text) || /loyalty counter/.test(text) ? card('Example Sage', 'Legendary Planeswalker — Example', text, { loyalty: '4' }) :
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-e-123 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-123.json, path order: after edh-e-12, before edh-e-13) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-123.json');
    expect(files.indexOf('zz-cloud/edh-e-123.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-12.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhe123.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhe123\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(123);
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

describe('edh-e-123 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\bthree time counters\b/, 'three charge counters'], [/\bgains suspend\b/, 'gains flying'], [/\bgain suspend\b/, 'gain flying'], [/\bequal to its mana value\b/, 'equal to its power'],
    [/\bnonland card\b/, 'creature card'], [/\btarget opponent\b/, 'each opponent'], [/\bX or less\b/, 'X or greater'], [/\bexiled with\b/, 'exiled by'], [/\bfrom your hand\b/, 'from your graveyard'],
  ];

  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-123 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-123 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?[.,]?$/.test(words[i + 1] ?? '')) return; // an invented word before "counter" is a counter kind (CR 122.1): any word names one
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000); // like the other rounds' G2 guards: one parse per word of each example
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-123 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-123 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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





describe('edh-e-123 parser, lowering and renderer changes (one test each)', () => {
  const face = (name: string, type: string, text: string, pt?: [string, string]) => parseCard(card(name, type, text, pt ? { power: pt[0], toughness: pt[1] } : {}), OPTS).faces[0]!;
  it('lower/join-edhe123.ts (CR 702.62a-b): the sentence about the cards "exiled this way" is read only with the two sentences before it; alone, or with another last sentence, the ability is not automated (fail closed)', () => {
    const base = "When this creature dies, you may exile it and put three time counters on it. If you do, exile up to one target creature and put three time counters on it.";
    expect(fullyAutomated(face('Example Imp', 'Creature — Imp', `${base} Each card exiled this way that doesn't have suspend gains suspend.`, ['1', '1']))).toBe(true);
    expect(fullyAutomated(face('Example Imp', 'Creature — Imp', `${base} Each card exiled this way that doesn't have suspend gains haste.`, ['1', '1']))).toBe(false);
    expect(fullyAutomated(face('Example Imp', 'Creature — Imp', "Each card exiled this way that doesn't have suspend gains suspend.", ['1', '1']))).toBe(false);
  });
  it('render/steps-lasting.ts (CR 614.1a, 122.1): the replacement that exiles the spell with time counters is said with the count, and with a counter of another kind or one counter it keeps the earlier wording', () => {
    const one = face('Example Mage', 'Creature — Wizard', 'Whenever you cast an instant spell, exile that card with a moon counter on it instead of putting it into your graveyard as it resolves.', ['2', '2']);
    expect(fullyAutomated(one)).toBe(true);
    expect(JSON.stringify(one.abilities)).toContain('"kind":"moon"');
    const time = face('Example Mage', 'Creature — Wizard', "Whenever you cast an instant spell, exile that card with two time counters on it instead of putting it into your graveyard as it resolves. Then if the exiled card doesn't have suspend, it gains suspend.", ['2', '2']);
    expect(fullyAutomated(time)).toBe(true);
    expect(JSON.stringify(time.abilities)).toContain('"kind":"time"');
  });
  it('render/fold-edhe123.ts (CR 607.2a, 202.3): the free cast under a total mana value reads only the nonland cards the source exiled; "greater", a missing "without paying" or another total are refused', () => {
    expect(fullyAutomated(face('Example Rod', 'Artifact', 'Whenever a player casts a sorcery spell, exile it instead of putting it into a graveyard as it resolves.\n{X}, {T}: You may cast any number of spells from among cards exiled with this artifact with total mana value X or less without paying their mana costs.'))).toBe(true);
    expect(fullyAutomated(face('Example Rod', 'Artifact', 'Whenever a player casts a sorcery spell, exile it instead of putting it into a graveyard as it resolves.\n{X}, {T}: You may cast any number of spells from among cards exiled with this artifact with total mana value X or less.'))).toBe(false);
    expect(fullyAutomated(face('Example Rod', 'Artifact', 'Whenever a player casts a sorcery spell, exile it instead of putting it into a graveyard as it resolves.\n{X}, {T}: You may cast any number of spells from among cards exiled with this artifact with total power X or less without paying their mana costs.'))).toBe(false);
  });
});
