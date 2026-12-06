/**
 * Commander group F, third wave, round edh-h-45: the template data of parser/templates/zz-cloud/edh-h-45.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-45-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH45 from '../../../src/parser/templates/zz-cloud/edh-h-45.json';
import review from '../../m5/golden/cards/edh-h-45-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH45 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh45.forEachOpponent.creatureCardFromLibraryThisTurn.graveyardToBattlefield': ['The Weaver King'],
  'eff.edhh45.player.revealsNAtRandom.discardsNamedRevealed': ['Nebuchadnezzar'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-45 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-45.json, path order: after edh-f-9, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-45.json');
    expect(files.indexOf('zz-cloud/edh-h-45.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-45.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh45.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh45\./);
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

describe('edh-h-45 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-45 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-45 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-45: the whole-instruction template and the exiled-with link (parser/parse.ts#linkExiled)', () => {
  it('The Weaver King (CR 608.2c, 608.2d, 101.4): one choice of yours for each opponent among the creature cards put into that graveyard from a library this turn, all put onto the battlefield at once', () => {
    const ok = compiled('Creature — Horror', 'Whenever ~ deals combat damage to a player, they mill that many cards. Then for each opponent, put a creature card from that player\'s graveyard that was put there from their library this turn onto the battlefield under your control.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('{"op":"mill","who":{"ref":"event","role":"recipient"},"count":{"q":"eventAmount"}}');
    expect(json).toContain('"op":"forEach","over":{"ref":"each","who":"opponent"}');
    expect(json).toContain('"filter":{"types":["Creature"],"zone":"graveyard","owner":{"ref":"iterating"},"isCard":true,"putThereThisTurn":true,"putThereFrom":"library"}},"min":1,"max":1');
    expect(json).toContain('"to":{"zone":"battlefield","controller":{"ref":"you"}}');
    for (const no of [
      '{T}: For each opponent, put a creature card from that player\'s graveyard that was put there from their library this turn onto the battlefield under its owner\'s control.',
      '{T}: For each opponent, put up to one creature card from that player\'s graveyard that was put there from their library this turn onto the battlefield under your control.',
      '{T}: For each opponent, put a creature card from your graveyard that was put there from their library this turn onto the battlefield under your control.',
      '{T}: For each opponent, put a creature card from that player\'s graveyard that was put there from their library last turn onto the battlefield under your control.',
    ]) expect(fullyAutomated(compiled('Artifact', no)), no).toBe(false);
  });
  it('Nebuchadnezzar (CR 701.20a, 608.2d, 701.9a, 201.4): the random reveal and the discard of the named cards among them are one instruction; without a chosen name, or with other words, it is not read', () => {
    const ok = compiled('Legendary Creature — Human Wizard', '{X}, {T}: Choose a card name. Target opponent reveals X cards at random from their hand. Then that player discards all cards with that name revealed this way. Activate only during your turn.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"min":{"q":"X"},"max":{"q":"X"},"random":true');
    expect(json).toContain('"op":"discard","who":{"ref":"target","id":"t0"},"count":"hand","filter":{"is":{"ref":"bound","name":');
    expect(json).toContain('"chosen":{"link":"chosenCardName","quality":"cardName"}');
    // edh-d-108's reading of the one-sentence form keeps its template
    const fall = compiled('Sorcery', 'Target player reveals two cards at random from their hand, then discards each nonland card revealed this way.');
    expect(fullyAutomated(fall)).toBe(true);
    expect(fall.templatesUsed).toContain('eff.edhd108.player.revealsNAtRandom.discardsNonlandRevealed');
    for (const no of [
      '{X}, {T}: Target opponent reveals X cards at random from their hand. Then that player discards all cards with that name revealed this way.',
      '{X}, {T}: Choose a card name. Target opponent reveals X cards at random from their hand. Then you discard all cards with that name revealed this way.',
      '{X}, {T}: Choose a card name. Target opponent reveals X cards at random from their hand. Then that player discards a card with that name revealed this way.',
      '{X}, {T}: Choose a card name. Each opponent reveals X cards at random from their hand. Then that player discards all cards with that name revealed this way.',
    ]) expect(fullyAutomated(compiled('Artifact', no)), no).toBe(false);
  });
  it('Duplicity (CR 607.2a): one reader that exiles, another exiling ability and a further reader of the whole group: every exile of the face is linked; a further reader of ONE exiled card keeps the face unlinked', () => {
    const A = 'When ~ enters, exile the top five cards of your library face down.';
    const B = 'At the beginning of your upkeep, you may exile all cards from your hand face down. If you do, put all other cards you own exiled with ~ into your hand.';
    const D = 'When you lose control of ~, put all cards exiled with ~ into their owner\'s graveyard.';
    const ok = compiled('Enchantment', `${A}\n${B}\nAt the beginning of your end step, discard a card.\n${D}`);
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"to":{"zone":"exile","faceDown":true},"link":"exiled"');
    expect((json.match(/"link":"exiled"/g) ?? []).length).toBe(4); // the two exiling moves and the two readers
    // Moonring Mirror's shape (edh-d-104) keeps its JSON
    expect(fullyAutomated(compiled('Enchantment', `${A}\n${B}`))).toBe(true);
    // a further reader that names one exiled card, or one that exiles too, is not this rule: the face is not fully automated
    for (const more of [
      '{T}: Put the exiled card into its owner\'s hand.',
      '{2}: Exile target creature. Return a card exiled with ~ to the battlefield under its owner\'s control.',
    ]) expect(fullyAutomated(compiled('Enchantment', `${A}\n${B}\n${more}`)), more).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-45 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-45 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
