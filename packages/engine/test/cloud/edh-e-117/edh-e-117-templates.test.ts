/**
 * Round edh-e-117 (Commander group E, EDHREC top 30,000, the unclaimed cards of lists edh-e-96, -97 and -99): the template data of parser/templates/zz-cloud/edh-e-117.json (see the file) and the
 * round's parser, lowering and renderer changes, tested at the end of this file and in edh-e-117-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to different JSON;
 * near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10), checked
 * against the local index when it is present. CR cites from memory: listed as unverified in the round's record.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE117 from '../../../src/parser/templates/zz-cloud/edh-e-117.json';
import review from '../../m5/golden/cards/edh-e-117-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE117 as Template[];
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on one golden card because Oracle prints the wording on only that card (or on two),
 * with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'rid.edhe117.instead.twice.damage': ['Surtland Flinger'],
  'eff.edhe117.becomes.pt.subtype.creature.thatsStillPlaneswalker': ['Gideon Jura'],
  'eff.edhe117.duringTheirNextTurn.creaturesAttackSelf': ['Gideon Jura'],
  'eff.edhe117.dig.putOneHand.rest.exile': ['Eye of Yawgmoth'],
  'eff.edhe117.reveal.numberOfCards.equalTo': ['Eye of Yawgmoth'],
  'eff.edhe117.sacrificeSelf.thenTokensEqualItsPower': ['Myriad Construct'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its abilities: an instruction on an instant, anything else on an artifact creature. */
const parsedWith = (t: Template, text: string) => {
  if (/^[+−-]\d/.test(text)) return parseCard(card('Example Walker', 'Legendary Planeswalker — Testa', text, { loyalty: '4' }), OPTS).faces[0]!;
  const permanent = !/^[A-Z]/.test(text) || text.includes('~') || text.startsWith('{');
  return parseCard(t.kind === 'effect' && !permanent ? card('Example Plan', 'Instant', text) : card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
};

describe('edh-e-117 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-117.json, path order: after edh-e-11, before edh-e-12) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-117.json');
    expect(files.indexOf('zz-cloud/edh-e-117.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-11.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status; ids are *.edhe117.*; each has its golden evidence', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    expect(MECH.length).toBe(Object.keys(NARROW).length);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhe117\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      const cards = golden.filter((g) => g.verified.includes(t.id)).map((g) => g.card);
      for (const n of NARROW[t.id] ?? []) expect(cards, t.id).toContain(n);
    }
    for (const g of golden) expect(g.expect, g.card).toBe('full');
  });
  it('guard G3: a critical word a pattern spells out is listed in `consumes`', () => {
    for (const t of MECH) for (const w of ['each', 'all', 'if', 'may', 'unless', 'until', "can't", 'still', 'instead']) if (new RegExp(`(^| )${w}( |$)`).test(t.pattern.replaceAll("'s", ' ').replace(/ \{[^}]*\}/g, ''))) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
  });
});

describe('edh-e-117 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id}: every example parses with it, is automated and passes the render gate; counter-examples never give the same JSON`, () => {
      const first = parsedWith(t, t.examples[0]!.text);
      for (const e of t.examples) {
        const f = parsedWith(t, e.text);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities), e.text).toBe(true);
        expect(f.gate.every((g) => g.ok), `${e.text}: ${JSON.stringify(f.gate)}`).toBe(true);
        expect(f.diagnostics.filter((d) => d.level === 'manual'), e.text).toEqual([]);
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
    [/\bonto the battlefield\b/, 'into their hand'], [/\bits controller\b/, 'its owner'], [/\bstill a land\b/, 'a land'], [/\bor less\b/, 'or more'], [/\bless than or equal to\b/, 'greater than'],
    [/\bnonland card\b/, 'land card'], [/\bshuffles\b/, 'exiles the rest'], [/\bthey may cast\b/, 'you may cast'], [/\bdestroyed this way\b/, 'exiled this way'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-117 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-117 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 240_000); // like the other rounds' G2 guards: one parse per word of each example
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-117 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-117 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

describe('edh-e-117 parser, renderer and engine changes (one test each)', () => {
  const surtland = (cond: string) => parseCard(card('Example Flinger', 'Creature — Giant', `Whenever ~ attacks, you may sacrifice another creature. When you do, ~ deals damage equal to the sacrificed creature's power to any target. ${cond}`, { power: '3', toughness: '3' }), OPTS).faces[0]!;
  it('parser/lower/riders.ts + effects/handlers/lasting-fix.ts + model/lint-nodes.ts (CR 603.12, 608.2h, 614.15): "If the sacrificed creature was a Giant, ~ deals twice that much damage instead." replaces the reflexive damage; a condition about the sacrificed creature is decided as the reflexive trigger is created', () => {
    expect(fullyAutomated(surtland('If the sacrificed creature was a Giant, ~ deals twice that much damage instead.'))).toBe(true);
    // negative: three times, or another recipient, is not read
    expect(fullyAutomated(surtland('If the sacrificed creature was a Giant, ~ deals three times that much damage instead.'))).toBe(false);
    expect(fullyAutomated(surtland('If the sacrificed creature was a Giant, ~ deals twice that much damage to you instead.'))).toBe(false);
  });
  it('render/fold-edhe19.ts (CR 508.1d, 306.2): "creatures that player controls attack ~ if able" is the same fold as "attack you if able"; a different object ("attack target creature") stays manual', () => {
    const w = (t: string) => parseCard(card('Example Relic', 'Artifact Creature — Construct', `{T}: ${t}`, { power: '2', toughness: '2' }), OPTS).faces[0]!;
    expect(fullyAutomated(w("During target opponent's next turn, creatures that player controls attack ~ if able."))).toBe(true);
    expect(fullyAutomated(w("During target opponent's next turn, creatures that player controls attack target creature if able."))).toBe(false);
  });
});
