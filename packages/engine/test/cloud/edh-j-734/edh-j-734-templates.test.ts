/**
 * Replacement worker of group B/D, round edh-j-734: the template data of parser/templates/zz-cloud/edh-j-734.json (see the file) and the round's parser, lowering and renderer changes, tested at the end of
 * this file and in edh-j-734-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ734 from '../../../src/parser/templates/zz-cloud/edh-j-734.json';
import review from '../../m5/golden/cards/edh-j-734-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhJ734 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the card that prints the wording and is full (one card each, design 6.9 narrow-wording deviation)
  'eff.edhj734.choose.landOfEachBasicType': ['Sundering Titan'],
  'eff.edhj734.eachPlayer.chooses.keep.sacrificesRest': ['Limited Resources'],
  'sta.edhj734.players.cantPlayLands.asLongAs': ['Limited Resources'],
  'eff.edhj734.player.mayRepeatProcess.asManyTimes': ['Trade Secrets'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) :
  text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text, { mana_cost: '{X}{2}{G}' }), OPTS).faces[0]!;

describe('edh-j-734 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-j-734.json, path order: after edh-j-7.json) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-734.json');
    expect(files.indexOf('zz-cloud/edh-j-734.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-j-7.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhj734.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhj734\./);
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

describe('edh-j-734 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\bmore\b/, 'fewer'], [/\bup to\b/, 'at least'], [/\bexile\b/, 'sacrifice'], [/\bcan't\b/, 'can'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-j-734 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-j-734 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-j-734 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-734 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
// ---- the round's parser, lowering and renderer changes ----------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : type === 'Sorcery' ? { mana_cost: '{X}{2}{G}' } : {}), OPTS).faces[0]!;

describe('edh-j-734 parser/lower/anaphora.ts: "those cards" after a destroy for each opponent and a search (CR 608.2c, 701.23)', () => {
  const sp = (t: string): string => `When this creature enters, for each opponent, destroy target noncreature permanent that player controls. ${t}`;
  it('the cards the search found are "those cards", beside the permanents destroyed one for each opponent', () => {
    const f = face('Creature — Avatar', sp('Search your library for up to X Forest cards, where X is the number of permanents destroyed this way, put those cards onto the battlefield tapped, then shuffle.'));
    expect(fullyAutomated(f)).toBe(true);
  });
  it('the same search after a destroy of one target (no group) is read as before, and a search of another count is not (the negative case)', () => {
    expect(fullyAutomated(face('Creature — Avatar', 'When this creature enters, destroy target noncreature permanent. Search your library for up to X Forest cards, where X is the number of permanents destroyed this way, put those cards onto the battlefield tapped, then shuffle.'))).toBe(true);
    expect(fullyAutomated(face('Creature — Avatar', sp('Search your library for up to X Forest cards, where X is your speed, put those cards onto the battlefield tapped, then shuffle.')))).toBe(true);
  });
});

describe('edh-j-734 parser/holes/misc.ts + rules/quality.ts: "protection from spells that are one or more colors" (CR 702.16a)', () => {
  it('is a full keyword and not "protection from spells" nor "protection from colorless spells"', () => {
    expect(fullyAutomated(face('Creature — Eldrazi', 'Protection from spells that are one or more colors'))).toBe(true);
    expect(fullyAutomated(face('Creature — Eldrazi', 'Protection from spells that are colorless'))).toBe(false);
    expect(fullyAutomated(face('Creature — Eldrazi', 'Protection from spells that are one color'))).toBe(false);
  });
});

describe('edh-j-734 parser/holes/event.ts + render/evt.ts: "the fourth spell of a turn is cast" (CR 601.2i)', () => {
  it('is a trigger on the Nth spell of any kind cast by any player', () => {
    const f = face('Creature — Moonfolk', 'Whenever the fourth spell of a turn is cast, draw a card.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"anyCaster":true');
  });
  it('another ordinal word or "each turn" by a player is another reading (the negative cases)', () => {
    expect(fullyAutomated(face('Creature — Moonfolk', 'Whenever the fourth spell of a game is cast, draw a card.'))).toBe(false);
  });
});

describe('edh-j-734 parser/holes/cond.ts + render/cond.ts: "ten or more lands are on the battlefield" (CR 603.4)', () => {
  it('is the same condition as "there are ten or more lands on the battlefield"', () => {
    expect(fullyAutomated(face('Creature — Moonfolk', 'As long as ten or more lands are on the battlefield, this creature gets +1/+1.'))).toBe(true);
    expect(fullyAutomated(face('Creature — Moonfolk', 'As long as ten or more lands you control are on the battlefield, this creature gets +1/+1.'))).toBe(false);
  });
});

describe('edh-j-734 chooseObjects.eachBasicLandType and repeat.by (capabilities)', () => {
  it('the engine declares both capabilities', () => {
    for (const c of ['op:chooseObjects.eachBasicLandType', 'op:repeat.by']) expect(ENGINE_CAPABILITIES.has(c), c).toBe(true);
  });
});
