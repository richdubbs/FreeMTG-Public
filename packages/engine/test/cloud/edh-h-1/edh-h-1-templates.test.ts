/**
 * Commander group F, round edh-h-1 (not-full Commander cards of any EDHREC rank, list lanes-2026-11-10c/edh-h-1.txt): the template data of parser/templates/zz-cloud/edh-h-1.json
 * (see the file) and the round's parser and renderer changes. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every
 * counter-example does not parse or parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2).
 * Examples are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH1 from '../../../src/parser/templates/zz-cloud/edh-h-1.json';
import review from '../../m5/golden/cards/edh-h-1-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH1 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'sta.edhh1.cantAttackBlock.noActivateWithTapCost': ['Serra Bestiary'],
  'sta.edhh1.cantAttackBlock.unlessPairedWith': ['Flowering Lumberknot'],
  'rep.edhh1.beginDrawStep.maySkip.gainLife': ['Fasting'],
  'eff.edhh1.look.hand.choose.upToX.whereX': ['Discordant Dirge'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/i.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  /^Equipped /.test(text) ? card('Example Blade', 'Artifact — Equipment', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-h-1 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-1.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-1.json');
    expect(files.indexOf('zz-cloud/edh-h-1.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-1.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh1.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhh1\./);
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

describe('edh-h-1 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-1 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-1 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

const spell = (text: string, type = 'Sorcery') => parseCard(card('Example Plan', type, text), OPTS).faces[0]!;
const perm = (text: string, type = 'Creature — Troll') => parseCard(card('Example Troll', type, text, { power: '2', toughness: '2' }), OPTS).faces[0]!;

describe('edh-h-1 parser and renderer changes (one test per change)', () => {
  it('render/fold-edhh1.ts (CR 601.2h, 608.2c): two instructions each done only if mana of one color was spent are said leading (each "If ..., ...") or trailing ("A if {U} was spent to cast ~, and B if {R} was spent to cast ~")', () => {
    expect(fullyAutomated(spell('Creatures you control get +1/+1 until end of turn if {G} was spent to cast this spell, and creatures your opponents control get -1/-1 until end of turn if {B} was spent to cast this spell.', 'Instant'))).toBe(true);
    expect(fullyAutomated(spell('If {G} was spent to cast this spell, creatures you control get +1/+1 until end of turn. If {B} was spent to cast this spell, creatures your opponents control get -1/-1 until end of turn.', 'Instant'))).toBe(true);
    const a = spell('Creatures you control get +1/+1 until end of turn if {G} was spent to cast this spell, and creatures your opponents control get -1/-1 until end of turn if {B} was spent to cast this spell.', 'Instant');
    const b = spell('If {G} was spent to cast this spell, creatures you control get +1/+1 until end of turn. If {B} was spent to cast this spell, creatures your opponents control get -1/-1 until end of turn.', 'Instant');
    expect(jsonKey(a.abilities)).toBe(jsonKey(b.abilities));
    // the same color twice is one condition said twice, not this pair
    expect(fullyAutomated(spell('Creatures you control get +1/+1 until end of turn if {G} was spent to cast this spell, and creatures your opponents control get -1/-1 until end of turn if {G} was spent to cast this spell.', 'Instant'))).toBe(false);
  });
  it('parser/holes/filter.ts, render/np.ts (CR 109.4, 115.1): "creatures controlled by that player or by that planeswalker\'s controller" is the group "creatures that player or that planeswalker\'s controller controls"', () => {
    const a = spell("Example Plan deals 2 damage to target player or planeswalker. Creatures controlled by that player or by that planeswalker's controller can't block this turn.");
    const b = spell("Example Plan deals 2 damage to target player or planeswalker. Creatures that player or that planeswalker's controller controls can't block this turn.");
    expect(fullyAutomated(a)).toBe(true);
    expect(jsonKey(a.abilities)).toBe(jsonKey(b.abilities));
    // near misses: no target to name, or half of the phrase
    expect(fullyAutomated(spell("Creatures controlled by that player or by that planeswalker's controller can't block this turn."))).toBe(false);
    expect(fullyAutomated(spell("Example Plan deals 2 damage to target player or planeswalker. Creatures controlled by that player or that planeswalker's controller can't block this turn."))).toBe(false);
    expect(fullyAutomated(spell("Example Plan deals 2 damage to target creature. Creatures controlled by that player or by that planeswalker's controller can't block this turn."))).toBe(false);
  });
  it('parser/holes/cond.ts, render/cond.ts (CR 509.1g-h, 602.5b): "~ blocked or was blocked by a <description> this turn" is the block pairs of this turn; near misses stay attested by the controller', () => {
    const f = perm('{1}: You gain 4 life. Activate only if Example Troll blocked or was blocked by a green creature this turn.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"blockedWithThisTurn":{"role":"either","with":{"ref":"each","filter":{');
    for (const near of [
      '{1}: You gain 4 life. Activate only if Example Troll blocked or was blocked by a green creature this combat.',
      '{1}: You gain 4 life. Activate only if Example Troll blocked or was blocked by green creatures this turn.',
      '{1}: You gain 4 life. Activate only if Example Troll blocked or was blocked by a green creature last turn.',
      '{1}: You gain 4 life. Activate only if Example Troll blocked or was blocked by a green creature.',
      '{1}: You gain 4 life. Activate only if an opponent blocked or was blocked by a green creature this turn.',
    ]) { const n = perm(near); expect(!fullyAutomated(n) || JSON.stringify(n.abilities).includes('"cond":"ask"'), near).toBe(true); expect(JSON.stringify(n.abilities), near).not.toContain('"role":"either","with":{"ref":"each"'); } // attested by the controller (onlyIf ask, CR 602.5b), never the turn's block pairs
  });
  it('types/ability.ts ObjectFilter.pairedWith (CR 702.95b): the template builds it; a group subject or a plural partner is not read', () => {
    const f = perm("Example Troll can't attack or block unless it's paired with a creature with flying.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"pairedWith":{');
    for (const near of [
      "Example Troll can't attack or block unless it's paired with creatures with flying.",
      "Example Troll can't attack or block unless it's paired.",
      "Example Troll can't attack or block unless it's paired with a creature with flying an opponent controls this turn.",
    ]) expect(fullyAutomated(perm(near)), near).toBe(false);
    expect(ENGINE_CAPABILITIES.has('filter:pairedWith')).toBe(true);
    expect(ENGINE_CAPABILITIES.has('sfilter:pairedWith')).toBe(true);
  });
  it('render/stat.ts (CR 602.5, 107.5): of one object the ban is said "its activated abilities with {T} in their costs"; of a group "their" (edh-e-118) still', () => {
    expect(fullyAutomated(parseCard(card('Example Boon', 'Enchantment — Aura', "Enchant creature\nEnchanted creature can't attack or block, and its activated abilities with {T} in their costs can't be activated."), OPTS).faces[0]!)).toBe(true);
    expect(fullyAutomated(parseCard(card('Example Field', 'Enchantment', "Creatures with reach can't attack or block, and their activated abilities with {T} in their costs can't be activated."), OPTS).faces[0]!)).toBe(true);
    // "its" of a group and "their" of one object are not the card's words
    expect(fullyAutomated(parseCard(card('Example Field', 'Enchantment', "Creatures with reach can't attack or block, and its activated abilities with {T} in their costs can't be activated."), OPTS).faces[0]!)).toBe(false);
    expect(fullyAutomated(parseCard(card('Example Boon', 'Enchantment — Aura', "Enchant creature\nEnchanted creature can't attack or block, and their activated abilities with {T} in their costs can't be activated."), OPTS).faces[0]!)).toBe(false);
  });
  it('render/steps-flow.ts (CR 107.3, 701.20e): "choose up to X cards from it, where X is <quantity>"; the exact form "choose X cards from it" (edh-e-26) is another instruction', () => {
    const upTo = perm("{T}: Look at target opponent's hand and choose up to X cards from it, where X is the number of creatures you control. That player discards those cards.", 'Artifact');
    expect(fullyAutomated(upTo)).toBe(true);
    expect(JSON.stringify(upTo.abilities)).toContain('"min":0');
    const exact = perm("{X}, {T}: Look at target opponent's hand and choose X cards from it. That player discards those cards.", 'Artifact');
    expect(fullyAutomated(exact)).toBe(true);
    expect(jsonKey(exact.abilities)).not.toBe(jsonKey(upTo.abilities));
    // without the quantity the count is not known: not read by this template
    expect(fullyAutomated(perm("{T}: Look at target opponent's hand and choose up to X cards from it. That player discards those cards.", 'Artifact'))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-1 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-1 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
