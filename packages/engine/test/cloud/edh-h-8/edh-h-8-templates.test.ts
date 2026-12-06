/**
 * Commander group F, round edh-h-8: the template data of parser/templates/zz-cloud/edh-h-8.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-8-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH8 from '../../../src/parser/templates/zz-cloud/edh-h-8.json';
import review from '../../m5/golden/cards/edh-h-8-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH8 as Template[];
const MECH_COUNT = 5;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh8.discard.another.random': ['Flay'],
  'wrap.edhh8.unlessYouCost.lead': ['Elder Spawn'],
  'eff.edhh8.untapSelf.andItGets': ['Harsh Deceiver'],
  'eff.edhh8.exile.ifExiledCardIsGod.searchSameName.exile': ['Deicide'],
  'eff.edhh8.revealTop.bottom.ifNamedSelfRevealed.damage': ['Stomping Slabs'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-8 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-8.json, path order: after the edh-e and edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-8.json');
    expect(files.indexOf('zz-cloud/edh-h-8.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-h-8.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh8.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst|wrap)\.edhh8\./);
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

describe('edh-h-8 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-8 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-8 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-8: the parser, lowering and renderer changes', () => {
  const SPELL = (text: string, name = 'Example Plan') => parseCard(card(name, 'Sorcery', text), OPTS).faces[0]!;
  it('Flay (CR 701.9a, 608.2c; render/steps-cards.ts, family discard-another-random): "another card at random" is one more random discard by the same player, with the payment that prevents it; not for another player, not without "at random"', () => {
    const ok = SPELL('Target player discards a card at random. Then that player discards another card at random unless they pay {3}.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('{"op":"pay","who":{"ref":"target","id":"t0"},"cost":{"mana":[{"kind":"generic","amount":3}]},"else":[{"op":"discard","who":{"ref":"target","id":"t0"},"count":1,"mode":"random"}]}');
    expect(jsonKey(ok.abilities)).toBe(jsonKey(SPELL('Target player discards a card at random. Then that player discards a card at random unless they pay {3}.').abilities));
    expect(fullyAutomated(SPELL('Target player draws a card. Then that player discards another card at random unless they pay {3}.'))).toBe(false); // no earlier discard of that player
    expect(fullyAutomated(SPELL('Target player discards a card at random. Then you discard another card at random.'))).toBe(false); // another player's discard
    expect(fullyAutomated(SPELL('Target player discards a card at random. Then that player discards another card unless they pay {3}.'))).toBe(false);
  });
  it('Elder Spawn (CR 118.12a, 608.2c; render/steps-flow.ts): "unless you <cost>, A and B": the payment by you prevents both instructions; another payer or a condition is not this reading', () => {
    const ok = compiled('Creature — Spawn', 'At the beginning of your upkeep, unless you sacrifice a Forest, sacrifice ~ and it deals 4 damage to you.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"steps":[{"op":"pay","who":{"ref":"you"},"cost":{"other":[{"kind":"sacrifice","filter":{"subtypes":["Forest"]},"count":1}]},"else":[{"op":"sacrifice","what":{"ref":"self"}},{"op":"damage","source":{"ref":"self"},"to":{"ref":"you"},"amount":4}]}]');
    // the same JSON as the trailing form of one instruction
    const one = compiled('Creature — Spawn', 'At the beginning of your upkeep, unless you sacrifice a Forest, sacrifice ~.');
    expect(fullyAutomated(one)).toBe(true);
    expect(jsonKey(one.abilities)).toBe(jsonKey(compiled('Creature — Spawn', 'At the beginning of your upkeep, sacrifice ~ unless you sacrifice a Forest.').abilities));
    expect(JSON.stringify(compiled('Creature — Spawn', 'At the beginning of your upkeep, unless you control a Forest, sacrifice ~ and it deals 4 damage to you.').abilities)).not.toContain('"op":"pay"');
    // the mana form keeps its older template (the same JSON as before this round)
    expect(compiled('Creature — Spawn', 'At the beginning of your upkeep, unless you pay {B}{B}, tap ~ and sacrifice a land.').templatesUsed).toContain('eff.edhv106.unlessPay.prefix');
  });
  it('Harsh Deceiver (CR 608.2c, 611.2a): after "If it\'s a land card," the "it" of "untap ~ and it gets" is the object itself, never the revealed card', () => {
    const ok = compiled('Creature — Spirit', "{2}: Reveal the top card of your library. If it's a land card, untap ~ and it gets +1/+1 until end of turn. Activate only once each turn.");
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"then":[{"op":"untap","what":{"ref":"self"}},{"op":"effect","effects":[{"s":"continuous","affects":{"ref":"self"},"mods":[{"layer":"7c","power":1,"toughness":1}]}],"duration":{"d":"endOfTurn"}}]');
    // without a condition the reading is the one it always was (the same JSON)
    const bare = compiled('Creature — Spirit', '{2}: Untap ~ and it gets +1/+1 until end of turn.');
    expect(fullyAutomated(bare)).toBe(true);
    expect(JSON.stringify(bare.abilities)).toContain('"steps":[{"op":"untap","what":{"ref":"self"}},{"op":"effect","effects":[{"s":"continuous","affects":{"ref":"self"},"mods":[{"layer":"7c","power":1,"toughness":1}]}],"duration":{"d":"endOfTurn"}}]');
  });
  it('Deicide (CR 608.2c, 400.7; lower/join-edhh8.ts): the three sentences are one instruction only in exactly their shape; the question is asked of the card in exile, the player is the controller of the target', () => {
    const ok = SPELL("Exile target enchantment. If the exiled card is a God card, search its controller's graveyard, hand, and library for any number of cards with the same name as that card and exile them. Then that player shuffles.");
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('{"op":"move","what":{"ref":"target","id":"t0"},"to":{"zone":"exile"},"as":"deicided"}');
    expect(json).toContain('"cond":{"cond":"exists","of":{"ref":"each","filter":{"is":{"ref":"bound","name":"deicided"},"zone":"exile","subtypes":["God"],"isCard":true}}}');
    expect(json).toContain('"filter":{"sharesWith":{"with":{"ref":"bound","name":"deicided"},"quality":"name","asNow":true}}');
    expect(json).toContain('{"op":"shuffle","who":{"ref":"controllerOf","object":{"ref":"target","id":"t0"}}}');
    expect(ok.templatesUsed).toEqual(['eff.edhh8.exile.ifExiledCardIsGod.searchSameName.exile']);
    // a different middle sentence is not joined: the older reading (or none) decides
    expect(SPELL("Exile target enchantment. If the exiled card is a God card, search its owner's graveyard, hand, and library for any number of cards with the same name as that card and exile them. Then that player shuffles.").templatesUsed).not.toContain('eff.edhh8.exile.ifExiledCardIsGod.searchSameName.exile');
    expect(fullyAutomated(SPELL('Exile target enchantment. If the exiled card is a God card, draw a card.'))).toBe(false);
  });
  it('Stomping Slabs (CR 201.2, 701.20a; lower/join-edhh8.ts): "a card named <own name>" is the card itself; any other name is not read; the target is announced', () => {
    const text = (name: string): string => `Reveal the top seven cards of your library, then put those cards on the bottom of your library in any order. If a card named ${name} was revealed this way, Example Plan deals 7 damage to any target.`;
    const ok = SPELL(text('Example Plan'));
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"cond":{"cond":"exists","of":{"ref":"bound","name":"slabs","which":{"sharesWith":{"with":{"ref":"self"},"quality":"name"}}}}');
    expect(json).toContain('"targets":[{"id":"t0","kind":"anyTarget","min":1,"max":1');
    expect(fullyAutomated(SPELL(text('Granite Example')))).toBe(false);
    expect(fullyAutomated(SPELL(text('Example')))).toBe(false);
    expect(fullyAutomated(SPELL(text('Example Plan').replace('on the bottom', 'on top')))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-8 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-8 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
