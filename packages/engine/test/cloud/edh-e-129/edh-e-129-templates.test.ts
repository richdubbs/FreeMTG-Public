/**
 * Commander group E, round edh-e-129: the template data of parser/templates/zz-cloud/edh-e-129.json (copies of spells and abilities, ripple, the owner's choice of top or
 * bottom, "another target player", "or activate an ability" on spent mana, the optional sacrifice that copies the spell) and the parser, renderer and engine changes of the round (one test
 * each at the end). Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10),
 * checked against the local index when it is present. The behavior is in edh-e-129-scenarios.test.ts. CR cites: see the record (checked against the 2026-09-25 text where it says so).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE129 from '../../../src/parser/templates/zz-cloud/edh-e-129.json';
import review from '../../m5/golden/cards/edh-e-129-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE129 as Template[];
const MECH_COUNT = 6;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one
 * or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhe129.ifClash.win.instead': ['Whirlpool Whelm'],
  'eff.edhe129.player.mayReturnFromGraveyard.toTheirHand': ['Oath of Ghouls'],
  'eff.edhe129.player.mayDiscardHand.thenDraw': ['Oath of Scholars'],
  'eff.edhe129.player.mayRevealUntil': ['Oath of Druids'],
  'eff.edhe129.player.putsHit.bf.restGraveyard': ['Oath of Druids'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** The kind of card whose text an example is: abilities of a permanent, or the text of a spell. */
const KIND: Readonly<Record<string, { type: string; pt?: boolean }>> = {
  'eff.edhe129.ifClash.win.instead': { type: 'Instant' },
  'eff.edhe129.oath.choose': { type: 'Enchantment' },
  'eff.edhe129.player.mayReturnFromGraveyard.toTheirHand': { type: 'Enchantment' },
  'eff.edhe129.player.mayDiscardHand.thenDraw': { type: 'Enchantment' },
  'eff.edhe129.player.mayRevealUntil': { type: 'Enchantment' },
  'eff.edhe129.player.putsHit.bf.restGraveyard': { type: 'Enchantment' },
};
const parsedWith = (t: Template, text: string) => {
  const k = KIND[t.id]!;
  return parseCard(card('Example Relic', k.type, text, k.pt ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
};

describe('edh-e-129 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-129.json, path order: after edh-e-12, before edh-e-13) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-129.json');
    expect(files.indexOf('zz-cloud/edh-e-129.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-12.json'));
    expect(files.indexOf('zz-cloud/edh-e-129.json')).toBeLessThan(files.indexOf('zz-cloud/edh-e-13.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhe129.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rid|kw|cm|rst|trg)\.edhe129\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(9);
      expect(KIND[t.id], t.id).toBeDefined();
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
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'chosen', 'additional', 'except', "can't", 'would', 'next', 'then', 'during', 'when']) {
        if (words.includes(w)) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
      }
    }
  });
});

describe('edh-e-129 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\bor more\b/, 'or less'], [/\bor less\b/, 'or more'], [/\bonce\b/i, 'twice'], [/\bcast\b/, 'exile'], [/\bspell\b/, 'ability'], [/\bcopy\b/, 'exile'], [/\bblue\b/, 'red'], [/\bprevious\b/, 'next'],
    [/\btop\b/, 'bottom'], [/\bgraveyard\b/, 'library'], [/\bhand\b/, 'library'], [/\bsacrifice\b/, 'exile'], [/\bcreatures\b/, 'artifacts'], [/\bopponent\b/, 'player'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-129 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-129 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (words.includes('--') && i < words.indexOf('--')) return; // the ability word before the dash has no rules meaning (CR 207.2c)
          if (/^counters?\b/.test(words[i + 1] ?? '')) return; // a counter's kind is any word (CR 122.1)
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    });
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-129 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-129 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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


describe('edh-e-129 parser, renderer and engine changes (one test each)', () => {
  const face = (text: string, type = 'Enchantment', name = 'Example Relic') => parseCard(card(name, type, text), OPTS).faces[0]!;
  const OATH = "At the beginning of each player's upkeep, that player chooses target player who controls more lands than they do and is their opponent. The first player may draw a card.";
  it('types/ability.ts TargetSpec.players.vs / opponentOf, parser/holes/player.ts, lower/choose.ts, render/program.ts#chosenOath (CR 115.1, 603.3d; Oath of Lieges): the choice is a spec with a comparison; the capabilities are registered', () => {
    expect(fullyAutomated(face(OATH))).toBe(true);
    expect(JSON.stringify(face(OATH).abilities)).toContain('"vs":{"against"');
    expect(ENGINE_CAPABILITIES.has('feature:target.player.vs')).toBe(true);
    expect(ENGINE_CAPABILITIES.has('feature:target.player.opponentOf')).toBe(true);
    // another comparison, or "you" choosing, is not read
    expect(fullyAutomated(face(OATH.replace('more lands', 'more artifacts')))).toBe(false);
    expect(fullyAutomated(face(OATH.replace('that player chooses', 'you choose')))).toBe(false);
    expect(fullyAutomated(face(OATH.replace('and is their opponent', 'and is your opponent')))).toBe(false);
  });
  it('"the first player" is read only after an oath choice (lower/normalize.ts)', () => {
    expect(fullyAutomated(face(OATH))).toBe(true);
    expect(fullyAutomated(face("At the beginning of each player's upkeep, the first player may draw a card."))).toBe(false);
  });
  it('lower/choose.ts: a comparison target no instruction names is the one target nobody names; a plain target nobody names is still refused', () => {
    expect(fullyAutomated(face("At the beginning of each player's upkeep, that player chooses target player. The first player may draw a card."))).toBe(false);
    expect(fullyAutomated(face("At the beginning of each player's upkeep, choose target opponent. You draw a card."))).toBe(false);
  });
  it('parser/lower/clash.ts, lower/mentions.ts, model/lint-flow.ts, effects/handlers/cards-library.ts (CR 701.30a, 608.2c; Pollen Lullaby): "that player" of a clash result sentence is the opponent clashed with; the clash step names it', () => {
    const t = "Clash with an opponent. If you win, creatures that player controls don't untap during that player's next untap step.";
    expect(fullyAutomated(face(t, 'Instant'))).toBe(true);
    expect(JSON.stringify(face(t, 'Instant').abilities)).toContain('"as":"them"');
    // a target player named before keeps being "that player" (the clash's opponent is the reading only when nothing else fits: Pulling Teeth)
    expect(JSON.stringify(face(`Target opponent loses 1 life. ${t}`, 'Instant').abilities)).not.toContain('"as":"them"');
  });
  it('parser/lower/clash.ts (CR 701.30c, 614.1a; Whirlpool Whelm): "If you win, you may put that creature on top of its owner\'s library instead." replaces the one move before it; any other shape stays manual', () => {
    const t = "Clash with an opponent, then return target creature to its owner's hand. If you win, you may put that creature on top of its owner's library instead.";
    expect(fullyAutomated(face(t, 'Instant'))).toBe(true);
    expect(fullyAutomated(face(t.replace('return target creature to its owner\'s hand', 'draw a card'), 'Instant'))).toBe(false);
    expect(fullyAutomated(face(t.replace('If you win, you may', 'If you win, you'), 'Instant'))).toBe(false);
    expect(fullyAutomated(face(t.replace('on top of its owner\'s library', 'into its owner\'s graveyard'), 'Instant'))).toBe(true);
    expect(fullyAutomated(face(t.replace('Clash with an opponent, then ', ''), 'Instant'))).toBe(false);
  });
});
