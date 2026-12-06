/**
 * Commander group F, round edh-f-35: the template data of parser/templates/zz-cloud/edh-f-35.json (see the file) and the round's parser, renderer and engine changes, tested
 * at the end of this file and in edh-f-35-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhF35 from '../../../src/parser/templates/zz-cloud/edh-f-35.json';
import review from '../../m5/golden/cards/edh-f-35-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhF35 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf35.damage.eachCreatureAndEachPlayer.equalTo': ['Volcanic Eruption'],
  'eff.edhf35.putOnTop.exileSelf.ifCond.insteadReturnThose': ['Once and Future'],
  'eff.edhf35.return.hand.ifSharesCardTypeWithCostExiled': ['Holistic Wisdom'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || t.kind === 'ability' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-f-35 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-f-35.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-f-35.json');
    expect(files.indexOf('zz-cloud/edh-f-35.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-f-35.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhf35.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|kw)\.edhf35\./);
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

describe('edh-f-35 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-f-35 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-f-35 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-f-35 design 6.10 (local index): synthetic examples', () => {
  it('no edh-f-35 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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




// ---- the round's parser, renderer and engine changes --------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const json = (type: string, text: string): string => JSON.stringify(face(type, text).abilities);


describe('edh-f-35 "the rest" of a choice among cards looked at inside a branch (parser/lower/mentions.ts#restInside; CR 701.20e, 608.2c)', () => {
  it('"If C, look at the top three cards of your library, then put one of those cards into your hand and the rest into your graveyard.": the rest is the group less the chosen card, in the branch', () => {
    const j = json('Sorcery', 'Draw a card. If you do, look at the top three cards of your library, then put one of those cards into your hand and the rest into your graveyard.');
    expect(j).toContain('{"op":"move","what":{"ref":"each","filter":{"is":{"ref":"bound","name":"them"},"not":{"is":{"ref":"bound","name":"chosen"}},"zone":"library"}},"to":{"zone":"graveyard"}}');
  });
  it('negative: "the rest" with no choice among a group before it in the branch stays manual', () => {
    expect(fullyAutomated(face('Sorcery', 'Draw a card. If you do, put the rest into your graveyard.'))).toBe(false);
    expect(fullyAutomated(face('Sorcery', 'Draw a card. If you do, look at the top three cards of your library, then put the rest into your graveyard.'))).toBe(false);
  });
});

describe('edh-f-35 a count of what a destroy put into a graveyard (parser/lower/quantities.ts, render/qty.ts#destroyedToYard; CR 701.8a, 614.6, 608.2h)', () => {
  it('"the number of artifacts they controlled that were put into a graveyard this way" after a destroy: resultCount with `to: graveyard`', () => {
    const j = json('Sorcery', 'Destroy two target artifacts. ~ deals damage to each player equal to the number of artifacts they controlled that were put into a graveyard this way.');
    expect(j).toContain('"amount":{"q":"resultCount","step":"destroy","which":{"types":["Artifact"],"controller":{"ref":"iterating"}},"to":"graveyard"}');
  });
  it('"destroyed this way" keeps its reading (no `to`), and a mill keeps "put into a graveyard this way" for itself', () => {
    expect(json('Sorcery', 'Destroy two target artifacts. ~ deals damage to each player equal to the number of artifacts they controlled that were destroyed this way.')).not.toContain('"to":"graveyard"}');
    expect(json('Sorcery', 'Mill three cards. You gain life equal to the number of creature cards put into your graveyard this way.')).toContain('"op":"mill"');
  });
  it('negative: with a destroy AND a move into a graveyard before it the count stays as it was read before (the move), never the destroy', () => {
    const j = json('Sorcery', 'Destroy target artifact. Mill three cards. You gain life equal to the number of artifact cards put into a graveyard this way.');
    expect(j).not.toContain('"to":"graveyard"}');
  });
});

describe('edh-f-35 template eff.edhf35.putOnTop.exileSelf.ifCond.insteadReturnThose (parser/lower/join-edhf35.ts, render/fold-edhf35.ts; CR 608.2c, 614.15)', () => {
  const BASE = 'Return target creature card from your graveyard to your hand. Put up to one other target card from your graveyard on top of your library. Exile ~.';
  it('the three sentences are one reading: the second target goes on top unless the condition holds, then to your hand', () => {
    const j = json('Instant', `${BASE} If you control a Forest, instead return those cards to your hand and exile ~.`);
    expect(j).toContain('"then":[{"op":"move","what":{"ref":"target","id":"t1"},"to":{"zone":"hand"}}]');
    expect(j).toContain('{"op":"move","what":{"ref":"self"},"to":{"zone":"exile"}}');
  });
  it('near misses stay manual or differ: without "instead", without the exile, another destination', () => {
    const base = json('Instant', `${BASE} If you control a Forest, instead return those cards to your hand and exile ~.`);
    for (const t of [`${BASE} If you control a Forest, return those cards to your hand and exile ~.`, `${BASE} If you control a Forest, instead return those cards to your hand.`,
      `${BASE} If you control a Forest, instead return those cards to the battlefield and exile ~.`]) {
      expect(fullyAutomated(face('Instant', t)) && json('Instant', t) === base, t).toBe(false);
    }
  });
});

describe('edh-f-35 review: the readings are refused where their words would not be true', () => {
  it('Holistic Wisdom\'s template needs a cost that exiled exactly one card and a target card in a graveyard', () => {
    for (const [type, t] of [['Sorcery', 'Exile target card from an opponent\'s graveyard. Return target card from your graveyard to your hand if it shares a card type with the card exiled this way.'],
      ['Enchantment', '{0}, Exile a card from your hand: Return target creature to your hand if it shares a card type with the card exiled this way.'],
      ['Enchantment', '{0}, Exile two cards from your hand: Return target card from your graveyard to your hand if it shares a card type with the card exiled this way.']] as const) {
      expect(fullyAutomated(face(type, t)), t).toBe(false);
    }
  });
  it('Once and Future\'s template needs the return of another target to your hand right before it', () => {
    for (const first of ['Exile target creature card from your graveyard.', 'Return target card from your graveyard to the battlefield.']) {
      const t = `${first} Put up to one other target card from your graveyard on top of your library. Exile ~. If you control a Forest, instead return those cards to your hand and exile ~.`;
      expect(fullyAutomated(face('Instant', t)), t).toBe(false);
    }
  });
  it('a count "put into a graveyard this way" is not the destroy\'s alone after a sacrifice or a counter', () => {
    for (const t of ['Sacrifice two artifacts. Destroy target artifact. ~ deals damage to target player equal to the number of artifacts put into a graveyard this way.',
      'Counter target spell. Destroy target artifact. Draw a card for each card put into a graveyard this way.']) {
      expect(fullyAutomated(face('Sorcery', t)), t).toBe(false);
    }
  });
});
