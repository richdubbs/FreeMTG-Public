/**
 * edh-j-317: the template data of parser/templates/zz-cloud/edh-j-317.json (Nick Fury, Spymaster). Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings
 * (design 6.10). The behavior is in edh-j-317-scenarios.test.ts. CR cites are from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ317 from '../../../src/parser/templates/zz-cloud/edh-j-317.json';
import review from '../../m5/golden/cards/edh-j-317-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhJ317 as Template[];
const MECH_COUNT = 1;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one
 * card, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'rid.edhj317.enters.tapped.attacking.gains': ['Nick Fury, Spymaster'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

const parsedWith = (_t: Template, text: string) => parseCard(card('Example Relic', 'Legendary Creature — Hellion', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;

describe('edh-j-317 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-j-317.json, path order: after edh-j-3, before edh-j-34) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-317.json');
    expect(files.indexOf('zz-cloud/edh-j-317.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-j-3.json'));
    expect(files.indexOf('zz-cloud/edh-j-317.json')).toBeLessThan(files.indexOf('zz-cloud/edh-j-34.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhj317.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rid|kw|cm|rst|trg|rep)\.edhj317\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(9);
    }
  });
  it('design 6.9: a stable template has its evidence: the one card that prints the wording (a recorded deviation), by hand against its Oracle text', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH.filter((x) => x.status === 'stable')) {
      const cards = golden.filter((g) => g.verified.includes(`(${t.id}`) || g.verified.includes(` ${t.id}`) || g.verified.includes(`${t.id},`)).map((g) => g.card);
      for (const n of NARROW[t.id] ?? []) expect(cards, t.id).toContain(n);
      expect(NARROW[t.id], t.id).toBeDefined();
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

describe('edh-j-317 guard G9 (design 6.8): examples and counter-examples', () => {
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
  const swaps: [RegExp, string][] = [[/\bwrong\b/, 'right'], [/\bhand\b/, 'graveyard'], [/\bX\b/, 'two'], [/\bcreatures\b/, 'artifacts'], [/\byour\b/, 'their'], [/\byou\b/, 'target player']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-j-317 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-j-317 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?\b/.test(words[i + 1] ?? '')) return; // a counter's kind is any word (CR 122.1)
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

describe.skipIf(index === null)('edh-j-317 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-317 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
    // the examples of these templates ARE the one wording the one card prints: a narrow wording (design 6.9 deviation), so a line equal to it is expected for the card named
    expect(verbatim).toEqual([]);
  }, 120_000);
});

describe('edh-j-317 hole reading (CR 500.1, 503.1, 603.4; Shape of the Wiitigo): "it attacked or blocked since your last upkeep"', () => {
  const aura = (text: string) => parseCard(card('Example Aura', 'Enchantment — Aura', `Enchant creature\n${text}`, { mana_cost: '{1}{G}' }), OPTS).faces[0]!;
  it('reads the pair of history entries since the last upkeep; this turn, a different window or another subject are other readings', () => {
    const ok = aura('At the beginning of your upkeep, put a +1/+1 counter on enchanted creature if it attacked or blocked since your last upkeep. Otherwise, remove a +1/+1 counter from it.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('sinceYourLastUpkeep');
    const turn = aura('At the beginning of your upkeep, put a +1/+1 counter on enchanted creature if it attacked or blocked this turn. Otherwise, remove a +1/+1 counter from it.');
    expect(JSON.stringify(turn.abilities)).not.toContain('sinceYourLastUpkeep');
    expect(fullyAutomated(aura('At the beginning of your upkeep, put a +1/+1 counter on enchanted creature if it attacked or blocked since the last upkeep. Otherwise, remove a +1/+1 counter from it.'))).toBe(false);
    expect(fullyAutomated(aura('At the beginning of your upkeep, put a +1/+1 counter on enchanted creature if it attacked since your last upkeep. Otherwise, remove a +1/+1 counter from it.'))).toBe(false);
  });
});

describe('edh-j-317 lowering (CR 107.3, 601.2b, 601.2i; Spoils of War): a first sentence "X is the number of ... as you cast this spell."', () => {
  const spell = (cost: string, text: string) => parseCard(card('Example Spell', 'Sorcery', text, { mana_cost: cost }), OPTS).faces[0]!;
  const lead = 'X is the number of artifact and/or creature cards in your graveyard as you cast this spell.';
  const opp = "X is the number of artifact and/or creature cards in an opponent's graveyard as you cast this spell.";
  it('defines the X of the cost when the card has one and the number is read as the spell is cast', () => {
    const ok = spell('{X}{G}', `${lead}\nDistribute X +1/+1 counters among any number of target creatures.`);
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"xIs"');
  });
  it("is automated for 'an opponent's graveyard' (one opponent's, ruling 2008-08-01; edh-j-391: the caster picks which) and stays manual for a count of anything else an opponent has", () => {
    expect(fullyAutomated(spell('{X}{G}', `${opp}\nDistribute X +1/+1 counters among any number of target creatures.`))).toBe(true);
    expect(fullyAutomated(spell('{X}{G}', "X is the number of creature cards in your opponents' graveyards as you cast this spell.\nDistribute X +1/+1 counters among any number of target creatures."))).toBe(false);
    expect(fullyAutomated(spell('{X}{G}', "X is the number of creatures an opponent controls as you cast this spell.\nDistribute X +1/+1 counters among any number of target creatures."))).toBe(false);
    expect(fullyAutomated(spell('{X}{G}', "X is the number of creature cards in an opponent's hand as you cast this spell.\nDistribute X +1/+1 counters among any number of target creatures."))).toBe(false);
  });
  it('stays manual without an {X} in the cost, with a number not read as cast, with "X can\'t be 0." or when no instruction reads X', () => {
    expect(fullyAutomated(spell('{3}{G}', `${lead}\nDistribute X +1/+1 counters among any number of target creatures.`))).toBe(false);
    expect(fullyAutomated(spell('{X}{G}', 'X is the number of artifact cards in an opponent\'s graveyard.\nDistribute X +1/+1 counters among any number of target creatures.'))).toBe(false);
    expect(fullyAutomated(spell('{X}{G}', `${lead}\nDistribute X +1/+1 counters among any number of target creatures.\nX can't be 0.`))).toBe(false);
    expect(fullyAutomated(spell('{X}{G}', `${lead}\nDraw a card.`))).toBe(false);
  });
});
