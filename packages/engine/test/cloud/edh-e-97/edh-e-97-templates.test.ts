/**
 * Round edh-e-97 (Commander group E, EDHREC top 30,000, leftovers of lists edh-e-82 and edh-e-84): the template data of parser/templates/zz-cloud/edh-e-97.json (see the file) and the
 * round's parser, lowering and renderer changes, tested at the end of this file and in edh-e-97-scenarios.test.ts.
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
import edhE97 from '../../../src/parser/templates/zz-cloud/edh-e-97.json';
import review from '../../m5/golden/cards/edh-e-97-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE97 as Template[];
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on one golden card because Oracle prints the wording on only that card (or on two),
 * with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhe97.forEach.controllerRevealsUntil.putsBf.shuffles': ['Chaotic Transformation'],
  'eff.edhe97.becomes.twoColors.subtypes.creature.thatsStillLand': ['Emergent Sequence'],
  'eff.edhe97.if.objPlayer.exilesUntil.thenMayCastFree': ['Transforming Flourish'],
  'eff.edhe97.cast.free.optional.ifSpellManaValue': ['Ryan Sinclair'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its abilities: an instruction on an instant, anything else on an artifact creature. */
const parsedWith = (t: Template, text: string) => {
  const permanent = !/^[A-Z]/.test(text) || text.includes('~') || text.startsWith('{');
  return parseCard(t.kind === 'effect' && !permanent ? card('Example Plan', 'Instant', text) : card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
};

describe('edh-e-97 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-97.json, path order: after edh-e-9, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-97.json');
    expect(files.indexOf('zz-cloud/edh-e-97.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-9.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status; ids are *.edhe97.*; each has its golden evidence', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    expect(MECH.length).toBe(Object.keys(NARROW).length);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhe97\./);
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

describe('edh-e-97 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-e-97 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-97 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-e-97 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-97 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

describe('edh-e-97 parser, renderer and engine changes (one test each)', () => {
  const spell = (text: string) => parseCard(card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
  it('render/steps-flow.ts + render/fold-edhd35.ts (CR 608.2f, 110.1): the loop over "each permanent exiled this way" names its element "its" beside several targets; the older creature-only templates keep their wording', () => {
    const many = spell('Exile up to one target artifact and up to one target creature. For each permanent exiled this way, its controller reveals cards from the top of their library until they reveal a creature card, puts that card onto the battlefield, then puts the rest on the bottom of their library in a random order.');
    expect(fullyAutomated(many)).toBe(true);
    const one = spell('Exile two target creatures. For each creature exiled this way, its controller reveals cards from the top of their library until they reveal a creature card, puts that card onto the battlefield, then puts the rest on the bottom of their library in a random order.');
    expect(fullyAutomated(one)).toBe(true);
    // negative: the put-onto-the-battlefield part belongs to the revealing player, "puts that card into their hand" is another instruction
    expect(fullyAutomated(spell('Exile up to one target artifact and up to one target creature. For each permanent exiled this way, its controller reveals cards from the top of their library until they reveal a creature card, puts that card into their hand, then puts the rest on the bottom of their library in a random order.'))).toBe(false);
  });
  it('parser/holes/object.ts (CR 115.1, 601.2c): ", and/or up to one target land" ends a list of three or more "up to one target" phrases; two phrases and "and/or" without the serial comma stay manual', () => {
    expect(fullyAutomated(spell('Exile up to one target artifact, up to one target creature, and/or up to one target land.'))).toBe(true);
    expect(jsonKey(spell('Exile up to one target artifact, up to one target creature, and/or up to one target land.').abilities)).toBe(jsonKey(spell('Exile up to one target artifact, up to one target creature, and up to one target land.').abilities));
    expect(fullyAutomated(spell('Exile up to one target artifact and/or up to one target land.'))).toBe(false);
  });
  it('parser/lower/anaphora.ts (CR 608.2f): inside "For each permanent exiled this way", a bare "it" is the permanent the loop is at, beside two targets; outside the loop it is still ambiguous', () => {
    expect(fullyAutomated(spell('Exile up to one target artifact and up to one target creature. For each permanent exiled this way, its controller reveals cards from the top of their library until they reveal a card that shares a card type with it, puts that card onto the battlefield, then shuffles.'))).toBe(true);
    expect(fullyAutomated(spell('Exile up to one target artifact and up to one target creature. Its controller reveals cards from the top of their library until they reveal a card that shares a card type with it.'))).toBe(false);
  });
  it('parser/holes/cond.ts#thatIsDestroyedThisWay (CR 701.8a, 608.2c): "if that permanent / creature is destroyed this way" is about the one target the destroy right before it named; "a creature" after a destroy of several targets and an exile are other readings', () => {
    const f = spell('Destroy target creature. If that creature is destroyed this way, its controller draws a card.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"cond":"did"');
    expect(fullyAutomated(spell('Exile target creature. If that creature is destroyed this way, its controller draws a card.'))).toBe(false);
    expect(fullyAutomated(spell('Destroy all creatures. If that creature is destroyed this way, you draw a card.'))).toBe(false);
  });
  it('parser/holes/object.ts#rest (CR 406.1, 601.2a): "the exiled cards not cast this way" is a group only before "on the bottom"; anywhere else it stays manual', () => {
    expect(fullyAutomated(spell('Exile cards from the top of your library until you exile a nonland card. You may cast that card without paying its mana cost. Put the exiled cards not cast this way on the bottom of your library in a random order.'))).toBe(true);
    expect(fullyAutomated(spell('Exile cards from the top of your library until you exile a nonland card. You may cast that card without paying its mana cost. Put the exiled cards not cast this way into your hand.'))).toBe(false);
  });
});
