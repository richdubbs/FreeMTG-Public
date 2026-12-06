/**
 * Commander group F, third wave, part 20, second round edh-h-40: the template data of parser/templates/zz-cloud/edh-h-40.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-40-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH40 from '../../../src/parser/templates/zz-cloud/edh-h-40.json';
import review from '../../m5/golden/cards/edh-h-40-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH40 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh40.prevent.nextSourceOfChoice.you.exileTopEqual': ['Bone Mask'],
  'eff.edhh40.return.exiledCardNamed.battlefield.owner': ['Sengir Nosferatu'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-40 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-40.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-40.json');
    expect(files.indexOf('zz-cloud/edh-h-40.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-40.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh40.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh40\./);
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

describe('edh-h-40 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-40 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-40 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-40: the hole readings, the join and the folds', () => {
  it('Orcish Mine (CR 122.1, 603.2): "when the last <kind> counter is removed from ~" is the removal that leaves none on the permanent itself; near misses are not read so', () => {
    const ok = compiled('Enchantment', 'When the last fuse counter is removed from this enchantment, draw a card.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('{"ev":"counters","change":"removed","kind":"fuse","last":true,"on":{"self":true}}');
    // in exile (edhe113) the older reading keeps its own pattern
    const exiled = compiled('Creature — Spirit', "When the last time counter is removed from this creature while it's exiled, draw a card.");
    expect(JSON.stringify(exiled.abilities)).toContain('"on":{"self":true,"zone":"exile"}');
    for (const w of ['When the last counter is removed from this enchantment', 'When the last fuse counter is removed from a creature you control', 'When the last fuse counter is put on this enchantment', 'When the last fuse counters are removed from this enchantment', 'Whenever the last fuse counter is removed from enchanted land']) {
      const f = compiled('Enchantment', `${w}, draw a card.`);
      expect(fullyAutomated(f) && JSON.stringify(f.abilities).includes('"last":true'), w).toBe(false);
    }
    // a plain removal trigger is unchanged
    expect(JSON.stringify(compiled('Enchantment', 'Whenever a fuse counter is removed from this enchantment, draw a card.').abilities)).not.toContain('"last"');
  });
  it('Grim Reminder (CR 201.2, 601.2): "each opponent who cast a spell this turn with the same name as <object>" names the object; the bare phrase keeps its JSON; other wordings are not read so', () => {
    const ok = compiled('Sorcery', 'Search your library for a creature card and reveal it. Each opponent who cast a spell this turn with the same name as that card discards a card. Then shuffle.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('{"ref":"eachWho","who":"opponent","did":{"ev":"cast"},"scope":"turn","spellNamedAs":{"ref":"bound","name":"search"}}');
    const bareForm = compiled('Sorcery', 'Each opponent who cast a spell this turn loses 2 life.');
    expect(fullyAutomated(bareForm)).toBe(true);
    expect(JSON.stringify(bareForm.abilities)).not.toContain('spellNamedAs');
    for (const w of ['Each opponent who cast a spell this turn with the same mana value as that card loses 2 life.', 'Each player who cast a spell this turn with the same name as that card loses 2 life.', 'Each opponent who cast a spell last turn with the same name as that card loses 2 life.']) {
      const f = compiled('Sorcery', `Search your library for a creature card and reveal it. ${w} Then shuffle.`);
      expect(fullyAutomated(f) && JSON.stringify(f.abilities).includes('spellNamedAs'), w).toBe(false);
    }
    // with no object for "that card" the sentence is not automated (fail closed)
    expect(fullyAutomated(compiled('Sorcery', 'Each opponent who cast a spell this turn with the same name as that card loses 2 life.'))).toBe(false);
  });
  it('Bone Mask (CR 615.5): the two sentences are one prevention with its additional effect; the first sentence alone keeps its own template', () => {
    const ok = compiled('Artifact', '{2}, {T}: The next time a source of your choice would deal damage to you this turn, prevent that damage. Exile cards from the top of your library equal to the damage prevented this way.');
    expect(ok.templatesUsed).toContain('eff.edhh40.prevent.nextSourceOfChoice.you.exileTopEqual');
    expect(JSON.stringify(ok.abilities)).toContain('"then":[{"op":"move","what":{"ref":"topCards","player":{"ref":"you"},"count":{"q":"preventedAmount"}},"to":{"zone":"exile"}}]');
    const alone = compiled('Artifact', '{2}, {T}: The next time a source of your choice would deal damage to you this turn, prevent that damage.');
    expect(fullyAutomated(alone)).toBe(true);
    expect(alone.templatesUsed).not.toContain('eff.edhh40.prevent.nextSourceOfChoice.you.exileTopEqual');
  });
  it('Sengir Nosferatu (CR 201.2, 406.1): "return an exiled card named N to the battlefield under its owner\'s control" is a choice on resolution among the cards in exile with that name, also inside a token\'s quoted ability', () => {
    const ok = compiled('Creature — Vampire', '{1}{B}, Exile this creature: Create a 1/2 black Bat creature token with flying. It has "{1}{B}, Sacrifice this token: Return an exiled card named Ornithopter to the battlefield under its owner\'s control."');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"from":{"ref":"each","filter":{"zone":"exile","isCard":true,"name":"Ornithopter"}},"min":1,"max":1,"as":"exiledNamed"');
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-40 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-40 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
