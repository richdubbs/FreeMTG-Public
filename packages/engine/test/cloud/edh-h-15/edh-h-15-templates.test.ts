/**
 * Commander group F, round edh-h-15 (list edh-h-15): the template data of parser/templates/zz-cloud/edh-h-15.json (see the file) and the round's parser, renderer and engine changes, tested
 * at the end of this file and in edh-h-15-scenarios.test.ts.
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
import edhH15 from '../../../src/parser/templates/zz-cloud/edh-h-15.json';
import review from '../../m5/golden/cards/edh-h-15-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH15 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh15.becomes.sized.subtype.creature.inAddition.dur': ['Still Life'],
  'eff.edhh15.basePT.become.equal.ptOf': ['Halfdane'],
  'sta.edhh15.noUntap.ifAttackedControllersLastTurn': ['Tangle Kelp'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-h-15 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-15.json, path order: after edh-f-9, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-15.json');
    expect(files.indexOf('zz-cloud/edh-h-15.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-15.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh15.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhh15\./);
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

describe('edh-h-15 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-15 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-15 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-h-15 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-15 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

describe('edh-h-15 renderer: "each A, B, and C creature" (render/np.ts, family each-creature-types-and; CR 205.3m)', () => {
  it('after "each", one creature of any of several creature types is read with "and" as with "or": the same filter', () => {
    const and = 'Each Elf, Goblin, and Wizard creature you control has flying.';
    const or = 'Each Elf, Goblin, or Wizard creature you control has flying.';
    expect(fullyAutomated(face('Enchantment', and))).toBe(true);
    expect(json('Enchantment', and).replaceAll(and, '')).toBe(json('Enchantment', or).replaceAll(or, ''));
    expect(json('Enchantment', and)).toContain('"subtypes":["Elf","Goblin","Wizard"]');
  });
  it('near misses stay manual or differ: no "creature" after a list that is not all creature types, another group', () => {
    const and = json('Enchantment', 'Each Elf, Goblin, and Wizard creature you control has flying.');
    for (const t of ['Each Elf, Goblin, and Wizard creature your opponents control has flying.', 'Each Elf, Goblin, and Wizard you control has flying.', 'Each Elf, Goblin, and Wizard creature you control has trample.']) {
      expect(fullyAutomated(face('Enchantment', t)) && json('Enchantment', t).replaceAll(t, '') === and.replaceAll('Each Elf, Goblin, and Wizard creature you control has flying.', ''), t).toBe(false);
    }
  });
});

describe('edh-h-15 durations (parser/holes/dur.ts, render/dur.ts, core/durations.ts; CR 611.2a, 500.5, 500.6)', () => {
  const lead = '{2}: Target creature gets +1/+1 ';
  it('"until the beginning of your next upkeep" is "until your next upkeep" (untilNextStep): the same JSON', () => {
    const a = `${lead}until the beginning of your next upkeep.`;
    const b = `${lead}until your next upkeep.`;
    expect(fullyAutomated(face('Artifact', a))).toBe(true);
    expect(json('Artifact', a).replaceAll(a, '')).toBe(json('Artifact', b).replaceAll(b, ''));
    expect(json('Artifact', a)).toContain('"duration":{"d":"untilNextStep","step":"upkeep","whose":"you"}');
  });
  it('"until the end of your next upkeep" is the new duration endOfNextStep (capability dur:endOfNextStep), also for the draw step and the end step', () => {
    expect(ENGINE_CAPABILITIES.has('dur:endOfNextStep')).toBe(true);
    for (const [words, step] of [['upkeep', 'upkeep'], ['draw step', 'draw'], ['end step', 'end']] as const) {
      const t = `${lead}until the end of your next ${words}.`;
      expect(fullyAutomated(face('Artifact', t)), t).toBe(true);
      expect(json('Artifact', t), t).toContain(`"duration":{"d":"endOfNextStep","step":"${step}","whose":"you"}`);
    }
  });
  it('near misses stay manual: the end of a next untap step, combat or main phase, and "the end of the next upkeep" (no player)', () => {
    for (const w of ['until the end of your next untap step', 'until the end of your next combat', 'until the end of your next precombat main phase', 'until the end of the next upkeep', 'until the end of your upkeep']) {
      expect(fullyAutomated(face('Artifact', `${lead}${w}.`)), w).toBe(false);
    }
  });
  it('"until the end of your next turn" is still its own duration (endOfNextTurn)', () => {
    expect(json('Artifact', `${lead}until the end of your next turn.`)).toContain('"d":"endOfNextTurn"');
  });
});

describe('edh-h-15 template sta.edhh15.noUntap.ifAttackedControllersLastTurn (statics/hooks.ts#verdict, model/cap-walk.ts; CR 502.3, 500.1)', () => {
  const tail = "doesn't untap during its controller's untap step if it attacked during its controller's last turn.";
  it('one permanent (the object itself, or what it is attached to): a restriction read for the permanent asked about (capability feature:restrict.relativeToSubject.untapAfterAttack)', () => {
    expect(ENGINE_CAPABILITIES.has('feature:restrict.relativeToSubject.untapAfterAttack')).toBe(true);
    const j = json('Enchantment — Aura', `Enchant creature\nEnchanted creature ${tail}`);
    expect(j).toContain('"subject":{"ref":"attachedTo"},"mode":"cant","action":"untapDuringUntapStep","relativeToSubject":true,"when":{"cond":"happened","event":{"ev":"attacks","attacker":{"self":true}},"scope":"yourLastTurn"}');
    expect(fullyAutomated(face('Enchantment — Aura', `Enchant creature\nEnchanted creature ${tail}`))).toBe(true);
  });
  it('fails closed: a target, a group, another condition or "your" untap step with "its controller\'s" last turn', () => {
    for (const t of [`Target creature ${tail}`, `Each creature ${tail}`, `Creatures your opponents control ${tail}`,
      "~ doesn't untap during its controller's untap step if it blocked during its controller's last turn.",
      "~ doesn't untap during its controller's untap step if it attacked during an opponent's last turn.",
      "~ doesn't untap during its controller's untap step if a creature attacked during its controller's last turn."]) {
      expect(fullyAutomated(face('Creature — Crab', t)), t).toBe(false);
    }
  });
  it('the older wording "~ doesn\'t untap during your untap step if it attacked during your last turn" keeps its own JSON (no relativeToSubject)', () => {
    const j = json('Creature — Crab', "~ doesn't untap during your untap step if it attacked during your last turn.");
    expect(j).toContain('"action":"untapDuringUntapStep"');
    expect(j).not.toContain('relativeToSubject');
  });
});

describe('edh-h-15 template eff.edhh15.basePT.become.equal.ptOf (render/mods.ts, family base-pt-equal-to-pt-of-object; CR 613.4b, 608.2h)', () => {
  it('"the power and toughness of <object>" gives the JSON of "<object>\'s power and toughness"', () => {
    const a = "When ~ enters, ~'s base power and toughness become equal to the power and toughness of target creature an opponent controls until end of turn.";
    const b = "When ~ enters, ~'s base power and toughness become equal to target creature an opponent controls' power and toughness until end of turn.";
    expect(fullyAutomated(face('Creature — Shapeshifter', a))).toBe(true);
    const strip = (j: string): string => j.replace(/"text":"[^"]*",?/g, '').replace(/"prov":\{[^}]*\},?/g, '');
    if (fullyAutomated(face('Creature — Shapeshifter', b))) expect(strip(json('Creature — Shapeshifter', a))).toBe(strip(json('Creature — Shapeshifter', b)));
    const j = json('Creature — Shapeshifter', a);
    expect(j).toContain('"stat":"power"');
    expect(j).toContain('"stat":"toughness"');
    expect(j).toContain('"layer":"7b"');
  });
});
