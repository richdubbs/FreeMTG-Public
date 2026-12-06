/**
 * Commander group E, part K=1, round edh-m-16 (EDHREC top 30,000 leftovers): the template data of parser/templates/zz-cloud/edh-m-16.json (see the file) and the round's parser, lowering, engine and renderer
 * changes, tested at the end of this file and in edh-m-16-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhM16 from '../../../src/parser/templates/zz-cloud/edh-m-16.json';
import review from '../../m5/golden/cards/edh-m-16-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhM16 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'sta.edhm16.enters.chooseOneOfTwoColors': ["Mangara's Equity"],
  'eff.edhm16.forEach.preventCombatDamageUnlessControllerPays': ['Heroism'],
  'eff.edhm16.may.havePlayerPlayWithHandRevealed': ['Stromgald Spy'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Enchantment Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Enchantment', text), OPTS).faces[0]!;

describe('edh-m-16 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-m-16.json, path order: after edh-k-9.json, before edh-mana-keywords-1.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-m-16.json');
    expect(files.indexOf('zz-cloud/edh-m-16.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-k-9.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 16; ids are *.edhm16.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhm16\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(16);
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

describe('edh-m-16 guard G9 (design 6.8): examples and counter-examples', () => {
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
  const swaps: [RegExp, string][] = [[/\btwo\b/, 'three'], [/\bthree\b/, 'four'], [/\bbottom\b/, 'top'], [/\bgraveyard\b/, 'hand'], [/\bhand\b/, 'graveyard'], [/\bscrying\b/, 'surveilling'], [/\bopponent\b/, 'player'], [/\bcolor\b/, 'type']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-m-16 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

/** Does word `i` of the example lie in an ability word, the label before " — " at the start of its line (CR 207.2c)? */
function inLabel(text: string, words: readonly string[], i: number): boolean {
  const at = words.slice(0, i).join(' ').length + (i > 0 ? 1 : 0);
  const lineStart = text.lastIndexOf('\n', at) + 1;
  const dash = text.indexOf(' — ', lineStart);
  const lineEnd = text.indexOf('\n', lineStart);
  return dash >= 0 && (lineEnd < 0 || dash < lineEnd) && at < dash;
}

describe('edh-m-16 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?[.,]?$/.test(words[i + 1] ?? '')) return; // a counter kind is any word (CR 122.1b: a counter with a name no rule defines is allowed)
          if (inLabel(e.text, words, i)) return; // an ability word ("Quiet Hoard — ...") is a label the parser ignores (CR 207.2c): no word of the ability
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

describe.skipIf(index === null)('edh-m-16 design 6.10 (local index): synthetic examples', () => {
  it('no edh-m-16 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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



describe('edh-m-16 parser, lowering and render', () => {
  const ench = (text: string) => parseCard(card('Example Law', 'Enchantment', text), OPTS).faces[0]!;
  const EQ = 'As ~ enters, choose black or red.\nWhenever a creature of the chosen color deals damage to you or a white creature you control, ~ deals that much damage to that creature.';
  it('the two-color choice feeds "the chosen color" of the face\'s other abilities, and without the choice that trigger stays manual', () => {
    expect(fullyAutomated(ench(EQ))).toBe(true);
    expect(fullyAutomated(ench(EQ.split('\n')[1]!))).toBe(false);
  });
  it('only two colors, named by their color words, make the choice: three colors, a type and "and" do not', () => {
    for (const bad of ['As ~ enters, choose black, red, or green.', 'As ~ enters, choose black or goblin.', 'As ~ enters, choose black and red.']) expect(fullyAutomated(ench(`${bad}\n${EQ.split('\n')[1]!}`)), bad).toBe(false);
  });
  it('"that creature" in the damage trigger is the creature that dealt the damage, never the white creature that was dealt it (the damage goes to the event source)', () => {
    const t = ench(EQ).abilities[1] as unknown as { effect: { steps: { op: string; to: unknown }[] } };
    expect(t.effect.steps[0]!.to).toEqual({ ref: 'event', role: 'source' });
  });
  it('"unless its controller pays" with "for each" needs the cost and its controller: "unless you pay" and a missing cost stay manual', () => {
    const H = 'Sacrifice a white creature: For each attacking red creature, prevent all combat damage that would be dealt by that creature this turn unless its controller pays {2}{R}.';
    expect(fullyAutomated(ench(H))).toBe(true);
    expect(fullyAutomated(ench(H.replace('its controller pays', 'you pay')))).toBe(false);
    expect(fullyAutomated(ench(H.replace(' unless its controller pays {2}{R}', '')))).toBe(false);
  });
  it('a hand revealed for a while names the player, may only be chosen by you, and a plain "play with your hand revealed" keeps its older reading', () => {
    const S = 'Whenever ~ attacks and isn\'t blocked, you may have defending player play with their hand revealed for as long as ~ remains on the battlefield.';
    const spy = (text: string) => parseCard(card('Example Spy', 'Creature — Human Rogue', text, { power: '1', toughness: '1' }), OPTS).faces[0]!;
    expect(fullyAutomated(spy(S))).toBe(true);
    expect(fullyAutomated(spy(S.replace('you may have defending player play', 'defending player may play')))).toBe(false);
    expect(fullyAutomated(spy(S.replace('their hand', 'their library')))).toBe(false);
  });
});
