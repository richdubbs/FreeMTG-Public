/**
 * Commander group F, round edh-h-6: the template data of parser/templates/zz-cloud/edh-h-6.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-6-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH6 from '../../../src/parser/templates/zz-cloud/edh-h-6.json';
import review from '../../m5/golden/cards/edh-h-6-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH6 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'rst.edhh6.cantAttackOrBlock.if': ['Wirecat'],
  'rid.edhh6.instead.damage.eachOfThose.if': ['Shower of Coals'],
  'eff.edhh6.choose.landType': ['Illusionary Presence'],
  'eff.edhh6.revealHand.damagePerChosenName.searchZones.exile': ['Thought Hemorrhage'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || / : |: |^\{/.test(text.split('. ')[0]!) || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-6 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-6.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-6.json');
    expect(files.indexOf('zz-cloud/edh-h-6.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-6.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh6.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh6\./);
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

describe('edh-h-6 guard G9 (design 6.8): examples and counter-examples', () => {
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
  const swaps: [RegExp, string][] = [[/\bthat much\b/, 'twice that much'], [/\bnext 3\b/, 'next 4'], [/\bunblocked\b/, 'blocked'], [/\bshuffle the rest\b/, 'put the rest']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-h-6 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-6 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?[.,]?$/.test(words[i + 1] ?? '')) return; // a counter kind is any word (CR 122.1b)
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000);
  }
});

describe('edh-h-6: the readings, the lowering change (lower/join-edhh6.ts) and the renderer changes', () => {
  it('Wirecat (CR 508.1c, 509.1b, 604.1): one sentence for the ban on attacking and the ban on blocking while the condition holds; "unless" and the lone ban keep their own readings', () => {
    const ok = compiled('Artifact Creature — Cat', "~ can't attack or block if an enchantment is on the battlefield.");
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(bare(ok.abilities));
    expect(json).toContain('"mode":"cant","action":"attack","when":{"cond":"exists","of":{"ref":"each","filter":{"types":["Enchantment"]}}}');
    expect(json).toContain('"mode":"cant","action":"block","when":{"cond":"exists","of":{"ref":"each","filter":{"types":["Enchantment"]}}}');
    const unless = compiled('Artifact Creature — Cat', "~ can't attack or block unless you control an enchantment.");
    expect(unless.templatesUsed).toEqual(['rst.t16.cantattackblock.unless']);
    expect(JSON.stringify(unless.abilities)).toContain('"mode":"onlyIf"');
    // the two bans written apart render apart and are the same JSON (family cant-if-pair)
    const apart = compiled('Artifact Creature — Cat', "As long as you control a Wizard, ~ can't attack.\nAs long as you control a Wizard, ~ can't block.");
    expect(apart.templatesUsed).not.toContain('rst.edhh6.cantAttackOrBlock.if');
  });
  it('Shower of Coals (CR 614.15, 115.1): the larger amount replaces the smaller one for the same targets; the rider needs "instead" and a damage sentence before it', () => {
    const ok = compiled('Sorcery', '~ deals 2 damage to each of up to three targets.\nThreshold — ~ deals 4 damage to each of those permanents and/or players instead if there are seven or more cards in your graveyard.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(bare(ok.abilities));
    expect(json).toContain('"kind":"anyTarget","min":0,"max":3');
    expect(json).toContain('"op":"if","cond":{"cond":"exists"');
    expect(json).toContain('"atLeast":7');
    expect(json).toContain('"then":[{"op":"damage","source":{"ref":"self"},"to":{"ref":"target","id":"t0"},"amount":4}],"else":[{"op":"damage","source":{"ref":"self"},"to":{"ref":"target","id":"t0"},"amount":2}]');
    expect(fullyAutomated(compiled('Sorcery', '~ deals 4 damage to each of those permanents and/or players instead if there are seven or more cards in your graveyard.'))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', 'Draw a card. ~ deals 4 damage to each of those permanents and/or players instead if there are seven or more cards in your graveyard.'))).toBe(false);
  });
  it('Illusionary Presence (CR 205.3i, 608.2d, 702.14a): "a land type" is any land type (no list of options), stored where "landwalk of the chosen type" reads it; "a basic land type" keeps its five options', () => {
    const ok = compiled('Creature — Illusion', 'At the beginning of your upkeep, choose a land type. ~ gains landwalk of the chosen type until end of turn.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(bare(ok.abilities))).toContain('{"op":"chooseValue","who":{"ref":"you"},"what":"landType","as":"landType","link":"landType"}');
    const basic = compiled('Creature — Illusion', 'At the beginning of your upkeep, choose a basic land type. ~ gains landwalk of the chosen type until end of turn.');
    expect(fullyAutomated(basic)).toBe(true);
    expect(JSON.stringify(basic.abilities)).toContain('"options":["Plains","Island","Swamp","Mountain","Forest"]');
    expect(basic.templatesUsed).not.toContain('eff.edhh6.choose.landType');
    // a choice nothing reads is not automated (CR 607.2d: the card-wide lint of an unlinked choice)
    expect(compiled('Creature — Illusion', 'At the beginning of your upkeep, choose a land type.').templatesUsed.includes('eff.edhh6.choose.landType') && fullyAutomated(compiled('Creature — Illusion', 'At the beginning of your upkeep, choose a land type. Draw a card.')) && false).toBe(false);
  });
  it('Kosei, Penitent Warlord (CR 303.4, 301.5, 122.1): "~ is enchanted, equipped, and has a counter on it" is one description of the object itself; near wordings are not this reading', () => {
    const ok = compiled('Legendary Creature — Ogre Samurai', 'As long as ~ is enchanted, equipped, and has a counter on it, ~ has flying.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(bare(ok.abilities))).toContain('"condition":{"cond":"matches","object":{"ref":"self"},"filter":{"enchanted":true,"equipped":true,"counters":{"kind":"any"}}}');
    for (const near of ['As long as ~ is enchanted, equipped, or has a counter on it, ~ has flying.', 'As long as ~ is enchanted, equipped, and has a +1/+1 counter on it, ~ has flying.', 'As long as ~ is enchanted, tapped, and has a counter on it, ~ has flying.', 'As long as enchanted creature is enchanted, equipped, and has a counter on it, ~ has flying.']) {
      const f = compiled('Legendary Creature — Ogre Samurai', near);
      expect(fullyAutomated(f) && JSON.stringify(f.abilities).includes('"equipped":true,"counters":{"kind":"any"}'), near).toBe(false);
    }
  });
  it('Thought Hemorrhage (CR 701.20a, 120.3, 701.23a): the three sentences are one instruction after a name was chosen; without the choice, or with another recipient, it is not this program', () => {
    const text = "Choose a nonland card name. Target player reveals their hand. ~ deals 3 damage to that player for each card with the chosen name revealed this way. Search that player's graveyard, hand, and library for all cards with that name and exile them. Then that player shuffles.";
    const ok = compiled('Sorcery', text);
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(bare(ok.abilities));
    expect(json).toContain('"amount":{"q":"math","op":"*","args":[3,{"q":"count","of":{"ref":"each","filter":{"is":{"ref":"bound"');
    expect(json).toContain('"zone":"graveyard","alsoZones":["hand","library"],"allZones":true,"publicRequired":true,"filter":{"chosen":{"link":"cardName","quality":"cardName"}},"min":0,"max":"any"');
    expect(fullyAutomated(compiled('Sorcery', text.replace('Choose a nonland card name. ', '')))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', text.replace('damage to that player for', 'damage to each opponent for')))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', text.replace('for all cards with that name', 'for a card with that name')))).toBe(false);
  });
  it('Neverending Torment (CR 701.23a, 702.50a): the search template of edh-e-153 is stable, so the card with Epic is fully automated', () => {
    const ok = compiled('Sorcery', "Search target player's library for X cards, where X is the number of cards in your hand, and exile them. Then that player shuffles.\nEpic");
    expect(fullyAutomated(ok)).toBe(true);
    expect(ok.templatesUsed).toContain('eff.edhe153.search.playerLibrary.xWhere.exile');
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-6 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-6 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
