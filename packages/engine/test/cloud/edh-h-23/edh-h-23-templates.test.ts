/**
 * Commander group F, third wave, round edh-h-23 (list lanes-2026-11-10c/edh-h-3.txt, second round): the template data of parser/templates/zz-cloud/edh-h-23.json (see the file) and the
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
import edhH23 from '../../../src/parser/templates/zz-cloud/edh-h-23.json';
import review from '../../m5/golden/cards/edh-h-23-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH23 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh23.pump.cantBeBlockedBy.thisTurn': ["Rhonas's Stalwart"],
  'eff.edhh23.nextSourceOfChoice.youAndCreatures.prevent.colorSource.gainLife': ['Shadowbane'],
  'eff.edhh23.counterOnSelf.orSelfGains.oneOfThree': ['Flowstone Sculpture'],
  'eff.edhh23.counterOnTarget.orThatCreatureGains.oneOfThree': ["Nature's Blessing"],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-h-23 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-23.json, path order: after edh-f-9, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-23.json');
    expect(files.indexOf('zz-cloud/edh-h-23.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-23.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh23.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhh23\./);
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

describe('edh-h-23 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-23 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-23 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-h-23 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-23 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

describe('edh-h-23 parser, renderer and capability changes', () => {
  const face = (type: string, text: string) => parseCard(card('Example Thing', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
  it('CR 120.3, 601.2d: "the greatest amount of damage dealt by a source to a permanent or player this turn" is the quantity greatestDamageThisTurn, readable as a division is announced; near wordings are not read', () => {
    expect(ENGINE_CAPABILITIES.has('q:greatestDamageThisTurn')).toBe(true);
    expect(ENGINE_CAPABILITIES.has('feature:announce.qty.greatestDamageThisTurn')).toBe(true);
    const ok = face('Instant', '~ deals X damage divided as you choose among any number of target creatures, where X is the greatest amount of damage dealt by a source to a permanent or player this turn.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(bare(ok.abilities))).toContain('{"q":"greatestDamageThisTurn"}');
    expect(fullyAutomated(face('Instant', 'You gain life equal to the greatest amount of damage dealt by a source to a permanent or player this turn.'))).toBe(true);
    for (const t of ['the greatest amount of damage dealt by a source to a player this turn', 'the greatest amount of damage dealt by a source to a permanent or player this game', 'the total amount of damage dealt by a source to a permanent or player this turn',
      'the least amount of damage dealt by a source to a permanent or player this turn']) expect(fullyAutomated(face('Instant', `You gain life equal to ${t}.`)), t).toBe(false);
  });
  it('CR 615.1, 615.5: the Shadowbane join reads only its exact pair of sentences: another recipient, another second sentence or a condition in front is not joined', () => {
    const lead = 'The next time a source of your choice would deal damage to you and/or creatures you control this turn, prevent that damage.';
    expect(fullyAutomated(face('Instant', `${lead} If damage from a white source is prevented this way, you gain that much life.`))).toBe(true);
    expect(fullyAutomated(face('Instant', `${lead} If damage from a white source is prevented this way, you draw that many cards.`))).toBe(false);
    expect(fullyAutomated(face('Instant', `${lead} If damage from a white or blue source is prevented this way, you gain that much life.`))).toBe(false);
    expect(fullyAutomated(face('Instant', `${lead.replace('creatures you control', 'planeswalkers you control')} If damage from a white source is prevented this way, you gain that much life.`))).toBe(false);
  });
  it('CR 608.2d: "put a +1/+1 counter on X or X gains A, B, or C" is one choice of four; "that creature" is only the one creature target; two or four abilities and another counter are not read', () => {
    const j = JSON.stringify(bare(face('Artifact Creature — Golem', '{2}: Put a +1/+1 counter on ~ or ~ gains reach, vigilance, or menace.').abilities));
    expect(j).toContain('"options":["+1/+1 counter","reach","vigilance","menace"]');
    for (const t of ['{2}: Put a +1/+1 counter on ~ or ~ gains reach or menace.', '{2}: Put a +1/+1 counter on ~ or ~ gains reach, vigilance, menace, or haste.', '{2}: Put a charge counter on ~ or ~ gains reach, vigilance, or menace.',
      '{2}: Put a +1/+1 counter on target artifact or that creature gains reach, vigilance, or menace.', '{2}: Put a +1/+1 counter on up to one target creature or that creature gains reach, vigilance, or menace.',
      '{2}: Put a +1/+1 counter on ~ or target creature gains reach, vigilance, or menace.', '{2}: Put a +1/+1 counter on ~ or ~ gains reach, vigilance, or menace until end of turn.']) {
      expect(fullyAutomated(face('Artifact Creature — Golem', t)), t).toBe(false);
    }
  });
  it('CR 509.1b: the pump with "can\'t be blocked by <creatures> this turn" keeps both parts; without the evasion it is the older template', () => {
    const f = face('Creature — Jackal', "Whenever ~ attacks, it gets +1/+1 until end of turn and can't be blocked by creatures with power 2 or less this turn.");
    expect(fullyAutomated(f)).toBe(true);
    const j = JSON.stringify(bare(f.abilities));
    expect(j).toContain('"action":"beBlockedBy"');
    expect(j).toContain('"layer":"7c"');
    expect(f.templatesUsed).toContain('eff.edhh23.pump.cantBeBlockedBy.thisTurn');
    expect(face('Creature — Jackal', "Whenever ~ attacks, it gets +1/+1 until end of turn and can't be blocked this turn.").templatesUsed).not.toContain('eff.edhh23.pump.cantBeBlockedBy.thisTurn');
  });
});
