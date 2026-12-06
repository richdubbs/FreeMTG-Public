/**
 * Commander group F, third wave, round edh-h-12: the template data of parser/templates/zz-cloud/edh-h-12.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-12-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH12 from '../../../src/parser/templates/zz-cloud/edh-h-12.json';
import ownReview from '../../m5/golden/cards/edh-h-12-review.json';
import t72Review from '../../m5/golden/cards/fast5-t72-review.json'; // Chimeric Sphere's golden entry is FAST5 T72's (one entry per card, guide section 6): updated there

const review = [...(ownReview as { card: string; verified: string; expect?: string }[]), ...(t72Review as { card: string; verified: string; expect?: string }[]).filter((g) => g.card === 'Chimeric Sphere')];
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH12 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh12.becomes.subtype.artifactcreature.loses.lead': ['Chimeric Sphere'],
  'eff.edhh12.gainLife.thenGainForEach': ['Life Burst'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /^(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-12 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-12.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-12.json');
    expect(files.indexOf('zz-cloud/edh-h-12.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-h-12.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh12.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh12\./);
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

describe('edh-h-12 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-12 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-12 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-12: parser, lowering and renderer changes', () => {
  it('Graven Dominator (CR 611.2c, 613.4b; eff.edhv52.each.has.basePT.dur now interprets "each other"): every creature but the object itself; without "other" the object too', () => {
    const other = compiled('Creature — Gargoyle', 'When this creature enters, each other creature has base power and toughness 1/1 until end of turn.');
    expect(fullyAutomated(other)).toBe(true);
    expect(other.templatesUsed).toContain('eff.edhv52.each.has.basePT.dur');
    expect(JSON.stringify(other.abilities)).toContain('"affects":{"ref":"each","filter":{"other":true,"types":["Creature"]}},"mods":[{"layer":"7b","power":1,"toughness":1}]');
    const all = compiled('Creature — Gargoyle', 'When this creature enters, each creature has base power and toughness 1/1 until end of turn.');
    expect(fullyAutomated(all)).toBe(true);
    expect(JSON.stringify(all.abilities)).not.toContain('"other":true');
    expect(fullyAutomated(compiled('Creature — Gargoyle', 'When this creature enters, each other creature has base power and toughness 1/1.'))).toBe(false);
  });
  it('Chimeric Sphere (CR 613.1d, 613.1f, 613.4b): the types and subtypes are set, the one keyword is removed in layer 6, the size is set in layer 7b; "loses all abilities" is not this template', () => {
    const ok = compiled('Artifact', '{2}: Until end of turn, this artifact becomes a 3/2 Construct artifact creature and loses flying.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"mods":[{"layer":4,"types":{"set":["Artifact","Creature"]},"subtypes":{"set":["Construct"]}},{"layer":6,"remove":["flying"]},{"layer":"7b","power":3,"toughness":2}]');
    expect(compiled('Artifact', '{2}: Until end of turn, this artifact becomes a 3/2 Construct artifact creature and loses all abilities.').templatesUsed).not.toContain('eff.edhh12.becomes.subtype.artifactcreature.loses.lead');
    expect(fullyAutomated(compiled('Artifact', '{2}: This artifact becomes a 3/2 Construct artifact creature and loses flying.'))).toBe(false);
  });
  it('Life Burst (CR 119.3, 608.2c): two gains of the same player, the second for each card of the description', () => {
    const ok = compiled('Instant', 'Target player gains 4 life, then gains 4 life for each card named Example Relic in each graveyard.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('{"op":"gainLife","who":{"ref":"target","id":"t0"},"amount":4}');
    expect(json).toContain('{"op":"gainLife","who":{"ref":"target","id":"t0"},"amount":{"q":"math","op":"*","args":[4,{"q":"count","of":{"ref":"each","filter":{');
    expect(ok.abilities[0]!.kind === 'spell' ? ok.abilities[0]!.effect.targets.length : -1).toBe(1);
  });
  it('Grizzled Wolverine (CR 602.5b): three restrictions in a list with the serial comma are a limit and two conditions that must both hold', () => {
    const ok = compiled('Creature — Wolverine', '{R}: This creature gets +2/+0 until end of turn. Activate only during the declare blockers step, only if at least one creature is blocking this creature, and only once each turn.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"limit":{"per":"turn","max":1}');
    expect(json).toContain('"onlyIf":{"cond":"all","of":[{"cond":"turnOf","whose":"any","step":"declareBlockers"},{"cond":"exists","of":{"ref":"each","filter":{"types":["Creature"],"blockingObject":{"ref":"self"}}}}]}');
  });
  it('Grizzled Wolverine: near misses stay attested by the controller or unread: another number of blockers, another object, a restriction the grammar cannot read, no serial comma', () => {
    const lead = '{R}: This creature gets +2/+0 until end of turn. Activate only during the declare blockers step, ';
    expect(fullyAutomated(compiled('Creature — Wolverine', `${lead}only if at least two creatures are blocking this creature, and only once each turn.`))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Wolverine', `${lead}only if at least one creature is blocking target creature, and only once each turn.`))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Wolverine', `${lead}only if at least one creature is blocking this creature, and only while you are the monarch.`))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Wolverine', `${lead}only if at least one creature is blocking this creature and only once each turn.`))).toBe(false);
    // a comma inside ONE restriction is not a list (no ", and only"): the older reading stays
    const turn = compiled('Creature — Wolverine', '{R}: This creature gets +2/+0 until end of turn. Activate only during your turn, before attackers are declared.');
    expect(fullyAutomated(turn)).toBe(true);
    expect(JSON.stringify(turn.abilities)).not.toContain('"cond":"all","of":[{"cond":"turnOf","whose":"you"},');
  });
  it('the two-restriction wordings keep their JSON (CR 602.5b): "Activate only during your turn and only once each turn."', () => {
    const two = compiled('Creature — Wolverine', '{R}: This creature gets +2/+0 until end of turn. Activate only during your turn and only once each turn.');
    expect(fullyAutomated(two)).toBe(true);
    expect(JSON.stringify(two.abilities)).toContain('"limit":{"per":"turn","max":1},"onlyIf":{"cond":"turnOf","whose":"you"}');
  });
  it('Impromptu Raid (CR 608.2c, 205.2, 110.4): after "If it isn\'t a creature card, ... Otherwise, put that card onto the battlefield." the card is "that creature"', () => {
    const text = "{2}: Reveal the top card of your library. If it isn't a creature card, put it into your graveyard. Otherwise, put that card onto the battlefield. That creature gains haste. Sacrifice it at the beginning of the next end step.";
    const ok = compiled('Enchantment', text);
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"else":[{"op":"move","what":{"ref":"bound","name":"them"},"to":{"zone":"battlefield","controller":{"ref":"you"}}}]');
    expect(json).toContain('"affects":{"ref":"bound","name":"them"},"mods":[{"layer":6,"add":[{"kind":"keyword","keyword":"haste","text":"haste"}]}]');
    expect(json).toContain('"do":[{"op":"sacrifice","what":{"ref":"bound","name":"them"}}]');
  });
  it('Impromptu Raid: near misses: a test of another card type, a plain "Otherwise" after a positive test, a card put into the hand: "that creature" names nothing', () => {
    expect(fullyAutomated(compiled('Enchantment', "{2}: Reveal the top card of your library. If it isn't a land card, put it into your graveyard. Otherwise, put that card onto the battlefield. That creature gains haste."))).toBe(false);
    expect(fullyAutomated(compiled('Enchantment', "{2}: Reveal the top card of your library. If it's a creature card, put it into your graveyard. Otherwise, put that card onto the battlefield. That creature gains haste."))).toBe(false);
    expect(fullyAutomated(compiled('Enchantment', "{2}: Reveal the top card of your library. If it isn't a creature card, put it into your graveyard. Otherwise, put that card into your hand. That creature gains haste."))).toBe(false);
    expect(fullyAutomated(compiled('Enchantment', "{2}: Reveal the top card of your library. If it isn't a creature card, put it into your graveyard. Otherwise, put that card onto the battlefield. That artifact gains haste."))).toBe(false);
    // review: a test of several card types says ANY of them, so the card that entered need not be a creature
    expect(fullyAutomated(compiled('Enchantment', "{2}: Reveal the top card of your library. If it isn't a creature or land card, put it into your graveyard. Otherwise, put that card onto the battlefield. That creature gains haste."))).toBe(false);
    expect(fullyAutomated(compiled('Enchantment', "{2}: Reveal the top card of your library. If it isn't a permanent card, put it into your graveyard. Otherwise, put that card onto the battlefield. That creature gains haste."))).toBe(false);
  });
  it('Impromptu Raid: the older positive wording keeps its reading (edh-c-98): "If it\'s a creature card, put it onto the battlefield. That creature gains haste."', () => {
    expect(fullyAutomated(compiled('Enchantment', "{2}: Reveal the top card of your library. If it's a creature card, put it onto the battlefield. That creature gains haste."))).toBe(true);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-12 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-12 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
