/**
 * Round edh-n-12: the template data of parser/templates/zz-cloud/edh-n-12.json (see the file) and the round's parser, lowering, engine and renderer changes, tested at the end of
 * this file and in edh-n-12-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhN12 from '../../../src/parser/templates/zz-cloud/edh-n-12.json';
import review from '../../m5/golden/cards/edh-n-12-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhN12 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one card, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhn12.youChooseUpToQ.fromHand.andExile': ['Reap Intellect'],
  'eff.edhn12.forEachExiledThisWay.searchSameName.exile': ['Reap Intellect'],
  'sta.edhn12.self.cantBeDestroyedByLethalDamageUnlessSingleSource': ['Ogre Enforcer'],
  'eff.edhn12.destroyAtEndOfCombat.ifDestroyedCounterOnFirstNextEnd': ['Infinite Authority'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });

/** A synthetic card with the example as its ability: a static or a triggered ability on a creature, an Aura for "enchanted creature", a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card('Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) || text.startsWith('This creature')
    ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text, /\bX\b/.test(text) ? { mana_cost: '{X}' } : {}), OPTS).faces[0]!;

describe('edh-n-12 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-n-12.json, path order: after edh-misc-6, before edh-next-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-n-12.json');
    expect(files.indexOf('zz-cloud/edh-n-12.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-misc-6.json'));
    expect(files.indexOf('zz-cloud/edh-n-12.json')).toBeLessThan(files.indexOf('zz-cloud/edh-next-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhn12.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhn12\./);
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

describe('edh-n-12 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\bsingle source\b/, 'second source'], [/\bup to X\b/, 'exactly X'], [/\bnonland\b/, 'land'], [/\bany number\b/, 'one'], [/\bexile them\b/, 'discard them'],
    [/\bthe other creature\b/, 'target creature'], [/\bnext end step\b/, 'next upkeep'], [/\bwas destroyed\b/, 'was exiled'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-n-12 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-n-12 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000); // like the other rounds' G2 guards: one parse per word of each example
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-n-12 design 6.10 (local index): synthetic examples', () => {
  it('no edh-n-12 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

describe('edh-n-12 parser, renderer and engine changes (one test each)', () => {
  const creature = (text: string) => parseCard(card('Example Beast', 'Creature — Ogre', text, { power: '3', toughness: '4' }), OPTS).faces[0]!;
  it('statics/hooks.ts#lethalNeedsOneSourceReader + core/sba-objects.ts (CR 704.5g, 120.3e): the single-source lethal damage rule is registered and read for the creature itself only', () => {
    expect(ENGINE_CAPABILITIES.has('rulemod:lethalNeedsOneSource')).toBe(true);
    expect(fullyAutomated(creature("Example Beast can't be destroyed by lethal damage unless lethal damage dealt by a single source is marked on it."))).toBe(true);
    expect(fullyAutomated(creature("Creatures you control can't be destroyed by lethal damage unless lethal damage dealt by a single source is marked on them.")), 'a rule for other creatures stays manual').toBe(false);
  });
  it('parser/lower/join-edhn12.ts (CR 603.7, 608.2c): the destruction at end of combat and its counter sentence are joined only as one exact run', () => {
    const aura = (text: string) => parseCard(card('Example Boon', 'Enchantment — Aura', `Enchant creature\n${text}`), OPTS).faces[0]!;
    const lead = 'Whenever enchanted creature blocks or becomes blocked by a creature with toughness 3 or less, destroy the other creature at end of combat.';
    expect(fullyAutomated(aura(`${lead} At the beginning of the next end step, if that creature was destroyed this way, put a +1/+1 counter on the first creature.`))).toBe(true);
    expect(fullyAutomated(aura(`${lead} At the beginning of the next end step, put a +1/+1 counter on the first creature.`)), 'no condition').toBe(false);
    expect(fullyAutomated(aura(`${lead} At the beginning of your next end step, if that creature was destroyed this way, put a +1/+1 counter on the first creature.`)), "your end step").toBe(false);
  });
  it('render/fold-edhn12.ts: only a +N/+N counter, one of them, is printed as the Infinite Authority sentences; a shield counter or two counters stays partial', () => {
    const aura = (tail: string) => compileCard(card('Example Boon', 'Enchantment — Aura', `Enchant creature\nWhenever enchanted creature blocks or becomes blocked by a creature with toughness 3 or less, destroy the other creature at end of combat. ${tail}`)).automation.level;
    expect(aura('At the beginning of the next end step, if that creature was destroyed this way, put a +1/+1 counter on the first creature.')).toBe('full');
    expect(aura('At the beginning of the next end step, if that creature was destroyed this way, put a shield counter on the first creature.')).not.toBe('full');
    expect(aura('At the beginning of the next end step, if that creature was destroyed this way, put two +1/+1 counters on the first creature.')).not.toBe('full');
  });
});
