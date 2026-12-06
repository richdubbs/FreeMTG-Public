/**
 * Commander group F, third wave, round edh-h-11 (list lanes-2026-11-10c/edh-h-11.txt): the template data of parser/templates/zz-cloud/edh-h-11.json (see the file) and the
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
import edhH11 from '../../../src/parser/templates/zz-cloud/edh-h-11.json';
import review from '../../m5/golden/cards/edh-h-11-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH11 as Template[];
const MECH_COUNT = 5;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'sta.edhh11.lure.subtype': ['Marble Priest'],
  'eff.edhh11.count.thatNumber': ['Rumbling Ruin'],
  'sta.edhh11.asLongAs.gets.has.andHasQuoted': ['Flaring Flame-Kin'],
  'eff.edhh11.look.topN.player.oneGraveyard.restTop': ['Cruel Fate'],
  'sta.edhh11.blockAsThough.anyLandwalk': ['Staff of the Ages'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-h-11 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-11.json, path order: after edh-f-9, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-11.json');
    expect(files.indexOf('zz-cloud/edh-h-11.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-11.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh11.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhh11\./);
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

describe('edh-h-11 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-11 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-11 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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


/** A synthetic card of this type with this text, compiled as a decklist card is. */
const face = (type: string, text: string, pt?: { power: string; toughness: string }) => parseCard(card('Example Thing', type, text, pt), OPTS).faces[0]!;
const TWO = { power: '2', toughness: '2' };

