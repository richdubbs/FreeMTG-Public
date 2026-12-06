/**
 * Commander group F, third wave, round edh-h-5: the template data of parser/templates/zz-cloud/edh-h-5.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-5-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH5 from '../../../src/parser/templates/zz-cloud/edh-h-5.json';
import review from '../../m5/golden/cards/edh-h-5-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH5 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh5.tap.thenUnattachAllFromThem': ['Fulgent Distraction'],
  'cm.edhh5.alternative.fromGraveyard.mana.entersWith': ['Worldheart Phoenix'],
  'sta.edhh5.self.has.fiveGrants.eachAsLongAs': ['Tribal Golem'],
  'eff.edhh5.playerWhoControlsTheMost.gainsControl': ['Wild Mammoth'], // also printed on Thoughtbound Primoc (a card of round edh-h-20: read for verification only, not this round's evidence)
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-5 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-5.json, path order: after edh-f-9, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-5.json');
    expect(files.indexOf('zz-cloud/edh-h-5.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-5.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh5.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh5\./);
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

describe('edh-h-5 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-5 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-5 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-5: the hole readings, the engine field and the renderer changes', () => {
  it('Worldheart Phoenix (CR 118.9, 614.1c): the rider belongs to the alternative cost; a computed number of counters, another zone or another rider is not this reading', () => {
    const ok = compiled('Creature — Phoenix', 'Flying\nYou may cast ~ from your graveyard by paying {W}{U}{B}{R}{G} rather than paying its mana cost. If you do, it enters with two +1/+1 counters on it.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"from":"graveyard","name":"alternative","entersWith":[{"kind":"+1/+1","count":2}]');
    // the sentence without the rider keeps its own template and JSON (edh-d-16)
    const bare0 = compiled('Creature — Phoenix', 'You may cast ~ from your graveyard by paying {3}{R} rather than paying its mana cost.');
    expect(fullyAutomated(bare0)).toBe(true);
    expect(JSON.stringify(bare0.abilities)).not.toContain('entersWith');
    for (const no of [
      'You may cast ~ from your graveyard by paying {3}{R} rather than paying its mana cost. If you do, it enters with X +1/+1 counters on it.',
      'You may cast ~ from your graveyard by paying {3}{R} rather than paying its mana cost. If you do, it enters with a +1/+1 counter on it for each creature you control.',
      'You may cast ~ from exile by paying {3}{R} rather than paying its mana cost. If you do, it enters with two +1/+1 counters on it.',
      'You may cast ~ from your graveyard by paying {3}{R} rather than paying its mana cost. If you do, it enters tapped.',
      'You may cast ~ from your graveyard by paying {3}{R} rather than paying its mana cost. If you don\'t, it enters with two +1/+1 counters on it.',
    ]) expect(fullyAutomated(compiled('Creature — Phoenix', no)), no).toBe(false);
  });
  it('Rumbling Aftershocks (CR 702.33d, 601.2i): "the number of times that spell was kicked" is the kicks of the cast event\'s spell, and only in an ability a cast triggers', () => {
    const ok = compiled('Enchantment', 'Whenever you cast a kicked spell, you may have ~ deal damage to any target equal to the number of times that spell was kicked.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"amount":{"q":"kickCount","of":{"ref":"event","role":"spell"}}');
    // the object's own kicks keep their JSON (pc-zones-3)
    const own = compiled('Creature — Human', 'Multikicker {1}\nWhen ~ enters, you gain life equal to the number of times ~ was kicked.');
    expect(JSON.stringify(own.abilities)).toContain('{"q":"kickCount"}');
    for (const no of [
      'When ~ enters, you gain life equal to the number of times that spell was kicked.',
      'Whenever a creature dies, you gain life equal to the number of times that spell was kicked.',
      '{T}: You gain life equal to the number of times that spell was kicked.',
      'Whenever you cast a kicked spell, you gain life equal to the number of times that card was kicked.',
    ]) expect(fullyAutomated(compiled('Enchantment', no)), no).toBe(false);
    const opp = compiled('Enchantment', 'Whenever an opponent casts a kicked spell, you gain life equal to the number of times that spell was kicked.');
    if (fullyAutomated(opp)) expect(JSON.stringify(opp.abilities)).toContain('{"q":"kickCount","of":{"ref":"event","role":"spell"}}');
  });
  it('Veiled Crocodile, Lurking Jackals (CR 603.8): "a player has ..." and "an opponent has ..." start a state trigger whose condition the Cond hole reads; other subjects do not', () => {
    const croc = compiled('Enchantment', 'When a player has no cards in hand, if ~ is an enchantment, it becomes a 4/4 Crocodile creature.');
    expect(fullyAutomated(croc)).toBe(true);
    expect(JSON.stringify(croc.abilities)).toContain('"on":[{"ev":"state","cond":{"cond":"compare","left":{"q":"countPlayers","of":{"ref":"each","who":"player"},"sizeIs":{"zone":"hand","op":"<=","n":0}},"op":">=","right":1}}]');
    const jackal = compiled('Enchantment', 'When an opponent has 10 or less life, if ~ is an enchantment, it becomes a 3/2 Jackal creature.');
    expect(fullyAutomated(jackal)).toBe(true);
    expect(JSON.stringify(jackal.abilities)).toContain('"on":[{"ev":"state","cond":{"cond":"compare","left":{"q":"countPlayers","of":{"ref":"each","who":"opponent"},"lifeIs":{"op":"<=","n":10}},"op":">=","right":1}}]');
    for (const no of [
      'When a player has blorfty cards in hand, sacrifice ~.',
      'When target player has no cards in hand, sacrifice ~.',
      'When each player has no cards in hand, sacrifice ~.',
      'When a player had no cards in hand, sacrifice ~.',
    ]) expect(fullyAutomated(compiled('Enchantment', no)), no).toBe(false);
  });
  it('Tribal Golem (CR 611.3a, 613.1f): five grants, each with its own condition; "has" before every grant is the same JSON (family per-condition-grants-has-once)', () => {
    const once = compiled('Artifact Creature — Golem', '~ has trample as long as you control a Beast, haste as long as you control a Goblin, first strike as long as you control a Soldier, flying as long as you control a Wizard, and "{B}: Regenerate ~" as long as you control a Zombie.');
    expect(fullyAutomated(once)).toBe(true);
    const json = JSON.stringify(bare(once.abilities));
    expect((json.match(/"s":"continuous","when":/g) ?? []).length).toBe(5);
    expect(json).toContain('"when":{"cond":"exists","of":{"ref":"each","filter":{"subtypes":["Zombie"],"controller":"you"}}},"affects":{"ref":"self"},"mods":[{"layer":6,"add":[{"kind":"activated"');
    expect(json).not.toContain('"condition"');
    for (const no of [
      '~ has trample as long as you control a Beast, haste as long as you control a Goblin, first strike as long as you control a Soldier, flying as long as you control a Wizard, or reach as long as you control a Zombie.',
      '~ has trample as long as you control a Beast, haste as long as you control a Goblin, first strike as long as you control a Soldier, flying as long as you control a Wizard, and reach unless you control a Zombie.',
    ]) expect(fullyAutomated(compiled('Artifact Creature — Golem', no)), no).toBe(false);
  });
  it('Wild Mammoth (CR 109.4, 603.4): "a player controls more creatures than each other player" is exactly one player controlling the most; the gain of control is guarded by the same condition', () => {
    const ok = compiled('Creature — Elephant', 'At the beginning of your upkeep, if a player controls more creatures than each other player, the player who controls the most creatures gains control of ~.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    const sole = '{"cond":"compare","left":{"q":"countPlayers","of":{"ref":"controlsMost","filter":{"types":["Creature"]}}},"op":"==","right":1}';
    expect(json).toContain(`"interveningIf":${sole}`);
    expect(json).toContain(`{"op":"if","cond":${sole},"then":[{"op":"effect","duration":{"d":"permanent"},"effects":[{"s":"continuous","affects":{"ref":"self"},"mods":[{"layer":2,"controller":{"ref":"controlsMost","filter":{"types":["Creature"]}}}]}]}]}`);
    for (const no of [
      'At the beginning of your upkeep, if a player controls more creatures than each other player, the player who controls the most creatures you control gains control of ~.',
      'At the beginning of your upkeep, if a player controls more creatures than each other player, the player who controls the most creature cards gains control of ~.',
      'At the beginning of your upkeep, if a player controls more creatures than each other player, the player who controls the most creatures gains control of target artifact.',
      'At the beginning of your upkeep, if a player controls more creatures than each other player, the player who controls the most creatures gains control of all artifacts.',
      'At the beginning of your upkeep, if a player controls more creatures than each opponent, draw a card.',
      'At the beginning of your upkeep, if a player controls more creatures you control than each other player, draw a card.',
      'At the beginning of your upkeep, if a player controls fewer creatures than each other player, draw a card.',
    ]) expect(fullyAutomated(compiled('Creature — Elephant', no)), no).toBe(false);
  });
  it('Fulgent Distraction (CR 701.26a, 701.3d): the same objects are tapped and stripped; a target phrase of its own in the same sentence is not read twice', () => {
    const ok = compiled('Instant', 'Choose two target creatures. Tap those creatures, then unattach all Equipment from them.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"steps":[{"op":"tap","what":{"ref":"target","id":"t0"}},{"op":"attach","what":{"ref":"each","filter":{"anyOf":[{"subtypes":["Equipment"]}],"attachedToObject":{"ref":"target","id":"t0"}}},"to":null}]');
    const direct = compiled('Instant', 'Tap two target creatures, then unattach all Equipment from them.');
    if (fullyAutomated(direct)) {
      const j = JSON.stringify(direct.abilities);
      expect((j.match(/"id":"t\d"/g) ?? []).filter((x, i, a) => a.indexOf(x) === i).length).toBe(1); // one group of targets
      expect(j).toContain('"attachedToObject":{"ref":"target","id":"t0"}');
    }
    for (const no of [
      'Choose two target creatures. Tap those creatures, then unattach all Equipment from it.',
      'Choose two target creatures. Tap those creatures, then attach all Equipment to them.',
    ]) expect(fullyAutomated(compiled('Instant', no)), no).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-5 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-5 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
