/**
 * Commander round edh-j-14: the template data of parser/templates/zz-cloud/edh-j-14.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-j-14-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhJ14 from '../../../src/parser/templates/zz-cloud/edh-j-14.json';
import review from '../../m5/golden/cards/edh-j-14-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhJ14 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'sta.edhj14.self.cantAttackOrBlock.unlessControllerPays.perFilter': ['Whipgrass Entangler'],
  'eff.edhj14.mayHave.player.gainControl.ifYouDo.goadedWhileTheyControl': ['Vislor Turlough'],
  'eff.edhj14.exileAnother.chosen.untilSelfLeaves': ['Yannik, Scavenging Sentinel'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string, extra: Record<string, string> = {}) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2', ...extra } : extra), OPTS).faces[0]!;

describe('edh-j-14 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-j-14.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-j-14.json');
    expect(files.indexOf('zz-cloud/edh-j-14.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-j-14.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhj14.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhj14\./);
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

describe('edh-j-14 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-j-14 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-j-14 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-j-14: the sentence join (lower/join-edhj14.ts) and the folds (render/fold-edhj14.ts)', () => {
  it('Vislor Turlough (CR 108.4, 701.15a, 611.2a): the offer and its consequence are one instruction; the goad ends when control leaves the chosen opponent', () => {
    const ok = compiled('Creature — Rogue', "When ~ enters, you may have an opponent gain control of it. If you do, it's goaded for as long as they control it.");
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"duration":{"d":"until","event":{"ev":"controlChange","object":{"is":{"ref":"self"}},"from":{"ref":"anOpponent"}}}');
    expect(json).toContain('"goad":true');
    expect(fullyAutomated(compiled('Creature — Rogue', "When ~ enters, you may have an opponent gain control of it. If you do, it's goaded for as long as you control it."))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Rogue', "When ~ enters, you may have an opponent gain control of it. If you do, it's goaded until your next turn."))).toBe(false);
    // the join only joins this exact run, and never after a sentence that opens with a condition
    expect(fullyAutomated(compiled('Creature — Rogue', "When ~ enters, if you control an artifact, you may have an opponent gain control of it. If you do, it's goaded for as long as they control it."))).toBe(true); // a trigger's intervening \"if\" is the whole ability's (CR 603.4)
    expect(fullyAutomated(compiled('Creature — Rogue', "When ~ enters, you may have an opponent gain control of it. If you control an artifact, it's goaded for as long as they control it."))).toBe(false);
  });
  it('Yannik, Scavenging Sentinel (CR 610.3, 603.12, 608.2h): the exiled creature is chosen on resolution among your other permanents of the description; the counters follow its last power', () => {
    const ok = compiled('Creature — Beast', "When ~ enters, exile another creature you control until ~ leaves the battlefield. When you do, distribute X +1/+1 counters among any number of target creatures, where X is the exiled creature's power.");
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"filter":{"anyOf":[{"types":["Creature"],"controller":"you"}],"other":true}');
    expect(json).toContain('"until":{"d":"until","event":{"ev":"zoneChange","subject":{"self":true},"from":"battlefield"}}');
    expect(fullyAutomated(compiled('Creature — Beast', "When ~ enters, exile a creature you control until ~ leaves the battlefield. When you do, distribute X +1/+1 counters among any number of target creatures, where X is the exiled creature's power."))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Beast', "When ~ enters, exile another creature you control until ~ leaves the battlefield. When you do, distribute X +1/+1 counters among any number of target creatures, where X is the exiled creature's toughness."))).toBe(false);
  });
  it('Nyssa of Traken (CR 701.21a, 603.12): one trigger for the sacrifice and the reflexive part; any other count word or type is another program', () => {
    const ok = compiled('Creature — Human', 'Whenever ~ attacks, sacrifice any number of artifacts. When you sacrifice one or more artifacts this way, tap up to that many target creatures and draw that many cards.');
    expect(fullyAutomated(ok)).toBe(true);
    const differs = (text: string): boolean => { const f = compiled('Creature — Human', text); return !(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(ok.abilities)); };
    expect(differs('Whenever ~ attacks, sacrifice any number of artifacts. When you sacrifice one or more artifacts this way, tap up to that many target creatures and draw two cards.')).toBe(true);
    expect(differs('Whenever ~ attacks, sacrifice any number of creatures. When you sacrifice one or more creatures this way, tap up to that many target creatures and draw that many cards.')).toBe(true);
  });
  it('Teferi Akosa of Zhalfir (CR 701.21, 603.12, 608.2h): the limit on mana value is the number of creatures tapped; lands and your own permanents are never offered', () => {
    const ok = compiled('Legendary Planeswalker — Teferi', "-3: Tap any number of untapped creatures you control. When you do, shuffle target nonland permanent an opponent controls with mana value X or less into its owner's library, where X is the number of creatures tapped this way.", { loyalty: '4' });
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"filter":{"notTypes":["Land"],"controller":"opponent","manaValue":{"op":"<=","value":{"q":"resultCount","step":"tapCandidates"}}}');
    expect(fullyAutomated(compiled('Legendary Planeswalker — Teferi', "-3: Tap any number of untapped creatures you control. When you do, shuffle target permanent an opponent controls with mana value X or less into its owner's library, where X is the number of creatures tapped this way.", { loyalty: '4' }))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-j-14 design 6.10 (local index): synthetic examples', () => {
  it('no edh-j-14 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
