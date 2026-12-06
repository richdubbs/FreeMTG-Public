/**
 * Commander group F, third wave, round edh-h-10 (not-full Commander cards, list lanes-2026-11-10c/edh-h-10.txt): the template data of parser/templates/zz-cloud/edh-h-10.json (see the file) and the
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
import edhH10 from '../../../src/parser/templates/zz-cloud/edh-h-10.json';
import review from '../../m5/golden/cards/edh-h-10-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH10 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'sta.edhh10.self.cantAttack.unlessDescribedAlso': ['Scarred Puma'],
  'eff.edhh10.become.subtype.plural': ['Deepwood Elder'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-h-10 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-10.json, path order: after edh-f-9, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-10.json');
    expect(files.indexOf('zz-cloud/edh-h-10.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-10.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh10.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhh10\./);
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

describe('edh-h-10 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-10 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-10 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-h-10 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-10 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

// ---- the round's parser, engine and renderer changes ---------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const json = (type: string, text: string): string => JSON.stringify(face(type, text).abilities);

describe('edh-h-10: "~ can\'t attack unless a <colors / creature types> creature also attacks" (render/stat.ts#describedByColorOrSubtype, statics/hooks.ts#cantActUnlessAlso; CR 508.1c, 506.5)', () => {
  it('the other attacker is described by its colors', () => {
    const f = face('Creature — Cat', "~ can't attack unless a black or green creature also attacks.");
    expect(fullyAutomated(f)).toBe(true);
    expect((f.abilities[0] as unknown as { effects: { unlessAlso: unknown }[] }).effects[0]!.unlessAlso).toEqual({ types: ['Creature'], colors: ['B', 'G'] });
  });
  it('edh-f-3\'s "a creature with greater power" keeps its own template and JSON', () => {
    const f = face('Creature — Giant', "~ can't attack unless a creature with greater power also attacks.");
    expect(fullyAutomated(f)).toBe(true);
    expect(f.templatesUsed).toContain('sta.edhf3.self.cantAttack.unlessGreaterPowerAlso');
    expect(f.templatesUsed).not.toContain('sta.edhh10.self.cantAttack.unlessDescribedAlso');
  });
  it('negatives (fail closed): a controller, a keyword, a card type other than creature, a bare creature, power, a negated color, the block wording and a missing "also" are not automated', () => {
    for (const t of [
      "~ can't attack unless a creature you control also attacks.",
      "~ can't attack unless a black or green creature you control also attacks.",
      "~ can't attack unless a creature with flying also attacks.",
      "~ can't attack unless a black or green permanent also attacks.",
      "~ can't attack unless a creature also attacks.",
      "~ can't attack unless a creature with power 4 or greater also attacks.",
      "~ can't attack unless a nonblack creature also attacks.",
      "~ can't attack unless a black or green artifact creature also attacks.",
      "~ can't block unless a black or green creature also blocks.",
      "~ can't attack unless a black or green creature also blocks.",
      "~ can't attack unless a black or green creature attacks.",
      "~ can't attack unless two black or green creatures also attack.",
    ]) expect(fullyAutomated(face('Creature — Cat', t)), t).toBe(false);
  });
});

describe('edh-h-10 condition: "if you won" inside "whenever you clash" (parser/holes/cond.ts, effects/eval.ts#eventClashWon, render/cond.ts; CR 701.30c, 603.2)', () => {
  const WON = '{"op":"if","cond":{"cond":"eventClashWon"}';
  it('is the result of the clash that triggered the ability, read from the event, never a question to the player', () => {
    const f = face('Enchantment', 'Whenever you clash, you gain 1 life. If you won, draw a card.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain(WON);
    expect(JSON.stringify(f.abilities)).not.toContain('"cond":"ask"');
    expect(ENGINE_CAPABILITIES.has('cond:eventClashWon')).toBe(true);
  });
  it('trg.p2pr3.youClash is stable now (two golden cards in its own round\'s review file)', () => {
    expect(TEMPLATE_SET.find((t) => t.id === 'trg.p2pr3.youClash')?.status).toBe('stable');
  });
  it('negatives: in any other trigger, in a spell, after "whenever you clash and win" or after an opponent\'s clash the words are not automated', () => {
    for (const [type, t] of [
      ['Enchantment', 'Whenever you attack, you gain 1 life. If you won, draw a card.'],
      ['Enchantment', 'Whenever you clash and win, you gain 1 life. If you won, draw a card.'],
      ['Enchantment', 'Whenever you win a coin flip, you gain 1 life. If you won, draw a card.'],
      ['Enchantment', 'Whenever an opponent clashes, you gain 1 life. If you won, draw a card.'],
      ['Sorcery', 'You gain 1 life. If you won, draw a card.'],
      ['Sorcery', 'Flip a coin. If you won, draw a card.'],
      ['Enchantment', 'Whenever you clash, you gain 1 life. If you lost, draw a card.'],
      ['Enchantment', 'Whenever you clash, you gain 1 life. If an opponent won, draw a card.'],
    ] as const) expect(fullyAutomated(face(type, t)) && json(type, t).includes('eventClashWon'), t).toBe(false);
  });
  it('the clash step\'s own "If you win, ..." keeps its reading (parser/lower/clash.ts)', () => {
    const j = json('Sorcery', 'You gain 3 life. Clash with an opponent. If you win, draw a card.');
    expect(j).toContain('"onWin"');
    expect(j).not.toContain('eventClashWon');
  });
  it('a clash names no object (model/lint-roles.ts#SUBJECTLESS_VERBS): "that creature" after a target is that target, and a bare "it" names nothing of the event', () => {
    const f = face('Enchantment', "Whenever you clash, tap target creature an opponent controls. That creature doesn't untap during its controller's next untap step.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).not.toContain('"ref":"event"');
    expect(fullyAutomated(face('Enchantment', 'Whenever you clash, destroy it.'))).toBe(false);
  });
});

describe('edh-h-10: "<lands> become <land type plural> <duration>" (eff.edhh10.become.subtype.plural; CR 305.7, 205.1a)', () => {
  it('X target lands: the number of targets is X, the subtype is set', () => {
    const j = json('Creature — Dryad', '{X}{G}{G}, {T}, Discard a card: X target lands become Forests until end of turn.');
    expect(j).toContain('"mods":[{"layer":4,"subtypes":{"set":["Forest"]}}]');
    expect(j).toContain('"min":{"q":"X"},"max":{"q":"X"}');
  });
  it('the singular wording keeps its template (eff.t13.becomes.subtype)', () => {
    const f = face('Artifact', '{1}, {T}: Target land becomes an Island until end of turn.');
    expect(fullyAutomated(f)).toBe(true);
    expect(f.templatesUsed).toContain('eff.t13.becomes.subtype');
  });
  it('negatives: no duration, "in addition to their other types" and a singular after "become" are not this reading', () => {
    for (const t of ['{T}: Two target lands become Swamps.', '{T}: Two target lands become a Swamp until end of turn.']) expect(fullyAutomated(face('Artifact', t)), t).toBe(false);
    expect(json('Artifact', '{T}: Two target lands become Swamps in addition to their other types until end of turn.')).not.toContain('"set":["Swamp"]');
  });
});

describe('edh-h-10 condition: "{C} wasn\'t spent to cast it" (parser/holes/cond.ts#t51ManaSpent, render/cond.ts; CR 601.2h, 106.1b)', () => {
  const NOT_SPENT = '"interveningIf":{"cond":"not","of":{"cond":"wasCast","spent":{"color":"C","atLeast":1}}}';
  it('is the negation of "{C} was spent to cast it", for the object itself', () => {
    const f = face('Creature — Eldrazi', "When you cast this spell, if {C} wasn't spent to cast it, draw a card.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain(NOT_SPENT);
    expect(fullyAutomated(face('Creature — Beast', "When ~ enters, if {G} wasn't spent to cast it, draw a card."))).toBe(true);
  });
  it('the positive wording and "sacrifice it unless {U} was spent to cast it" keep their readings', () => {
    expect(json('Creature — Eldrazi', 'When you cast this spell, if {C} was spent to cast it, draw a card.')).toContain('"interveningIf":{"cond":"wasCast","spent":{"color":"C","atLeast":1}}');
    expect(fullyAutomated(face('Creature — Bird', 'When ~ enters, sacrifice it unless {U} was spent to cast it.'))).toBe(true);
  });
  it('negatives: two symbols, two kinds of mana and another spell are not read', () => {
    for (const t of ["When ~ enters, if {R}{R} wasn't spent to cast it, draw a card.", "When ~ enters, if {R}{G} wasn't spent to cast it, draw a card.", "Whenever you cast a spell, if {C} wasn't spent to cast that spell, draw a card."]) {
      expect(fullyAutomated(face('Creature — Beast', t)), t).toBe(false);
    }
  });
});
