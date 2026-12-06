/**
 * Commander group E, part K=1, round edh-k-21 (EDHREC top 30,000 leftovers): the template data of parser/templates/zz-cloud/edh-k-21.json (see the file) and the round's parser, lowering, engine and renderer
 * changes, tested at the end of this file and in edh-k-21-scenarios.test.ts.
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
import edhK21 from '../../../src/parser/templates/zz-cloud/edh-k-21.json';
import review from '../../m5/golden/cards/edh-k-21-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhK21 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'sta.edhk21.self.castFromExile.asLongAs': ['Lukka, Coppercoat Outcast'],
  'eff.edhk21.mayGiveControl.joinAttack': ['Tahngarth, First Mate'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Enchantment Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Enchantment', text), OPTS).faces[0]!;

describe('edh-k-21 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-k-21.json, path order: after edh-k-20.json, before edh-k-22.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-k-21.json');
    expect(files.indexOf('zz-cloud/edh-k-21.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-k-20.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 21; ids are *.edhk21.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhk21\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(21);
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

describe('edh-k-21 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-k-21 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-k-21 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-k-21 design 6.10 (local index): synthetic examples', () => {
  it('no edh-k-21 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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



describe('edh-k-21 parser, join, fold and render', () => {
  const walker = (text: string) => parseCard(card('Example Walker', 'Legendary Planeswalker — Lukka', text), OPTS).faces[0]!;
  const creat = (text: string) => parseCard(card('Example Minotaur', 'Legendary Creature — Minotaur', text, { power: '4', toughness: '5' }), OPTS).faces[0]!;
  const EXILE = 'Exile target creature you control, then reveal cards from the top of your library until you reveal a creature card with greater mana value. Put that card onto the battlefield and the rest on the bottom of your library in a random order.';
  it('bare "greater mana value" is more than the one target the ability exiled first (links.ts); with nothing exiled, no target, or another first step it stays manual', () => {
    expect(fullyAutomated(walker('-2: ' + EXILE))).toBe(true);
    expect(fullyAutomated(walker('-2: ' + EXILE.replace('Exile target creature you control', 'Destroy target creature you control')))).toBe(false);
    expect(fullyAutomated(walker('-2: Reveal cards from the top of your library until you reveal a creature card with greater mana value. Put that card onto the battlefield and the rest on the bottom of your library in a random order.'))).toBe(false);
    expect(fullyAutomated(walker('-2: ' + EXILE.replace('greater', 'lesser')))).toBe(false);
    expect(fullyAutomated(walker('-2: ' + EXILE.replace('Exile target creature you control', 'Exile two target creatures you control')))).toBe(false);
  });
  it('the three sentences of the control change are one instruction (join-edhk21.ts, fold-edhk21.ts); a change of player, duration or choice leaves it manual', () => {
    const T = 'Whenever an opponent attacks with one or more creatures, if Example Minotaur is tapped, you may have that opponent gain control of Example Minotaur until end of combat. If you do, choose a player or planeswalker that opponent is attacking. Example Minotaur is attacking that player or planeswalker.';
    expect(fullyAutomated(creat(T))).toBe(true);
    expect(fullyAutomated(creat(T.replace('until end of combat', 'until end of turn')))).toBe(false);
    expect(fullyAutomated(creat(T.replace('a player or planeswalker', 'a player')))).toBe(false);
    expect(fullyAutomated(creat(T.replace('If you do, choose', 'Choose')))).toBe(false);
    expect(fullyAutomated(creat(T.replace('you may have that opponent', 'you may have target opponent')))).toBe(false);
  });
  it('the static "you may cast ~ from exile as long as <condition>" is the permit only for the card itself, from exile', () => {
    const S = (t: string) => parseCard(card('Example Relic', 'Enchantment Creature — Construct', t, { power: '2', toughness: '2' }), OPTS).faces[0]!;
    expect(fullyAutomated(S('You may cast this card from exile as long as you control a planeswalker.'))).toBe(true);
    expect(fullyAutomated(S('You may cast this card from your library as long as you control a planeswalker.'))).toBe(false);
    expect(fullyAutomated(S('You may cast target card from exile as long as you control a planeswalker.'))).toBe(false);
  });
});
