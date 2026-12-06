/**
 * Commander group F, round edh-f-5: the template data of parser/templates/zz-cloud/edh-f-5.json (see the file) and the round's parser, renderer and engine changes, tested
 * at the end of this file and in edh-f-5-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhF5 from '../../../src/parser/templates/zz-cloud/edh-f-5.json';
import review from '../../m5/golden/cards/edh-f-5-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhF5 as Template[];
const MECH_COUNT = 1;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf5.create.forEachTimeRegenerated': ['Spiny Starfish'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-f-5 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-f-5.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-f-5.json');
    expect(files.indexOf('zz-cloud/edh-f-5.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-f-5.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhf5.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhf5\./);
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

describe('edh-f-5 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-f-5 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-f-5 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-f-5 design 6.10 (local index): synthetic examples', () => {
  it('no edh-f-5 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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




// ---- the round's parser, renderer and engine changes --------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const json = (type: string, text: string): string => JSON.stringify(face(type, text).abilities);

describe('edh-f-5 condition: "if it wasn\'t sacrificed" (parser/holes/cond.ts, effects/eval.ts#eventSacrificed; CR 701.21a, 603.4)', () => {
  it('is the negated eventSacrificed, read from the event, never a question to the player', () => {
    const t = "Whenever an artifact you control is put into a graveyard from the battlefield, if it wasn't sacrificed, draw a card.";
    expect(fullyAutomated(face('Artifact', t))).toBe(true);
    expect(json('Artifact', t)).toContain('"interveningIf":{"cond":"not","of":{"cond":"eventSacrificed"}}');
    expect(json('Artifact', t)).not.toContain('"cond":"ask"');
  });
  it('near misses stay manual or differ: "if it was sacrificed" is not offered, "if it wasn\'t destroyed" is not this condition', () => {
    for (const t of ["Whenever an artifact you control is put into a graveyard from the battlefield, if it wasn't destroyed, draw a card.", "Whenever an artifact you control is put into a graveyard from the battlefield, if it wasn't sacrificed this turn, draw a card."]) {
      expect(fullyAutomated(face('Artifact', t)) && json('Artifact', t).includes('eventSacrificed'), t).toBe(false);
    }
  });
});

describe('edh-f-5 condition: "a land you controlled was put into a graveyard from the battlefield this turn" (parser/holes/cond.ts#zoneHistory, render/cond.ts#zoneHistoryPhrase; CR 700.4, 603.10a)', () => {
  const lead = 'At the beginning of each end step, if ';
  it('is the history of a permanent of the description that left the battlefield for a graveyard under your control this turn; "died under your control" is the same JSON', () => {
    const a = json('Creature — Dwarf', `${lead}a land you controlled was put into a graveyard from the battlefield this turn, draw a card.`);
    expect(a).toContain('"interveningIf":{"cond":"happened","event":{"ev":"zoneChange","subject":{"types":["Land"],"controller":"you"},"from":"battlefield","to":"graveyard"},"scope":"turn"}');
    expect(fullyAutomated(face('Creature — Dwarf', `${lead}a land you controlled was put into a graveyard from the battlefield this turn, draw a card.`))).toBe(true);
    const b = json('Creature — Dwarf', `${lead}a creature died under your control this turn, draw a card.`);
    expect(b).toContain('"subject":{"types":["Creature"],"controller":"you"},"from":"battlefield","to":"graveyard"');
  });
  it('near misses stay manual or differ: another zone, another scope, an opponent\'s permanent, a count', () => {
    const base = json('Creature — Dwarf', `${lead}a land you controlled was put into a graveyard from the battlefield this turn, draw a card.`);
    for (const c of ['a land you controlled was put into a graveyard from the battlefield last turn', 'a land you controlled was put into your hand from the battlefield this turn', 'a land an opponent controlled was put into a graveyard from the battlefield this turn',
      'two or more lands you controlled were put into a graveyard from the battlefield this turn', 'a land you controlled was put into a graveyard from anywhere this turn']) {
      const t = `${lead}${c}, draw a card.`;
      expect(fullyAutomated(face('Creature — Dwarf', t)) && json('Creature — Dwarf', t) === base, t).toBe(false);
    }
  });
});

describe('edh-f-5 reference: "the top card of target player\'s graveyard" and the "that card" of its condition (parser/holes/object.ts#topCards, lower/anaphora.ts#topGraveyardCondMention, render/fold-edhf5.ts; CR 404.1, 404.2)', () => {
  const top = '{"ref":"topCards","player":{"ref":"target","id":"t0"},"count":1,"zone":"graveyard"}';
  it('"If the top card of target player\'s graveyard is a creature card, put that card on top of that player\'s library.": condition and move name the same card', () => {
    const t = "{T}: If the top card of target player's graveyard is a creature card, put that card on top of that player's library.";
    expect(fullyAutomated(face('Creature — Spirit', t))).toBe(true);
    expect(json('Creature — Spirit', t).split(top).length - 1).toBe(2);
    expect(json('Creature — Spirit', t)).toContain('"to":{"zone":"library","position":"top"}');
    expect(fullyAutomated(face('Creature — Spirit', '{T}: If the top card of your graveyard is a creature card, put that card on top of your library.'))).toBe(true);
  });
  it('near misses stay manual or differ: two cards, an opponent\'s graveyard without a target, "it" with no card named, the bottom of the library, another player\'s library', () => {
    const base = json('Creature — Spirit', "{T}: If the top card of target player's graveyard is a creature card, put that card on top of that player's library.");
    for (const t of ["{T}: If the top two cards of target player's graveyard are creature cards, put those cards on top of that player's library.",
      "{T}: If the top card of each player's graveyard is a creature card, put that card on top of that player's library.",
      "{T}: If the top card of target player's graveyard is a creature card, put that card on the bottom of that player's library.",
      "{T}: If the top card of target player's graveyard is a creature card, put that card on top of your library.",
      "{T}: If the top card of target player's library is a creature card, put that card on top of that player's library."]) {
      expect(fullyAutomated(face('Creature — Spirit', t)) && json('Creature — Spirit', t) === base, t).toBe(false);
    }
  });
  it('the "that card" of the condition is offered only inside its branch: a later sentence does not get it', () => {
    expect(fullyAutomated(face('Creature — Spirit', "{T}: If the top card of your graveyard is a creature card, draw a card. Put that card on top of your library."))).toBe(false);
  });
});

describe('edh-f-5 condition and count: "~ regenerated this turn", "for each time it regenerated this turn" (parser/holes/cond.ts#history, eff.edhf5.create.forEachTimeRegenerated; CR 701.19a)', () => {
  const ev = '{"ev":"action","verb":"regenerate","object":{"self":true}}';
  it('the condition is the turn\'s history of the object\'s own regenerations and needs the engine to write them (feature:ev.action.regenerate)', () => {
    const t = 'At the beginning of each end step, if this creature regenerated this turn, draw a card.';
    expect(fullyAutomated(face('Creature — Starfish', t))).toBe(true);
    expect(json('Creature — Starfish', t)).toContain(`"interveningIf":{"cond":"happened","event":${ev},"scope":"turn"}`);
    expect(ENGINE_CAPABILITIES.has('feature:ev.action.regenerate')).toBe(true);
  });
  it('review: "for each time it regenerated this turn" after an event with an object of its own is not read as the source (it stays manual)', () => {
    expect(fullyAutomated(face('Artifact — Equipment', 'Whenever equipped creature attacks, create a 1/1 green Saproling creature token for each time it regenerated this turn.\nEquip {2}'))).toBe(false);
    expect(fullyAutomated(face('Enchantment', 'Whenever a creature you control attacks, create a 1/1 green Saproling creature token for each time it regenerated this turn.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Starfish', 'When this creature dies, create a 1/1 green Saproling creature token for each time it regenerated this turn.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Starfish', 'At the beginning of your upkeep, create a 1/1 green Saproling creature token for each time it regenerated this turn.'))).toBe(true);
  });
  it('near misses stay manual: another object, another scope, "was regenerated"', () => {
    for (const c of ['a creature regenerated this turn', 'this creature regenerated last turn', 'this creature was regenerated this turn', 'enchanted creature regenerated this turn']) {
      const t = `At the beginning of each end step, if ${c}, draw a card.`;
      expect(fullyAutomated(face('Creature — Starfish', t)), t).toBe(false);
    }
  });
});
