/**
 * Commander group F, third wave, part 16, round edh-h-16 (2026-11-10): the template data of parser/templates/zz-cloud/edh-h-16.json (see the file) and the round's
 * parser and renderer changes, tested in edh-h-16-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified and no network in this session). The cost reading "Sacrifice two lands and ~" (parser/holes/cost.ts) and the
 * renderer changes are tested at the end of this file.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH16 from '../../../src/parser/templates/zz-cloud/edh-h-16.json';
import review from '../../m5/golden/cards/edh-h-16-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH16 as Template[];
const MECH_COUNT = 5;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh16.unless.pays.forEachOther': ['Fettergeist'],
  'sta.edhh16.self.cantAttackOrBlock.unlessPay.mana': ['Qal Sisma Behemoth'],
  'eff.edhh16.pump.power.forEach.thenDur': ["Ral's Staticaster"],
  'sta.edhh16.players.cantCycle': ['Stabilizer'],
  'eff.edhh16.damage.each.andAdditional.each': ["Kaervek's Hex"],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-h-16 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-16.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-16.json');
    expect(files.indexOf('zz-cloud/edh-h-16.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-16.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh16.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhh16\./);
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

describe('edh-h-16 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-16 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-16 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-h-16 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-16 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

describe('edh-h-16: the cost reading "Sacrifice two lands and ~" (parser/holes/cost.ts#sacrifice; CR 118.3, 602.2b, 701.21a)', () => {
  const costOf = (text: string): unknown => {
    const a = parseCard(card('Example Relic', 'Artifact', text), OPTS).faces[0]!.abilities[0] as { kind: string; cost?: { other?: unknown[] } };
    return a.kind === 'activated' ? a.cost?.other : null;
  };
  const SELF = { kind: 'sacrifice', filter: { self: true }, count: 1, self: true };
  it('a fixed number (two or more) of one description and then the object itself: the same two parts as "Sacrifice ~ and two lands", the object itself first', () => {
    expect(costOf('Sacrifice two lands and ~: Draw a card.')).toEqual([SELF, { kind: 'sacrifice', filter: { types: ['Land'] }, count: 2 }]);
    expect(costOf('Sacrifice three Goblins and ~: Draw a card.')).toEqual([SELF, { kind: 'sacrifice', filter: { subtypes: ['Goblin'] }, count: 3 }]);
    expect(costOf('Sacrifice two lands and ~: Draw a card.')).toEqual(costOf('Sacrifice ~ and two lands: Draw a card.'));
  });
  it('the whole card is automated and passes the render gate with the object said last', () => {
    const f = parseCard(card('Example Relic', 'Artifact', '{T}, Sacrifice two lands and ~: Draw a card.'), OPTS).faces[0]!;
    expect(fullyAutomated(f)).toBe(true);
    expect(f.gate.every((g) => g.ok)).toBe(true);
  });
  it('near misses stay a part the model cannot state (fail closed): one permanent, "other", "you control", "or", a second description after ~', () => {
    for (const t of ['Sacrifice a land and ~: Draw a card.', 'Sacrifice two other lands and ~: Draw a card.', 'Sacrifice two lands you control and ~: Draw a card.', 'Sacrifice two lands or ~: Draw a card.',
      'Sacrifice two lands and ~ and a creature: Draw a card.', 'Sacrifice any number of lands and ~: Draw a card.']) {
      const other = costOf(t) as { kind: string }[] | null | undefined;
      expect(other === null || other === undefined || other.some((x) => x.kind === 'manual') || JSON.stringify(other) !== JSON.stringify([SELF, { kind: 'sacrifice', filter: { types: ['Land'] }, count: 2 }]), t).toBe(true);
      if (t !== 'Sacrifice a land and ~: Draw a card.') expect((other ?? []).some((x) => x.kind === 'manual'), t).toBe(true);
    }
  });
});

describe('edh-h-16: guards of the new readings (fail closed)', () => {
  const face = (type: string, text: string) => parseCard(card('Example Thing', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
  it('"an additional N damage" is read only for two groups of objects with plain numbers: a player group, a target or "X" is not automated by it', () => {
    for (const t of ['~ deals 1 damage to each nonwhite creature and an additional 1 damage to each opponent.', '~ deals 1 damage to target creature and an additional 1 damage to each red creature.',
      '~ deals 1 damage to each nonwhite creature and an additional 1 damage to target red creature.']) {
      expect(face('Sorcery', t).templatesUsed.includes('eff.edhh16.damage.each.andAdditional.each') && fullyAutomated(face('Sorcery', t)), t).toBe(false);
    }
  });
  it('the object\'s own attack-and-block cost is read for a mana cost only, and "its controller pays" of another object stays with the older templates', () => {
    expect(fullyAutomated(face('Creature — Ogre', '~ can\'t attack or block unless you pay 2 life.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Ogre', '~ can\'t attack or block unless you sacrifice a land.'))).toBe(false);
    expect(face('Creature — Ogre', '~ can\'t attack or block unless you pay {1} for each +1/+1 counter on it.').templatesUsed).not.toContain('sta.edhh16.self.cantAttackOrBlock.unlessPay.mana');
  });
  it('"Players can\'t cycle cards" names every player: a ban for one side or for a time is not read by it', () => {
    for (const t of ['Your opponents can\'t cycle cards.', 'You can\'t cycle cards.', 'Players can\'t cycle cards this turn.', 'Players can\'t cycle or discard cards.']) expect(fullyAutomated(face('Artifact', t)), t).toBe(false);
  });
  it('"for each other" keeps the object itself out of the count (other: true), and the older template still reads the count without "other"', () => {
    const a = face('Creature — Spirit', 'At the beginning of your upkeep, sacrifice ~ unless you pay {1} for each other creature you control.');
    expect(a.templatesUsed).toContain('eff.edhh16.unless.pays.forEachOther');
    expect(JSON.stringify(a.abilities)).toContain('"other":true');
    const b = face('Creature — Spirit', 'At the beginning of your upkeep, sacrifice ~ unless you pay {1} for each creature you control.');
    expect(b.templatesUsed).toContain('eff.t14.unless.pays.forEach');
    expect(JSON.stringify(b.abilities)).not.toContain('"other":true');
  });
});
