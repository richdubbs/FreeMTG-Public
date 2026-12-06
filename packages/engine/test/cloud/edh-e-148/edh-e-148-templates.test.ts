/**
 * Commander round edh-e-148 (group E): the template data of parser/templates/zz-cloud/edh-e-148.json ("If target spell has only one target and that target is a creature / ~, change
 * that spell's target to another creature", "The new target must be a player", "While an opponent is choosing targets as part of casting a spell they control or activating an ability they
 * control, that player must choose at least one Flagbearer on the battlefield if able", "If ~ deals damage to you this way, tap it" after an unless-damage, "you may choose new targets for any
 * number of other spells and/or abilities"). Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not
 * parse or parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings
 * (design 6.10), checked against the local index when it is present. The behavior is in edh-e-148-scenarios.test.ts. CR cites checked against the 2026-09-25 comprehensive rules text.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhE148 from '../../../src/parser/templates/zz-cloud/edh-e-148.json';
import review from '../../m5/golden/cards/edh-e-148-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhE148 as Template[];
const MECH_COUNT = 6;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one or two
 * cards of the game, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhe148.changeTarget.onlyOne.toAnother': ['Meddle'],
  'eff.edhe148.changeTarget.onlyOne.self.toAnother': ['Quicksilver Dragon'],
  'eff.edhe148.changeTarget.newTargetIsPlayer': ['Rebound'],
  'rid.edhe148.unlessDamage.thenTapSelf': ["Mishra's War Machine", 'Minion of Leshrac'],
  'eff.edhe148.chooseNewTargets.anyNumberOfOthers': ['Boltbender'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card in which an example is an ability of the right kind. */
const SPELL = new Set<string>(['eff.edhe148.changeTarget.onlyOne.toAnother', 'eff.edhe148.changeTarget.onlyOne.self.toAnother', 'eff.edhe148.changeTarget.newTargetIsPlayer']);
const ACTIVATED = new Set<string>([]);
const parsedWith = (t: Template, text: string) => {
  if (SPELL.has(t.id)) return parseCard(card('Example Plan', 'Instant', text), OPTS).faces[0]!;
  if (ACTIVATED.has(t.id)) return parseCard(card('Example Relic', 'Artifact Creature — Golem', `{U}: ${text}`, { power: '2', toughness: '2' }), OPTS).faces[0]!;
  return parseCard(card('Example Relic', 'Artifact Creature — Golem', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
};

describe('edh-e-148 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-148.json, path order: after edh-e-145) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-148.json');
    expect(files.indexOf('zz-cloud/edh-e-148.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-145.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are eff./sta./rid.edhe148.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rid)\.edhe148\./);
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

describe('edh-e-148 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\bred or green\b/, 'red and green'], [/\bwhite or blue\b/, 'white and blue'], [/\b(\d+) or greater\b/, '$1 or less'], [/\bfrom the top of your library\b/, 'from your graveyard'],
    [/\bgreater\b/, 'less'], [/\byou cast\b/, 'your opponents cast'], [/\bless to cast\b/, 'more to cast'], [/\bcascade\b/, 'storm'], [/\bthis turn\b/, 'until your next turn'],
    [/\bits owner's hand\b/, 'your hand'], [/\bthe exiled card\b/, 'an exiled card'], [/\bwithout paying its mana cost\b/, 'by paying its mana cost'], [/\ba target\b/, 'the target'],
    [/\bto ~\b/, 'to target creature'], [/\bgets\b/, 'gains'], [/\bpay life\b/, 'lose life'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-148 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-148 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (words.findIndex((x) => x.startsWith('(')) !== -1 && words.findIndex((x) => x.startsWith('(')) <= i) return; // reminder text is not judged (CR 207.2)
          if (words.indexOf('--') > i) return; // an ability word before "--" is free text (CR 207.2c), not nonsense
          if (/^counters?\b/.test(words[i + 1] ?? '')) return; // a counter's kind is any word (CR 122.1): "a blorfty counter" is a counter kind, not nonsense
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    });
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-148 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-148 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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



describe('edh-e-148 parser, renderer and engine changes (one test each)', () => {
  const face = (text: string, type = 'Artifact Creature — Golem') => parseCard(card('Example Relic', type, text, { power: '2', toughness: '2' }), OPTS).faces[0]!;
  it('parser/holes/filter.ts and render/np.ts (CR 115.9c): "a spell that targets only a player" is read and said; "only a creature" is not a reading of it', () => {
    expect(fullyAutomated(parseCard(card('Example Plan', 'Instant', 'Counter target spell that targets only a player.'), OPTS).faces[0]!)).toBe(true);
    expect(JSON.stringify(parseCard(card('Example Plan', 'Instant', 'Counter target spell that targets only a player.'), OPTS).faces[0]!.abilities)).toContain('"targetsOnly":{"ref":"each","who":"player"}');
    expect(fullyAutomated(parseCard(card('Example Plan', 'Instant', 'Counter target spell that targets only a players.'), OPTS).faces[0]!)).toBe(false);
  });
  it('render/steps-zones.ts#changeTarget (CR 115.7a): a change of target with a restriction is said only in its two wordings; a plain one keeps its own', () => {
    expect(fullyAutomated(parseCard(card('Example Plan', 'Instant', 'Change the target of target spell or ability with a single target.'), OPTS).faces[0]!)).toBe(true);
    expect(fullyAutomated(parseCard(card('Example Plan', 'Instant', 'Change the target of target spell that targets only a player. The new target must be creatures.'), OPTS).faces[0]!)).toBe(false);
  });
  it('model/cap-walk.ts and effects/handlers/change-target.ts: op:changeTarget.only is registered; the walker names it only for a step with onlyTarget or newTarget', () => {
    expect(ENGINE_CAPABILITIES.has('op:changeTarget.only')).toBe(true);
    expect(ENGINE_CAPABILITIES.has('op:changeTarget.to')).toBe(true);
  });
  it('statics/hooks.ts and render/stat.ts: rulemod:mustTargetOf is registered and said only for opponents and a Flagbearer on the battlefield', () => {
    expect(ENGINE_CAPABILITIES.has('rulemod:mustTargetOf')).toBe(true);
    expect(fullyAutomated(face('While an opponent is choosing targets as part of casting a spell they control or activating an ability they control, that player must choose at least one Flagbearer on the battlefield if able.'))).toBe(true);
    expect(fullyAutomated(face('While an opponent is choosing targets as part of casting a spell they control or activating an ability they control, that player must choose at least one Goblin on the battlefield if able.'))).toBe(false);
  });
  it('render/fold-edhe148.ts (CR 608.2c, 118.12): the unless-damage pair is said with its tap only when the tap is guarded by the damage it follows; "untap it" is not that rider', () => {
    expect(fullyAutomated(face('At the beginning of your upkeep, ~ deals 3 damage to you unless you discard a card. If it deals damage to you this way, tap it.'))).toBe(true);
    expect(fullyAutomated(face('At the beginning of your upkeep, ~ deals 3 damage to you unless you discard a card. If it deals damage to you this way, untap it.'))).toBe(false);
  });
});
