/**
 * Round edh-e-151 (Commander group E, EDHREC top 30,000, the type-change, counters, combat, cost and life cards of list edh-e-151): the template data of parser/templates/zz-cloud/edh-e-151.json (see the file) and the
 * round's parser, lowering and renderer changes, tested at the end of this file and in edh-e-151-scenarios.test.ts.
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
import edhE151 from '../../../src/parser/templates/zz-cloud/edh-e-151.json';
import review from '../../m5/golden/cards/edh-e-151-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE151 as Template[];
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on one golden card because Oracle prints the wording on only that card (or on two),
 * with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhe151.becomes.subtype.creature.eachEqual.gains': ['Gideon, Champion of Justice'],
  'rid.edhe151.stillPlaneswalker': ['Gideon, Champion of Justice'],
  'eff.edhe151.becomes.legendary.pt.subtype.creature.with.named': ['Awakening of Vitu-Ghazi'],
  'eff.edhe151.becomes.subtype.creature.with.basePT.equalTo.objPowerToughness': ['Woodcaller Automaton'],
  'eff.edhe151.becomes.pt.creature.inAddition': ["Tawnos's Tinkering"],
  'eff.edhe151.becomes.enchantment.losesAll.dur': ['Soul Sculptor'],
  'eff.edhe151.mayHave.become.pt.subtype.artifactCreature.with': ['Dancing Sword'],
  'eff.edhe151.obj.isntSubtype': ['Dancing Sword'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its abilities: an instruction on an instant, anything else on an artifact creature. */
const parsedWith = (t: Template, text: string) => {
  if (/^[+−-]\d/.test(text)) return parseCard(card('Example Walker', 'Legendary Planeswalker — Testa', text, { loyalty: '4' }), OPTS).faces[0]!;
  const permanent = !/^[A-Z]/.test(text) || text.includes('~') || text.startsWith('{');
  return parseCard(t.kind === 'effect' && !permanent ? card('Example Plan', 'Instant', text) : card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
};

describe('edh-e-151 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-151.json, path order: after edh-e-145, before edh-e-16) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-151.json');
    expect(files.indexOf('zz-cloud/edh-e-151.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-145.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status; ids are *.edhe151.*; each has its golden evidence', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    expect(MECH.length).toBe(Object.keys(NARROW).length);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhe151\./);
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

describe('edh-e-151 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-e-151 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-151 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-e-151 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-151 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

describe('edh-e-151 parser and renderer changes (one test each)', () => {
  const walker = (text: string) => parseCard(card('Example Walker', 'Legendary Planeswalker — Testa', text, { loyalty: '4' }), OPTS).faces[0]!;
  const spell = (text: string, names?: string[]) => parseCard(card('Example Plan', 'Instant', text), names === undefined ? OPTS : { ...OPTS, cardNames: new Set(names) }).faces[0]!;
  it('render/mods.ts#riderText (CR 205.1b, 613.1d; family still-a-land-keeps-types): of the source itself the rider may name it, "~ is still a planeswalker."; it must say the type the source is', () => {
    const ok = '0: Until end of turn, ~ becomes a Human Soldier creature with power and toughness each equal to the number of loyalty counters on ~ and gains indestructible. ~ is still a planeswalker.';
    expect(fullyAutomated(walker(ok))).toBe(true);
    // negative: another card type is not what the walker is; "still a creature" says nothing the effect needs
    expect(fullyAutomated(walker(ok.replace('planeswalker', 'land')))).toBe(false);
    expect(fullyAutomated(walker(ok.replace('planeswalker', 'creature')))).toBe(false);
  });
  it('parser/holes/misc.ts#name (CR 201.2): "named Vitu-Ghazi" is read when it is the part before the comma of an indexed legendary name; a name no indexed card starts with is not read', () => {
    const t = (name: string) => `Put nine +1/+1 counters on target land you control. It becomes a legendary 0/0 Elemental creature with haste named ${name}. It's still a land.`;
    expect(fullyAutomated(spell(t('Vitu-Ghazi'), ['Vitu-Ghazi, the City-Tree']))).toBe(true);
    expect(fullyAutomated(spell(t('Zorgle'), ['Vitu-Ghazi, the City-Tree']))).toBe(false);
    // negative: without the rider the land stops being a land (the types are SET, not added): a different effect, never the same JSON
    expect(jsonKey(spell(t('Vitu-Ghazi').replace(" It's still a land.", ''), ['Vitu-Ghazi, the City-Tree']).abilities)).not.toBe(jsonKey(spell(t('Vitu-Ghazi'), ['Vitu-Ghazi, the City-Tree']).abilities));
  });
  it('render/mods.ts (CR 205.1b, 613.4b; family becomes-creature-pt-of-object): "base power and toughness equal to ~\'s power and toughness" is the power and the toughness of ONE object; the power alone, or another object, is not that', () => {
    const w = (tail: string) => parseCard(card('Example Relic', 'Artifact Creature — Construct', `When ~ enters, untap target land you control. It becomes a Treefolk creature with haste and base power and toughness equal to ${tail}. It's still a land.`, { power: '2', toughness: '2' }), OPTS).faces[0]!;
    expect(fullyAutomated(w("this creature's power and toughness"))).toBe(true);
    expect(fullyAutomated(w("this creature's power"))).toBe(false);
    expect(fullyAutomated(w("its power and toughness"))).toBe(false);
  });
  it('render/mods.ts (CR 205.1b, 613.4b; Tawnos\'s Tinkering): "becomes a 0/0 creature in addition to its other types" is read without a creature type; "until end of turn" after it is a different effect', () => {
    const t = (tail: string) => spell(`Put two +1/+1 counters on target land you control. If it isn't a creature, it becomes a 0/0 creature${tail}.`);
    expect(fullyAutomated(t(' in addition to its other types'))).toBe(true);
    expect(fullyAutomated(t(' in addition to its other types until end of turn'))).toBe(false);
    expect(fullyAutomated(t(' in addition to its other colors'))).toBe(false);
  });
  it('render/mods.ts (family abilities-lost-order; Soul Sculptor): "becomes an enchantment and loses all abilities" in either order of the layers\' two changes; becoming an artifact is another card type', () => {
    const t = (what: string) => parseCard(card('Example Relic', 'Artifact Creature — Construct', `{2}, {T}: Target creature becomes ${what} and loses all abilities until a player casts a creature spell.`, { power: '2', toughness: '2' }), OPTS).faces[0]!;
    expect(fullyAutomated(t('an enchantment'))).toBe(true);
    expect(fullyAutomated(t('an artifact'))).toBe(false);
  });
  it('render/mods.ts (Dancing Sword): "you may have ~ become a 2/1 Construct artifact creature with flying" adds the artifact and creature types; "If you do, it isn\'t an Equipment" removes the subtype only when the choice was made', () => {
    const equipment = (text: string) => parseCard(card('Example Blade', 'Artifact — Equipment', text), OPTS).faces[0]!;
    const t = (tail: string) => `When equipped creature dies, you may have this Equipment become a 2/1 Construct artifact creature with flying.${tail}`;
    expect(fullyAutomated(equipment(t(" If you do, it isn't an Equipment.")))).toBe(true);
    expect(fullyAutomated(equipment(t(" It isn't an Equipment.")))).toBe(false);
  });
});
