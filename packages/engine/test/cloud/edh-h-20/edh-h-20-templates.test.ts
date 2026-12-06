/**
 * Commander group F, third wave, part 20, round edh-h-20: the template data of parser/templates/zz-cloud/edh-h-20.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-20-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH20 from '../../../src/parser/templates/zz-cloud/edh-h-20.json';
import review from '../../m5/golden/cards/edh-h-20-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH20 as Template[];
const MECH_COUNT = 1;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh20.anyPlayerMayExileThreeFromGraveyard.ifPlayerDoes': ['Carrion Wurm'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-20 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-20.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-20.json');
    expect(files.indexOf('zz-cloud/edh-h-20.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-20.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh20.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh20\./);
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

describe('edh-h-20 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-20 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-20 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-20: the hole readings, the lowering change and the render changes', () => {
  it('Warden of the Beyond (CR 406.1, 108.3): "as long as an opponent owns a card in exile" is the existence of a card in exile whose owner is an opponent; near misses are not read so', () => {
    const ok = compiled('Creature — Spirit', 'This creature has haste as long as an opponent owns a card in exile.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"condition":{"cond":"exists","of":{"ref":"each","filter":{"zone":"exile","isCard":true,"owner":"opponent"}}}');
    const typed = compiled('Creature — Spirit', 'This creature has haste as long as an opponent owns a creature card in exile.');
    expect(fullyAutomated(typed)).toBe(true);
    expect(JSON.stringify(typed.abilities)).toContain('"owner":"opponent"');
    for (const w of ['an opponent owns a card in a graveyard', 'an opponent owns two cards in exile', 'an opponent owns a card', 'an opponent owns cards in exile', 'each opponent owns a card in exile', 'an opponent owns a card you control in exile']) {
      const f = compiled('Creature — Spirit', `This creature has haste as long as ${w}.`);
      expect(fullyAutomated(f) && JSON.stringify(f.abilities).includes('"owner":"opponent"'), w).toBe(false);
    }
  });
  it('Ronom Hulk (CR 702.16a, 205.4a): "protection from snow" is the protection from the supertype, printed bare (the render says both "protection from snow permanents" and "protection from snow": m5/render/equivalence.test.ts)', () => {
    const bareForm = compiled('Creature — Beast', 'Protection from snow');
    expect(fullyAutomated(bareForm)).toBe(true);
    expect(JSON.stringify(bareForm.abilities)).toContain('"quality":"supertype:Snow"');
    expect(fullyAutomated(compiled('Creature — Beast', 'Protection from snowy'))).toBe(false);
  });
  it('Misfortune (CR 700.2e, 608.2c): after "An opponent chooses one --" a mode\'s "that player" is the opponent who chooses; without that header "that player" has no such antecedent', () => {
    const ok = compiled('Sorcery', 'An opponent chooses one —\n• You gain 4 life.\n• Example Relic deals 4 damage to that player.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"chooser":{"ref":"anOpponent"}');
    expect(json).toContain('{"op":"damage","source":{"ref":"self"},"to":{"ref":"anOpponent"},"amount":4}');
    // the controller's own choice of modes names no such player
    const own = compiled('Sorcery', 'Choose one —\n• You gain 4 life.\n• Example Relic deals 4 damage to that player.');
    expect(fullyAutomated(own)).toBe(false);
    // a mode with a TARGET described by that player is read (edh-j-323, Fatal Lore: the modes are chosen before the targets)
    const targeted = compiled('Sorcery', 'An opponent chooses one —\n• You gain 4 life.\n• Destroy target creature that player controls.');
    expect(fullyAutomated(targeted)).toBe(true); // edh-j-323: the mode chooser is read in a target phrase now (Fatal Lore)
  });
  it('Mindreaver (CR 607.2a, 201.2, 115.1): "target spell with the same name as a card exiled with ~" has ONE reading: the spell shares a name with a card of the linked exile', () => {
    const ok = compiled('Creature — Human Wizard', "When this creature enters, exile the top three cards of target player's library.\n{2}, Sacrifice this creature: Counter target spell with the same name as a card exiled with this creature.");
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"kind":"spell","min":1,"max":1');
    expect(json).toContain('"filter":{"sharesWith":{"with":{"ref":"each","filter":{"zone":"exile","is":{"ref":"linked","link":"exiled"},"isCard":true}},"quality":"name"}}');
    expect(json).not.toContain('"quality":"name"},"zone":"exile"');
    // "target creature card exiled with ~" (std-rx5) keeps its reading: the card itself is in the linked exile
    const rx5 = compiled('Creature — Human Wizard', "When this creature enters, exile the top three cards of target player's library.\n{2}, Sacrifice this creature: Return target creature card exiled with this creature to its owner's hand.");
    expect(JSON.stringify(rx5.abilities)).toContain('"zone":"exile","is":{"ref":"linked","link":"exiled"}');
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-20 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-20 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
