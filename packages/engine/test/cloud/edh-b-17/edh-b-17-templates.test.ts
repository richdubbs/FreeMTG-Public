/**
 * Commander group B, round edh-b-17 (2026-11-10): the template data of parser/templates/zz-cloud/edh-b-17.json (see the file) and the round's
 * parser and renderer changes, tested at the end of this file and in edh-b-17-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the 2026-09-25 text.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhB17 from '../../../src/parser/templates/zz-cloud/edh-b-17.json';
import review from '../../m5/golden/cards/edh-b-17-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhB17 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhb17.you.tap': ['Mind Whip'],
  'eff.edhb17.instructionChoice.tapOrUntap.noComma': ['Faces of the Past'],
  'eff.edhb17.instructionChoice.destroyAllOrAll': ['Essence Filter'],
  'trg.edhb17.selfOrPaired.dealtDamage': ['Donna Noble'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-17 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-17.json, path order: after edh-b-14, before edh-b-2) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-17.json');
    expect(files.indexOf('zz-cloud/edh-b-17.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-14.json'));
    expect(files.indexOf('zz-cloud/edh-b-17.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-2.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb17.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhb17\./);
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

describe('edh-b-17 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-b-17 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-17 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-b-17 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-17 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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




// ---- the round's parser and renderer changes ------------------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string, name = 'Test Card') => parseCard(card(name, type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-b-17: a comma inside a card name after "named" does not split an activation cost (CR 201.2, 602.1a, 602.2b; parser/lower/activation.ts#joinNameParts)', () => {
  it('"Discard another card named Vorr, Ashcaller, Sacrifice a Forest: ..." is two costs, the name whole', () => {
    const f = face('Legendary Creature — Goblin', 'Discard another card named Vorr, Ashcaller, Sacrifice a Forest: Draw a card.', 'Vorr, Ashcaller');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"cost":{"other":[{"kind":"discard","count":1,"filter":{"name":"Vorr, Ashcaller","other":true}},{"kind":"sacrifice","filter":{"subtypes":["Forest"]},"count":1}]}');
  });
  it('the name as the last cost, and before a mana cost', () => {
    expect(JSON.stringify(face('Legendary Creature — Goblin', '{T}, Discard another card named Vorr, Ashcaller: Draw a card.', 'Vorr, Ashcaller').abilities)).toContain('"filter":{"name":"Vorr, Ashcaller","other":true}');
  });
  it('the negative cases: a part after the comma that is a cost of its own stays its own cost; a name with no comma is not joined to what follows', () => {
    const forage = face('Legendary Creature — Goblin', 'Discard a card named Vorr, Forage: Draw a card.', 'Vorr');
    expect(JSON.stringify(forage.abilities)).toContain('"cost":{"other":[{"kind":"discard","count":1,"filter":{"name":"Vorr"}},{"kind":"action","action":"forage"}]}');
    const sac = face('Legendary Creature — Goblin', 'Discard a card named Vorr, Sacrifice ~: Draw a card.', 'Vorr');
    expect(JSON.stringify(sac.abilities)).toContain('"filter":{"name":"Vorr"}');
    expect(JSON.stringify(sac.abilities)).toContain('"kind":"sacrifice"');
  });
});

describe('edh-b-17: "... and you tap <objects>" after a clause whose subject is an object (CR 608.2c, 109.5, 701.26a; family and-you-after-source-clause)', () => {
  it('reads the tap as the controller\'s own instruction, the second step', () => {
    const f = face('Sorcery', '~ deals 2 damage to target player and you tap target creature.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('{"op":"tap","what":{"ref":"target","id":"t1"}}');
  });
  it('the same two steps are still said without "you" (the reading that was there before)', () => {
    const a = face('Sorcery', '~ deals 2 damage to target player and you tap target creature.');
    const b = face('Sorcery', '~ deals 2 damage to target player. Tap target creature.');
    expect(fullyAutomated(b)).toBe(true);
    expect(jsonKey(b.abilities)).toBe(jsonKey(a.abilities));
  });
  it('the negative case: another player as the subject of the tap is not this reading', () => {
    expect(fullyAutomated(face('Sorcery', '~ deals 2 damage to target player and that player taps target creature.'))).toBe(false);
  });
});

describe('edh-b-17: the X of "you may pay {X}, where X is ..." in the "If you don\'t" sentence (CR 107.3, 608.2h, 118.12; parser/lower/quantities.ts)', () => {
  const OOZE = "At the beginning of your upkeep, you may pay {X}, where X is the number of cards in your hand. If you don't, ~ deals X damage to you.";
  it('is the number the payment was offered for', () => {
    const f = face('Creature — Ooze', OOZE);
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"times":{"q":"zoneSize","zone":"hand","of":{"ref":"you"}}');
    expect(s).toContain('"else":[{"op":"damage","source":{"ref":"self"},"to":{"ref":"you"},"amount":{"q":"zoneSize","zone":"hand","of":{"ref":"you"}}}]');
  });
  it('the negative cases: the X is not carried into "If you do" (the payment may have changed the number), nor into a sentence after an unrelated one', () => {
    expect(fullyAutomated(face('Creature — Ooze', 'At the beginning of your upkeep, you may pay {X}, where X is the number of cards in your hand. If you do, ~ deals X damage to target player.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Ooze', "At the beginning of your upkeep, you may pay {X}, where X is the number of cards in your hand. If you don't, draw a card. ~ deals X damage to you."))).toBe(false);
  });
});

describe('edh-b-17: "tap all A or untap all B", "destroy all A or all B": one of two instructions chosen on resolution (CR 608.2d)', () => {
  it('"destroy all A or all B" is the choice, never the union "all A and all B" (template priority)', () => {
    const f = face('Sorcery', 'Destroy all Elves or all Goblins.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"options":["first","second"]');
    expect(JSON.stringify(f.abilities)).not.toContain('"union"');
  });
  it('the negative cases: "and" stays the union; "destroy all artifacts or enchantments" stays one group', () => {
    expect(JSON.stringify(face('Sorcery', 'Destroy all Elves and all Goblins.').abilities)).not.toContain('"chooseValue"');
    expect(JSON.stringify(face('Sorcery', 'Destroy all artifacts or enchantments.').abilities)).toBe(JSON.stringify(face('Sorcery', 'Destroy all artifacts and enchantments.').abilities).replace(' and ', ' or '));
  });
  it('the comma form of edh-perms-24 keeps its template; the form without a comma is the same JSON', () => {
    const a = face('Sorcery', 'Tap all untapped Elves you control, or untap all tapped Elves you control.');
    const b = face('Sorcery', 'Tap all untapped Elves you control or untap all tapped Elves you control.');
    expect(a.templatesUsed).toContain('eff.edhpm24.instructionChoice.tapOrUntap');
    expect(b.templatesUsed).toContain('eff.edhb17.instructionChoice.tapOrUntap.noComma');
    expect(jsonKey(b.abilities)).toBe(jsonKey(a.abilities));
  });
});
