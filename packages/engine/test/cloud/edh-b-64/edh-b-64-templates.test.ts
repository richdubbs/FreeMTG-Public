/**
 * Commander group B, round edh-b-64 (EDHREC ranks 10,001-30,000, the hard remainder): the template data of parser/templates/zz-cloud/edh-b-64.json (see the file) and the
 * round's parser and renderer changes, tested at the end of this file and in edh-b-64-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhB64 from '../../../src/parser/templates/zz-cloud/edh-b-64.json';
import review from '../../m5/golden/cards/edh-b-64-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhB64 as Template[];
const MECH_COUNT = 6;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhb64.player.puts.counters.onTargets': ['Quicksilver Fountain'],
  'eff.edhb64.obj.isAnIsland.whileItHasCounter': ['Quicksilver Fountain'],
  'eff.edhb64.eachOpp.chooseTarget.returnUnlessControllerHasYouDraw': ['Decoy Gambit'],
  'eff.edhb64.eachPlayer.secretlyChooses.ownAndOther.destroy': ['Call to the Void'],
  'eff.edhb64.lookTop.eachToGraveyardUnlessYouPayLife.restToHand': ['Moonlight Bargain'],
  'eff.edhb64.forEach.mySearch.sameName.putAll.shuffle': ['Doubling Chant'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-64 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-64.json, path order: after edh-b-6, before edh-b-7) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-64.json');
    expect(files.indexOf('zz-cloud/edh-b-64.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-6.json'));
    expect(files.indexOf('zz-cloud/edh-b-64.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-7.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb64.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhb64\./);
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

describe('edh-b-64 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-b-64 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-64 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-b-64 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-64 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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




// ---- the round's parser, renderer and engine changes ----------------------------------------------------------------------------------------------------------------------

const level = (type: string, text: string): string => compileCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {})).automation.level;
const json = (type: string, text: string): string => JSON.stringify(parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!.abilities);

describe('edh-b-64 Quicksilver Fountain (parser/holes/object.ts, parser/holes/cond.ts, parser/lower/ability.ts; CR 115.1, 305.7, 603.4)', () => {
  const UPKEEP = "At the beginning of each player's upkeep, that player puts a flood counter on target non-Island land they control of their choice. That land is an Island for as long as it has a flood counter on it.";
  const END = 'At the beginning of each end step, if all lands on the battlefield are Islands, remove all flood counters from them.';
  it('the target is chosen by the player of the upkeep; the land is an Island while it has the counter; "them" are the lands', () => {
    const j = json('Artifact', `${UPKEEP}\n${END}`);
    expect(j).toContain('"duration":{"d":"whileObject"');
    expect(j).toContain('"subtypes":{"set":["Island"]}');
    expect(j).toContain('{"op":"removeCounters","from":{"ref":"each","filter":{"types":["Land"]}},"kind":"flood","count":"all"}');
    expect(level('Artifact', `${UPKEEP}\n${END}`)).toBe('full');
  });
  it('negative cases: "them" without that condition, another land type, or another condition is not read', () => {
    expect(level('Artifact', 'At the beginning of each end step, remove all flood counters from them.')).not.toBe('full');
    expect(level('Artifact', 'At the beginning of each end step, if all lands on the battlefield are Swamps, remove all flood counters from them.')).not.toBe('full');
    expect(level('Artifact', 'At the beginning of each end step, if you control an Island, remove all flood counters from them.')).not.toBe('full');
    // edh-j-620: a Swamp for as long as the land has the counter is now read too (eff.edhj620.obj.isASwamp.whileItHasCounter); another land type with a counter is still not
    expect(level('Artifact', "At the beginning of each player's upkeep, that player puts a flood counter on target land. That land is a Forest for as long as it has a flood counter on it.")).not.toBe('full');
  });
});

describe('edh-b-64 the joined sentences (parser/lower/ability.ts#joinEdhB64, render/fold-edhb64.ts)', () => {
  it('Call to the Void: both choices are secret and the second loop reveals them; the capabilities are registered', () => {
    const j = json('Sorcery', "Each player secretly chooses a creature they control and a creature they don't control. Then those choices are revealed. Destroy each creature chosen this way.");
    expect(j.match(/"secret":true/g)?.length).toBe(2);
    expect(j.match(/"revealChoices":true/g)?.length).toBe(1);
    expect([...ENGINE_CAPABILITIES]).toEqual(expect.arrayContaining(['op:chooseObjects.secret', 'op:forEach.revealChoices', 'op:search.oneForEachNameOf']));
  });
  it('negative cases: a sentence missing or changed is not that procedure', () => {
    expect(level('Sorcery', "Each player secretly chooses a creature they control and a creature they don't control. Destroy each creature chosen this way.")).not.toBe('full');
    expect(level('Sorcery', "Each player secretly chooses a creature they control and a creature they don't control. Then those choices are revealed.")).not.toBe('full');
    expect(level('Sorcery', "Each player chooses a creature they control and a creature they don't control. Then those choices are revealed. Destroy each creature chosen this way.")).not.toBe('full');
    expect(level('Instant', 'Look at the top five cards of your library. For each card, put that card into your graveyard unless you pay 2 life.')).not.toBe('full');
    expect(level('Instant', 'For each card, put that card into your graveyard unless you pay 2 life. Then put the rest into your hand.')).not.toBe('full');
    expect(level('Sorcery', 'For each creature you control, you may search your library for a creature card with the same name as that creature.')).not.toBe('full');
    expect(level('Sorcery', 'Put those cards onto the battlefield, then shuffle.')).not.toBe('full');
  });
  it('Doubling Chant: one optional search with one card for each creature by name; the shuffle is outside the "may"', () => {
    const j = json('Sorcery', 'For each creature you control, you may search your library for a creature card with the same name as that creature. Put those cards onto the battlefield, then shuffle.');
    expect(j).toContain('"oneForEachNameOf":{"ref":"each","filter":{"types":["Creature"],"controller":"you"}}');
    expect(j.match(/"op":"search"/g)?.length).toBe(1);
    expect(j).toMatch(/\{"op":"may".*\]\},\{"op":"shuffle","who":\{"ref":"you"\}\}/);
  });
  it('Decoy Gambit: only a per-opponent target; "for each player" or another consequence is not read', () => {
    expect(level('Instant', "For each opponent, choose up to one target creature that player controls, then return that creature to its owner's hand unless its controller has you draw a card.")).toBe('full');
    expect(level('Instant', "Choose target creature, then return that creature to its owner's hand unless its controller has you draw a card.")).not.toBe('full');
    expect(level('Instant', "For each opponent, choose up to one target creature that player controls, then return that creature to its owner's hand unless its controller has you draw two cards.")).not.toBe('full');
  });
});
