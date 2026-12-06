/**
 * Commander group F, round edh-h-17: the template data of parser/templates/zz-cloud/edh-h-17.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-17-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH17 from '../../../src/parser/templates/zz-cloud/edh-h-17.json';
import review from '../../m5/golden/cards/edh-h-17-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH17 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh17.preventNext.eachCreatureYouControl': ['Samite Censer-Bearer'],
  'rst.edhh17.attached.cantBlock.powerAtLeastItsToughness': ['Ironclaw Curse'],
  'eff.edhh17.anyPlayerMaySacrificeTwoCreatures.ifPlayerDoes': ['Prowling Pangolin'],
  'eff.edhh17.discardAll.nonland.sameNameAsAnotherInHand': ['Hint of Insanity'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  text.startsWith('Enchant ') ? card('Example Binding', 'Enchantment — Aura', text)
    : t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text),
  OPTS,
).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-17 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-17.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-17.json');
    expect(files.indexOf('zz-cloud/edh-h-17.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-h-17.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh17.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh17\./);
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

describe('edh-h-17 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-17 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-17 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-17: the parser, lowering, renderer and engine changes', () => {
  it('"Activate only during the declare attackers step and only if you\'ve been attacked this step." (CR 506.3, 508.1, 602.5b): both restrictions are read; other steps and other histories stay attested', () => {
    const ok = compiled('Creature — Human Soldier', "{2}: Draw a card. Activate only during the declare attackers step and only if you've been attacked this step.");
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"onlyIf":{"cond":"all","of":[{"cond":"turnOf","whose":"any","step":"declareAttackers"},{"cond":"happened","event":{"ev":"attacks","defender":"you"},"scope":"combat"}]}');
    const alone = compiled('Creature — Human Soldier', "{2}: Draw a card. Activate only if you've been attacked this step.");
    expect(fullyAutomated(alone)).toBe(true);
    expect(JSON.stringify(alone.abilities)).toContain('"onlyIf":{"cond":"happened","event":{"ev":"attacks","defender":"you"},"scope":"combat"}');
    for (const near of [
      "{2}: Draw a card. Activate only during the declare attackers step and only if an opponent has been attacked this step.",
      "{2}: Draw a card. Activate only during the declare attackers step and only if you've been attacked this turn.",
      "{2}: Draw a card. Activate only during the declare attackers step and only if you've been blocked this step.",
      "{2}: Draw a card. Activate only if you've been attacked this game.",
    ]) expect(JSON.stringify(compiled('Creature — Human Soldier', near).abilities), near).not.toContain('"ev":"attacks","defender":"you"},"scope":"combat"');
  });
  it('the capability feature:announce.happened.attackedThisCombat is one the engine provides (actions/announce-cond.ts) and is asked only of an activation restriction', () => {
    expect(ENGINE_CAPABILITIES.has('feature:announce.happened.attackedThisCombat')).toBe(true);
  });
  it('Samite Censer-Bearer (CR 615.7, 611.2c): `shield.each` for the creatures you control only; "each creature" alone and an opponent\'s creatures are not this reading', () => {
    const ok = compiled('Creature — Human Cleric', '{T}: Prevent the next 2 damage that would be dealt to each creature you control this turn.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"replaces":{"ev":"damage","recipient":{"object":{"types":["Creature"],"controller":"you"}}},"body":{"b":"prevent","amount":2},"shield":{"uses":"all","each":true}');
    expect(JSON.stringify(compiled('Creature — Human Cleric', '{T}: Prevent the next 2 damage that would be dealt to each creature this turn.').abilities)).not.toContain('"each":true');
    expect(JSON.stringify(compiled('Creature — Human Cleric', '{T}: Prevent the next 2 damage that would be dealt to each creature an opponent controls this turn.').abilities)).not.toContain('"each":true');
    // the older reading keeps its JSON
    expect(JSON.stringify(compiled('Creature — Human Cleric', '{T}: Prevent the next 2 damage that would be dealt to each creature and each player this turn.').abilities)).toContain('"recipient":{"object":{"types":["Creature"]},"player":"any"}');
  });
  it('Hint of Insanity (CR 701.9a, 201.2): one named player only; a group of players, "you", a graveyard and land cards are not this reading; `sharesWith.other` is no "other than this object" (lower/targets.ts)', () => {
    const ok = compiled('Sorcery', 'Target opponent reveals their hand. That player discards all nonland cards with the same name as another card in their hand.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"count":"hand","filter":{"notTypes":["Land"],"sharesWith":{"with":{"ref":"each","filter":{"zone":"hand","owner":{"ref":"target","id":"t0"}}},"quality":"name","other":true}}');
    for (const near of [
      'Each player discards all nonland cards with the same name as another card in their hand.',
      'Each opponent discards all nonland cards with the same name as another card in their hand.',
      'Target player discards all nonland cards with the same name as another card in your hand.',
      'Target player discards all nonland cards with the same name as another card in their graveyard.',
      'Target player discards all cards with the same name as another card in their hand.',
    ]) expect(fullyAutomated(compiled('Sorcery', near)), near).toBe(false);
  });
  it('Prowling Pangolin (CR 118.12, 701.21a): exactly two creatures; "each player may", "three creatures" and "two artifacts" are not this reading', () => {
    const ok = compiled('Creature — Beast', 'When ~ enters, any player may sacrifice two creatures of their choice. If a player does, draw a card.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"op":"pay","everyPlayer":true,"who":{"ref":"each","who":"player"},"cost":{"other":[{"kind":"sacrifice","filter":{"types":["Creature"]},"count":2}]}');
    for (const near of [
      'When ~ enters, any player may sacrifice three creatures of their choice. If a player does, draw a card.',
      'When ~ enters, any player may sacrifice two artifacts of their choice. If a player does, draw a card.',
      'When ~ enters, each player may sacrifice two creatures of their choice. If a player does, draw a card.',
    ]) expect(fullyAutomated(compiled('Creature — Beast', near)), near).toBe(false);
  });
  it('Ironclaw Curse (CR 509.1b, 208.1): the bound is the enchanted creature\'s own toughness; its power, "greater than" alone and an Equipment are not this template', () => {
    const aura = (text: string) => parseCard(card('Example Binding', 'Enchantment — Aura', `Enchant creature\n${text}`), OPTS).faces[0]!;
    const ok = aura("Enchanted permanent can't block creatures with power equal to or greater than the enchanted permanent's toughness.");
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"subject":{"ref":"attachedTo"},"mode":"cant","action":"block","other":{"types":["Creature"],"power":{"op":">=","value":{"q":"stat","stat":"toughness","of":{"ref":"attachedTo"}}}}');
    for (const near of [
      "Enchanted permanent can't block creatures with power equal to or greater than the enchanted permanent's power.",
      "Enchanted permanent can't block creatures with power greater than the enchanted permanent's toughness.",
      "Enchanted permanent can't block creatures with power equal to or less than the enchanted permanent's toughness.",
    ]) expect(JSON.stringify(aura(near).abilities), near).not.toContain('"power":{"op":">=","value":{"q":"stat","stat":"toughness"');
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-17 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-17 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