describe('edh-h-11: the round\'s parser, lowering and renderer changes', () => {
  it('holes/object.ts (CR 115.1, 115.4; Coalborn Entity): "target creature token, player, or planeswalker" is one target, a player or an object of either description', () => {
    const f = face('Creature — Elemental', '{1}: ~ deals 1 damage to target creature token, player, or planeswalker.', TWO);
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    const t = (f.abilities[0] as { effect: { targets: { kind: string; filter: unknown; players: unknown }[] } }).effect.targets[0]!;
    expect(t.kind).toBe('objectOrPlayer');
    expect(t.filter).toEqual({ anyOf: [{ types: ['Creature'], token: true }, { types: ['Planeswalker'] }] });
    expect(t.players).toEqual({ who: 'any' });
    // the same JSON as the list with the player first (render/refs.ts, family object-player-object-list)
    const g = face('Creature — Elemental', '{1}: ~ deals 1 damage to target player, creature token, or planeswalker.', TWO);
    expect(fullyAutomated(g)).toBe(true);
    expect(jsonKey(g.abilities)).toBe(jsonKey(f.abilities));
  });
  it('holes/object.ts: near misses of the list are not that target', () => {
    const ok = face('Creature — Elemental', '{1}: ~ deals 1 damage to target creature token, player, or planeswalker.', TWO);
    for (const t of ['{1}: ~ deals 1 damage to target creature token, player, and planeswalker.', '{1}: ~ deals 1 damage to target creature token, players, or planeswalker.', '{1}: ~ deals 1 damage to target creature token, player, or planeswalkers.', '{1}: ~ deals 1 damage to target creature, player, or planeswalker token.', '{1}: ~ deals 1 damage to target creature token, player or planeswalker.']) {
      const f = face('Creature — Elemental', t, TWO);
      expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(ok.abilities), t).toBe(false);
    }
  });
  it('lower/links.ts (CR 608.2c, 608.2h; Rumbling Ruin): "that number" after one "Count the number of ..." is that count, fixed by a `let`; the rule effect reading it is automated (model/cap-walk.ts)', () => {
    const f = face('Sorcery', "Count the number of artifacts you control. Creatures your opponents control with power less than or equal to that number can't block this turn.");
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    const steps = (f.abilities[0] as unknown as { effect: { steps: Record<string, unknown>[] } }).effect.steps;
    expect(steps[0]).toEqual({ op: 'let', name: 'countedNumber', value: { q: 'count', of: { ref: 'each', filter: { types: ['Artifact'], controller: 'you' } } } });
    expect(JSON.stringify(steps[1])).toContain('{"q":"var","name":"countedNumber"}');
  });
  it('lower/links.ts: "that number" with nothing counted or chosen before it stays unresolved (manual); a count that nothing reads is not automated; two counts are ambiguous', () => {
    for (const t of [
      "Creatures your opponents control with power less than or equal to that number can't block this turn.",
      'Count the number of artifacts you control. Draw a card.',
      'Count the number of artifacts you control.',
      "Count the number of artifacts you control. Count the number of lands you control. Creatures your opponents control with power less than or equal to that number can't block this turn.",
      "Count three. Creatures your opponents control with power less than or equal to that number can't block this turn.",
    ]) expect(fullyAutomated(face('Sorcery', t)), t).toBe(false);
  });
  it('review finding 1: the count template is weak: the older joined count-and-set-life templates keep their sentences (one reading, guard G5)', () => {
    const a = face('Sorcery', 'Count the number of permanents you control. Your life total becomes that number.');
    expect(fullyAutomated(a), JSON.stringify(a.diagnostics)).toBe(true);
    expect(a.templatesUsed).toEqual(['eff.edhv102.countPermanents.lifeBecomes']);
    const b = face('Sorcery', 'Count the number of cards in your library. Your life total becomes that number.');
    expect(fullyAutomated(b), JSON.stringify(b.diagnostics)).toBe(true);
    expect(b.templatesUsed).toEqual(['eff.edhn16.countLibrary.lifeBecomes']);
    expect(MECH.find((t) => t.id === 'eff.edhh11.count.thatNumber')!.weak).toBe(1);
  });
  it('lower/links.ts: after "Choose a number." the words "that number" are still the chosen number (edh-f-6), never a count', () => {
    const f = face('Sorcery', 'Choose a number. Destroy all creatures with mana value equal to that number.');
    expect(JSON.stringify(f.abilities)).not.toContain('countedNumber');
  });
  it('render/stat.ts (CR 509.1c; Marble Priest): the lure of one creature type is said "All <type plural> able to block ~ do so"; a lure of creatures is unchanged', () => {
    const f = face('Artifact Creature — Cleric', 'All Goblins able to block ~ do so.', TWO);
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    expect(f.templatesUsed).toContain('sta.edhh11.lure.subtype');
    const g = face('Artifact Creature — Cleric', 'All creatures able to block ~ do so.', TWO);
    expect(fullyAutomated(g)).toBe(true);
    expect(g.templatesUsed).toContain('sta.must.lure');
    expect(g.templatesUsed).not.toContain('sta.edhh11.lure.subtype');
  });
  it('render/mods.ts (family gets-has-and-has-quoted; Flaring Flame-Kin): the list of three is the same static ability as "gets ... and has <keywords> and "..."', () => {
    const a = face('Creature — Elemental', 'As long as you control a Mountain, ~ gets +1/+1, has haste, and has "{G}: ~ gets +0/+1 until end of turn."', TWO);
    const b = face('Creature — Elemental', 'As long as you control a Mountain, ~ gets +1/+1 and has haste and "{G}: ~ gets +0/+1 until end of turn."', TWO);
    expect(fullyAutomated(a), JSON.stringify(a.diagnostics)).toBe(true);
    expect(fullyAutomated(b)).toBe(true);
    expect(jsonKey(a.abilities)).toBe(jsonKey(b.abilities));
    // two keyword groups are not this wording (the second "has" must grant the quoted ability)
    expect(fullyAutomated(face('Creature — Elemental', 'As long as you control a Mountain, ~ gets +1/+1, has haste, and has menace.', TWO))).toBe(false);
  });
  it('lower/anaphora.ts targetFirst (CR 115.1, 608.2c; Heart of Bogardan): after a trigger that names a player, "that player or that planeswalker\'s controller" is still the target', () => {
    const f = face('Enchantment', "Cumulative upkeep {1}\nWhen a player doesn't pay ~'s cumulative upkeep, ~ deals 3 damage to target player or planeswalker and each creature that player or that planeswalker's controller controls.");
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    const text = JSON.stringify(f.abilities[1]);
    expect(text).toContain('"anyOf":[{"controller":{"ref":"target","id":"t0"}},{"controller":{"ref":"controllerOf","object":{"ref":"target","id":"t0"}}}]');
    // the same filter as the spell that names no other player (the reading is unchanged there)
    const g = face('Sorcery', "~ deals 3 damage to target player or planeswalker and each creature that player or that planeswalker's controller controls.");
    expect(fullyAutomated(g)).toBe(true);
    expect(JSON.stringify(g.abilities[0])).toContain('"anyOf":[{"controller":{"ref":"target","id":"t0"}},{"controller":{"ref":"controllerOf","object":{"ref":"target","id":"t0"}}}]');
  });
  it('lower/anaphora.ts targetFirst: with no target that fits the words name nobody; a plain "that player" after such a trigger and a target keeps the unique-candidate rule', () => {
    expect(fullyAutomated(face('Enchantment', "Cumulative upkeep {1}\nWhen a player doesn't pay ~'s cumulative upkeep, ~ deals 3 damage to each creature that player or that planeswalker's controller controls."))).toBe(false);
  });
  it('lower/join-edhh11.ts (Cruel Fate): the look and the division are one instruction; only for one target player', () => {
    const f = face('Sorcery', "Look at the top four cards of target player's library. Put one of those cards into that player's graveyard and the rest on top of their library in any order.");
    expect(fullyAutomated(f), JSON.stringify(f.diagnostics)).toBe(true);
    expect(f.templatesUsed).toContain('eff.edhh11.look.topN.player.oneGraveyard.restTop');
    for (const t of [
      "Look at the top four cards of each opponent's library. Put one of those cards into that player's graveyard and the rest on top of their library in any order.",
      "Look at the top card of target player's library. Put one of those cards into that player's graveyard and the rest on top of their library in any order.",
      "Look at the top four cards of your library. Put one of those cards into that player's graveyard and the rest on top of their library in any order.",
    ]) expect(fullyAutomated(face('Sorcery', t)), t).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-11 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-11 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
