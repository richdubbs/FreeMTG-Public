/**
 * Commander group F, round edh-f-3 (EDHREC top 30,000, list lanes-2026-11-10/edh-f-3.txt): the template data of parser/templates/zz-cloud/edh-f-3.json (see the file) and the
 * round's parser, engine and renderer changes. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example
 * does not parse or parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhF3 from '../../../src/parser/templates/zz-cloud/edh-f-3.json';
import review from '../../m5/golden/cards/edh-f-3-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhF3 as Template[];
const MECH_COUNT = 6;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'sta.edhf3.self.cantAttack.unlessSacrificeN': ['Leviathan'],
  'sta.edhf3.self.cantAttack.unlessGreaterPowerAlso': ['Okk'],
  'sta.edhf3.self.cantBlock.unlessGreaterPowerAlso': ['Okk'],
  'eff.edhf3.gameIsADraw': ['Divine Intervention'],
  'eff.edhf3.if.highestLifeWins.tiedDraw': ['Celestial Convergence'],
  'sta.edhf3.player.cantVentureMoreThanOnce': ['Keen-Eared Sentry'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-f-3 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-f-3.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-f-3.json');
    expect(files.indexOf('zz-cloud/edh-f-3.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-f-3.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhf3.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhf3\./);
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

describe('edh-f-3 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-f-3 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-f-3 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-f-3 design 6.10 (local index): synthetic examples', () => {
  it('no edh-f-3 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const json = (type: string, text: string): string => JSON.stringify(face(type, text).abilities);
const LESSER = '"power":{"op":"<","value":{"q":"stat","stat":"power","of":{"ref":"event","role":"subject"}}}';

describe('edh-f-3 parser: block events that compare power with the event\'s own creature (parser/holes/event.ts, CR 509.3b-c, 208.1)', () => {
  it('"becomes blocked by a creature with lesser power": the blocker\'s power is lower than that of the attacker, the event\'s subject', () => {
    const f = face('Enchantment', 'Whenever a creature becomes blocked by a creature with lesser power, destroy the blocking creature.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain(`"by":{"types":["Creature"],${LESSER}}`);
  });
  it('"blocks a creature with lesser power": the attacker\'s power is lower than that of the blocker, the event\'s subject; "the attacking creature" is that attacker', () => {
    const f = face('Enchantment', 'Whenever a creature blocks a creature with lesser power, destroy the attacking creature.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain(`"attacker":{"types":["Creature"],${LESSER}}`);
    expect(JSON.stringify(f.abilities)).toContain('"what":{"ref":"event","role":"attacker"}');
  });
  it('the object\'s own block trigger reads the same way', () => {
    expect(json('Creature — Wall', 'Whenever ~ blocks a creature with lesser power, destroy that creature.')).toContain(LESSER);
    expect(fullyAutomated(face('Creature — Wall', 'Whenever ~ blocks a creature, destroy the attacking creature.'))).toBe(true);
  });
  it('negatives: "greater power", "lesser toughness" and a description that already limits power stay unread; "the attacking creature" names nothing in a becomes-blocked or an attack trigger', () => {
    expect(fullyAutomated(face('Enchantment', 'Whenever a creature blocks a creature with greater power, destroy the attacking creature.'))).toBe(false);
    expect(fullyAutomated(face('Enchantment', 'Whenever a creature blocks a creature with lesser toughness, destroy the attacking creature.'))).toBe(false);
    expect(fullyAutomated(face('Enchantment', 'Whenever a creature becomes blocked by a creature with power 2 or less with lesser power, destroy the blocking creature.'))).toBe(false);
    expect(json('Enchantment', 'Whenever a creature becomes blocked by a creature, destroy the attacking creature.')).not.toContain('"role":"blocker"');
    expect(fullyAutomated(face('Enchantment', 'Whenever a creature becomes blocked by a creature, destroy the attacking creature.'))).toBe(false);
    expect(fullyAutomated(face('Enchantment', 'Whenever a creature attacks, destroy the attacking creature.'))).toBe(false);
  });
});

describe('edh-f-3 parser: "you remove the last <kind> counter from ~" (parser/holes/event.ts#youRemoveLastCounter, CR 122.1, 603.2)', () => {
  it('is the removal by the controller that leaves none of that kind on the permanent itself', () => {
    const f = face('Enchantment', 'When you remove the last doom counter from ~, draw a card.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('{"ev":"counters","change":"removed","kind":"doom","last":true,"on":{"self":true},"by":"you"}');
  });
  it('negatives: another player, another permanent, or no "last" is not this event', () => {
    expect(fullyAutomated(face('Enchantment', 'When an opponent removes the last doom counter from ~, draw a card.'))).toBe(false);
    expect(fullyAutomated(face('Enchantment', 'When you remove the last doom counter from a creature, draw a card.'))).toBe(false);
    expect(json('Enchantment', 'When you remove the last doom counter from ~, draw a card.')).not.toBe(json('Enchantment', 'When you remove a doom counter from ~, draw a card.'));
  });
});

describe('edh-f-3 sentence join: "the player with the highest life total wins the game" with its tie sentence (parser/lower/join-edhf3.ts, CR 104.2b, 104.4c)', () => {
  it('the two sentences are one nested instruction: the draw is inside the first condition', () => {
    const j = json('Sorcery', 'If you control no creatures, the player with the highest life total wins the game. If two or more players are tied for highest life total, the game is a draw.');
    expect(j).toContain('"then":[{"op":"if","cond":{"cond":"hasPlayer","who":{"ref":"extremePlayer","stat":"life","tied":true}},"then":[{"op":"drawGame"}],"else":[{"op":"winGame","who":{"ref":"extremePlayer","stat":"life"}}]}]');
  });
  it('negatives: the tie sentence alone, or after another sentence, is not read (never a draw whenever two players are tied)', () => {
    expect(fullyAutomated(face('Sorcery', 'If two or more players are tied for highest life total, the game is a draw.'))).toBe(false);
    expect(fullyAutomated(face('Sorcery', 'Draw a card. If two or more players are tied for highest life total, the game is a draw.'))).toBe(false);
    expect(fullyAutomated(face('Sorcery', 'If you control no creatures, the player with the highest life total wins the game.'))).toBe(false);
  });
});

describe('edh-f-3 capabilities: the new forms are registered, their other forms are not', () => {
  it('registers op:drawGame, the venture limit and the unless-also restrictions', () => {
    for (const c of ['op:drawGame', 'feature:restrict.max.venture', 'rule:venture', 'feature:restrict.unlessAlso.attack', 'feature:restrict.unlessAlso.block']) expect(ENGINE_CAPABILITIES.has(c), c).toBe(true);
    expect(ENGINE_CAPABILITIES.has('feature:restrict.unlessAlso.form')).toBe(false);
  });
  it('a venture ban without a limit, and a limit of two, are not automated', () => {
    expect(fullyAutomated(face('Creature — Human', "Each opponent can't venture into the dungeon."))).toBe(false);
    expect(fullyAutomated(face('Creature — Human', "Each opponent can't venture into the dungeon more than twice each turn."))).toBe(false);
  });
});
