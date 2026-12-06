/**
 * Commander group F, third wave, round edh-h-25: the template data of parser/templates/zz-cloud/edh-h-25.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-25-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH25 from '../../../src/parser/templates/zz-cloud/edh-h-25.json';
import review from '../../m5/golden/cards/edh-h-25-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH25 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh25.anOpponentChooses.targetCreatureTheyControl': ['Echo Chamber'],
  'eff.edhh25.exileGraveyardButBasicLands.thenAllSameNameInLibrary': ['Haunting Echoes'],
  'eff.edhh25.return.linkedExiled.atRandom.ownersHand': ['Negative Zone Portal'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-25 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-25.json, path order: after edh-f-9, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-25.json');
    expect(files.indexOf('zz-cloud/edh-h-25.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-25.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh25.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh25\./);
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

describe('edh-h-25 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-25 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-25 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-25: the hole readings, the sentence join and the renderer changes', () => {
  it('Erithizon (CR 601.2c, 603.3d, 506.2): "target creature of defending player\'s choice" is one target chosen by the defending player; other shapes of the phrase are not read', () => {
    const ok = compiled('Creature — Beast', 'Whenever ~ attacks, put a +1/+1 counter on target creature of defending player\'s choice.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"filter":{"types":["Creature"]},"chooser":{"ref":"defending"}');
    for (const no of [
      'Whenever ~ attacks, put a +1/+1 counter on up to one target creature of defending player\'s choice.',
      'Whenever ~ attacks, put a +1/+1 counter on two target creatures of defending player\'s choice.',
      'Whenever ~ attacks, put a +1/+1 counter on target creature you control of defending player\'s choice.',
      'Whenever ~ attacks, put a +1/+1 counter on target creature of attacking player\'s choice.',
      'Whenever ~ attacks, exile target creature card of defending player\'s choice from a graveyard.',
    ]) expect(fullyAutomated(compiled('Creature — Beast', no)), no).toBe(false);
    // the older choosers keep their JSON
    expect(JSON.stringify(compiled('Creature — Beast', 'Whenever ~ attacks, put a +1/+1 counter on target creature of an opponent\'s choice.').abilities)).toContain('"chooser":{"ref":"anOpponent"}');
  });
  it('Echo Chamber (CR 601.2c, 601.7a): "An opponent chooses target creature they control." is the target an opponent chooses among their creatures (Arena\'s reading), announced first', () => {
    const ok = compiled('Artifact', '{4}, {T}: An opponent chooses target creature they control. Create a token that\'s a copy of that creature. That token gains haste until end of turn. Exile the token at the beginning of the next end step. Activate only as a sorcery.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"filter":{"types":["Creature"],"controller":"opponent"},"chooser":{"ref":"anOpponent"},"chooserControls":true');
    const arena = compiled('Artifact', '{4}, {T}: Choose target creature of an opponent\'s choice they control. Create a token that\'s a copy of that creature.');
    expect(fullyAutomated(arena)).toBe(true);
    for (const no of [
      '{4}, {T}: An opponent chooses target creature they control.',
      '{4}, {T}: An opponent chooses target creature. Create a token that\'s a copy of that creature.',
      '{4}, {T}: You choose target creature they control. Create a token that\'s a copy of that creature.',
      '{4}, {T}: An opponent chooses target creature they control or target artifact. Create a token that\'s a copy of that creature.',
    ]) expect(fullyAutomated(compiled('Artifact', no)), no).toBe(false);
  });
  it('Haunting Echoes (CR 701.23a, 608.2c): the three sentences are one instruction only in that exact run; a condition in front, or other sentences, are not joined', () => {
    const text = 'Exile all cards from target player\'s graveyard other than basic land cards. For each card exiled this way, search that player\'s library for all cards with the same name as that card and exile them. Then that player shuffles.';
    const ok = compiled('Sorcery', text);
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"filter":{"zone":"graveyard","owner":{"ref":"target","id":"t0"},"isCard":true,"not":{"supertypes":["Basic"],"types":["Land"]}}');
    expect(json).toContain('"op":"search","who":{"ref":"you"},"owner":{"ref":"target","id":"t0"},"zone":"library","filter":{"sharesWith":{"with":{"ref":"bound","name":');
    expect((json.match(/"kind":"player"/g) ?? []).length).toBe(1); // one target player
    for (const no of [
      `If you control an artifact, ${text.charAt(0).toLowerCase()}${text.slice(1)}`,
      text.replace('Then that player shuffles.', 'Then you shuffle.'),
      text.replace('For each card exiled this way, search', 'Search'),
      text.replace("target player's graveyard", 'your graveyard'),
    ]) expect(fullyAutomated(compiled('Sorcery', no)), no).toBe(false);
  });
  it('Negative Zone Portal (CR 607.2a, 603.4): the typed count of the linked cards, and a linked card returned at random; without a linked exile on the face neither is automated', () => {
    const lead = '{2}, {T}: Exile target card from an opponent\'s graveyard.\n';
    const ok = compiled('Artifact', `${lead}At the beginning of your upkeep, if there are four or more creature cards exiled with ~, flip a coin. If you lose the flip, sacrifice ~ and return a card exiled with it at random to its owner's hand.`);
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('{"q":"count","of":{"ref":"each","filter":{"types":["Creature"],"zone":"exile","is":{"ref":"linked","link":"exiled"}}}},"op":">=","right":4');
    expect(json).toContain('{"op":"chooseObjects","who":{"ref":"you"},"from":{"ref":"linked","link":"exiled"},"min":1,"max":1,"random":true');
    // the untyped count keeps its JSON (edh-next-73)
    expect(JSON.stringify(compiled('Artifact', `${lead}At the beginning of your upkeep, if there are four or more cards exiled with ~, draw a card.`).abilities)).toContain('{"q":"count","of":{"ref":"linked","link":"exiled"}},"op":">=","right":4');
    for (const no of [
      'At the beginning of your upkeep, if there are four or more creature cards exiled with ~, draw a card.',
      `${lead}At the beginning of your upkeep, if there are four or more creature cards you own exiled with ~, draw a card.`,
      `${lead}At the beginning of your upkeep, if there are four or more creatures exiled with ~, draw a card.`,
      `${lead}At the beginning of your upkeep, if there are four or fewer creature cards exiled with ~, draw a card.`,
      `${lead}At the beginning of your upkeep, return a card exiled with ~ at random to your hand.`,
      `${lead}At the beginning of your upkeep, return two cards exiled with ~ at random to their owners' hands.`,
    ]) expect(fullyAutomated(compiled('Artifact', no)), no).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-25 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-25 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
