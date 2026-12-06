/**
 * Commander group E, round edh-e-126 (EDHREC top 30,000, group graveyard 3/3): the template data of parser/templates/zz-cloud/edh-e-126.json and the round's parser, lowering and
 * renderer changes (hole readings, anaphora, folds), tested at the end of this file and played in edh-e-126-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to different JSON;
 * near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10), checked
 * against the local index when it is present. CR cites checked against the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE126 from '../../../src/parser/templates/zz-cloud/edh-e-126.json';
import review from '../../m5/golden/cards/edh-e-126-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE126 as Template[];
const MECH_COUNT = 9;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'rep.edhe126.enters.choose.noncreatureNonlandCardName': ["Council of the Absolute"],
  'rep.edhe126.enters.choose.nonbasicLandCardName': ["Alpine Moon"],
  'sta.edhe126.spells.youCast.chosenName.less': ["Council of the Absolute"],
  'sta.edhe126.opponentLands.chosenName.loseAll.gain': ["Alpine Moon"],
  'eff.edhe126.opponents.cantCast.chosenName.dur': ["Academic Probation"],
  'eff.edhe126.cantCastCantPlay.chosenName.dur': ["Conjurer's Ban"],
  'eff.edhe126.choose.cardNameOtherThanBasicLand': ["Necromentia"],
  'eff.edhe126.player.shuffles.thenCreates.foreach': ["Necromentia"],
  'rep.edhe126.damageToYou.bySource.redirectController': ["Harsh Judgment"],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /^(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-e-126 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-126.json, path order: after edh-e-12, before edh-e-13) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-126.json');
    expect(files.indexOf('zz-cloud/edh-e-126.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-12.json'));
    expect(files.indexOf('zz-cloud/edh-e-126.json')).toBeLessThan(files.indexOf('zz-cloud/edh-e-13.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhe126.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhe126\./);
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

describe('edh-e-126 guard G9 (design 6.8): examples and counter-examples', () => {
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
  const out = [`${body} unless it is blue.`, `${body} at random.`, `${body} twice.`, `${body} if able.`];
  const swaps: [RegExp, string][] = [[/\bup to two\b/, 'up to three'], [/\{2\} plus an additional \{2\}/, '{2} plus an additional {1}'], [/\bthe rest into your graveyard\b/, 'the rest into your hand'], [/\bcreature card name\b/, 'card name']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-126 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of MECH) {
    it(`${t.id}: an appended "unless/at random/twice/if able" or a swapped key word never gives the example's JSON`, () => {
      for (const e of t.examples) {
        const orig = parsedWith(t, e.text);
        for (const m of nearMisses(e.text)) {
          if (m === e.text) continue;
          const f = parsedWith(t, m);
          expect(automated(f.abilities) && f.gate.every((g) => g.ok) && jsonKey(f.abilities) === jsonKey(orig.abilities), m).toBe(false);
        }
      }
    }, 120_000);
  }
});

describe('edh-e-126 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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
    }, 120_000);
  }
});

describe('edh-e-126: the card-name kinds, the folds and the renderings (one test each)', () => {
  const steps = (f: ReturnType<typeof compiled>): string => JSON.stringify(f.abilities);
  it('types/card.ts#cardNameKindWords + core/validate.ts (CR 201.3, 205.4): "a noncreature, nonland", "a nonbasic land" and "a ... other than a basic land card name" are cardKinds; "two ..." is not read', () => {
    expect(steps(compiled('Creature — Human', 'As this creature enters, choose a noncreature, nonland card name.'))).toContain('"cardKind":"noncreatureNonland"');
    expect(steps(compiled('Enchantment', 'As this enchantment enters, choose a nonbasic land card name.'))).toContain('"cardKind":"nonbasicLand"');
    expect(steps(compiled('Sorcery', 'Choose a card name other than a basic land card name. Exile all cards with that name from target player\'s graveyard.'))).toContain('"cardKind":"notBasicLandName"');
    expect(fullyAutomated(compiled('Enchantment', 'As this enchantment enters, choose two nonbasic land card names.'))).toBe(false);
  });
  it('render/mods.ts (CR 205.3i, 613.1d, 613.1f; family land-loss-comma-gain): a group\'s "lose all land types and abilities, and they gain ..." is read and said', () => {
    const f = compiled('Enchantment', 'As this enchantment enters, choose a nonbasic land card name.\nLands your opponents control with the chosen name lose all land types and abilities, and they gain "{T}: Add {C}."');
    expect(fullyAutomated(f)).toBe(true);
    expect(fullyAutomated(compiled('Enchantment', 'As this enchantment enters, choose a nonbasic land card name.\nLands your opponents control with the chosen name lose all land types and abilities, and they gain "{T}: Add {C}" until end of turn.'))).toBe(false);
  });
  it('render/steps-lasting.ts + stat.ts (CR 601.3, 305.1, 611.2a): a ban on casting the spells and playing the lands of the chosen name is one sentence, "opponents can\'t cast ..." is said by the opponents', () => {
    expect(fullyAutomated(compiled('Instant', 'Choose a card name. Until your next turn, spells with the chosen name can\'t be cast and lands with the chosen name can\'t be played.'))).toBe(true);
    expect(fullyAutomated(compiled('Instant', 'Choose a card name. Until your next turn, spells with the chosen name can\'t be cast and lands with the chosen name can\'t be activated.'))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', 'Choose a nonland card name. Opponents can\'t cast spells with the chosen name until your next turn.'))).toBe(true);
    expect(fullyAutomated(compiled('Sorcery', 'Choose a nonland card name. Opponents can\'t cast spells with the chosen name unless they pay {1}.'))).toBe(false);
  });
  it('render/fold-r4refs.ts#searchPlayersZonesForChosenName (CR 701.23a, 701.24a, 111.1, 608.2h): the token per card exiled from their hand follows a search for a chosen name', () => {
    const f = compiled('Sorcery', "Choose a card name other than a basic land card name. Search target opponent's graveyard, hand, and library for any number of cards with that name and exile them. That player shuffles, then creates a 2/2 black Zombie creature token for each card exiled from their hand this way.");
    expect(fullyAutomated(f)).toBe(true);
    expect(steps(f)).toContain('"q":"resultCount"');
    expect(fullyAutomated(compiled('Sorcery', "Choose a card name other than a basic land card name. Search target opponent's graveyard, hand, and library for any number of cards with that name and exile them. That player shuffles, then creates two 2/2 black Zombie creature tokens for each card exiled from their hand this way."))).toBe(false);
  });
  it('render/stat.ts (CR 614.9, 120.3; family redirect-damage-to-source-controller): "it deals that damage to its controller instead" is the redirect to the source\'s controller', () => {
    const f = compiled('Enchantment', 'If an instant or sorcery spell would deal damage to you, it deals that damage to its controller instead.');
    expect(fullyAutomated(f)).toBe(true);
    expect(fullyAutomated(compiled('Enchantment', 'If an instant or sorcery spell would deal damage to you, it deals that damage to you instead.'))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-126 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-126 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
