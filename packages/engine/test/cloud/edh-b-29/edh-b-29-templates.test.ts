/**
 * Commander group B, round edh-b-29 (EDHREC ranks 10,001-30,000, the hard remainder): the template data of parser/templates/zz-cloud/edh-b-29.json (see the file) and the
 * round's parser and renderer changes, tested at the end of this file and in edh-b-29-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhB29 from '../../../src/parser/templates/zz-cloud/edh-b-29.json';
import review from '../../m5/golden/cards/edh-b-29-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhB29 as Template[];
const MECH_COUNT = 6;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhb29.pump.forEachSupertypeCardTypeSubtype': ['Embiggen'],
  'sta.edhb29.controlsMore.cantCast.sameIsTrueForArtifactsAndEnchantments': ['Ward of Bones'],
  'sta.edhb29.controlsMore.cantPlayLands': ['Ward of Bones'],
  'sta.edhb29.each.pump.forEachPointOfBushido': ['Takeno, Samurai General'],
  'sta.edhb29.players.cantCast.filter': ['Cornered Market'],
  'sta.edhb29.players.cantPlay.lands.filter': ['Cornered Market'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-29 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-29.json, path order: after edh-b-2, before edh-b-3) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-29.json');
    expect(files.indexOf('zz-cloud/edh-b-29.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-2.json'));
    expect(files.indexOf('zz-cloud/edh-b-29.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-3.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb29.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhb29\./);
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

describe('edh-b-29 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-b-29 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-29 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-b-29 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-29 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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




// ---- the round's parser, renderer and engine changes ----------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const level = (type: string, text: string): string => compileCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {})).automation.level;

describe('edh-b-29 quantity "the number of untapped lands <player> controlled at the beginning of this turn" (parser/holes/edhb29.ts, render/qty.ts; CR 500.1, 110.5)', () => {
  it('"they" is the player of the trigger, "you" the controller', () => {
    const f = face('Enchantment', "At the beginning of each player's upkeep, ~ deals X damage to that player, where X is the number of untapped lands they controlled at the beginning of this turn.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"q":"untappedLandsAtTurnStart"');
    const g = face('Enchantment', 'At the beginning of your upkeep, you gain X life, where X is the number of untapped lands you controlled at the beginning of this turn.');
    expect(JSON.stringify(g.abilities)).toContain('{"q":"untappedLandsAtTurnStart","of":{"ref":"you"}}');
  });
  it('"they" with no player before it, and another moment, are not read (the negative cases)', () => {
    expect(level('Sorcery', 'You gain X life, where X is the number of untapped lands they controlled at the beginning of this turn.')).not.toBe('full');
    expect(level('Enchantment', 'At the beginning of your upkeep, you gain X life, where X is the number of untapped lands you controlled at the beginning of the game.')).not.toBe('full');
  });
});

describe('edh-b-29 trigger "a <permanent> is championed with ~" (parser/holes/event.ts, render/evt.ts, effects/handlers/pay.ts; CR 702.72c)', () => {
  it('reads the championed permanent and this permanent, and functions on the battlefield', () => {
    const f = face('Creature — Faerie Wizard', 'Champion a Faerie\nWhen a Faerie is championed with ~, draw a card.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('{"ev":"action","verb":"champion","object":{"self":true},"championed":{"subtypes":["Faerie"]}}');
    expect(ENGINE_CAPABILITIES.has('feature:ev.action.champion')).toBe(true);
  });
  it('"~ is championed with ~" and "is championed" alone are not read (the negative cases)', () => {
    expect(level('Creature — Faerie Wizard', 'When ~ is championed with ~, draw a card.')).not.toBe('full');
    expect(level('Creature — Faerie Wizard', 'When a Faerie is championed, draw a card.')).not.toBe('full');
  });
});

describe('edh-b-29 a ban on playing described lands (render/stat.ts; CR 305.1)', () => {
  it('a description that is not of lands is not this ban (the negative case)', () => {
    expect(level('Enchantment', "Players can't play creature cards.")).not.toBe('full');
    expect(level('Enchantment', "Players can't play cards with the same name as a nontoken artifact.")).not.toBe('full');
  });
});

describe('edh-b-29 review: "the same is true for artifacts and enchantments" (render/stat.ts#controlsMoreCantCastSameIsTrue)', () => {
  it('only after a ban on the spells of the one card type counted; another first ban has no "same" (the negative cases)', () => {
    expect(level('Enchantment', "Each opponent who controls more creatures than you can't cast creature spells. The same is true for artifacts and enchantments.")).toBe('full');
    expect(level('Enchantment', "Each opponent who controls more creatures than you can't cast noncreature spells. The same is true for artifacts and enchantments.")).not.toBe('full');
    expect(level('Enchantment', "Each opponent who controls more creatures than you can't cast spells. The same is true for artifacts and enchantments.")).not.toBe('full');
    expect(level('Enchantment', "Each opponent who controls more creatures than you can't cast creature spells with flash. The same is true for artifacts and enchantments.")).not.toBe('full');
  });
  it('a land ban for every player described by what only a permanent has is not read (the negative cases)', () => {
    expect(level('Enchantment', "Players can't play lands you control.")).not.toBe('full');
    expect(level('Enchantment', "Players can't play lands that entered the battlefield this turn.")).not.toBe('full');
  });
});

describe('edh-b-29 folds and quantities: only the exact shapes', () => {
  it('"for each supertype and subtype it has" (two of the three) is not the idiom (the negative case)', () => {
    expect(level('Instant', 'Until end of turn, target creature gets +1/+1 for each supertype and subtype it has.')).not.toBe('full');
  });
  it('the points of another keyword are not read (the negative case)', () => {
    expect(level('Creature — Fox', 'Each other Fox creature you control gets +1/+1 for each point of rampage it has.')).not.toBe('full');
  });
  it('the new quantity and reference forms are engine capabilities', () => {
    for (const c of ['q:keywordAmount', 'q:untappedLandsAtTurnStart', 'feature:q.distinct.typeWords']) expect(ENGINE_CAPABILITIES.has(c), c).toBe(true);
  });
});
