/**
 * edh-k-35 (Commander group E, worker K=5; Eye of Ojer Taq // Apex Observatory): the template data of parser/templates/zz-cloud/edh-k-35.json and the parser,
 * renderer and engine support it needed. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every
 * counter-example does not parse or parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an
 * automated card (G2). Examples are synthetic wordings (design 6.10), checked against the local index when it is present. The behavior is in edh-k-35-scenarios.test.ts.
 *
 *   keywords/data/craft.json, render/kw.ts   "Craft with N that share a card type {cost}": quality "share a card type" (exileFrom.shareCardType, rules/cost-pick.ts)
 *   types/ability.ts, effects/bodies/m5.ts   "choose a card type shared among two exiled cards used to craft it": choose.sharedAmongRemembered
 *   effects/handlers/next-spell.ts           "of the chosen type" / "of the chosen color" for the free next spell (rider free)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhk35 from '../../../src/parser/templates/zz-cloud/edh-k-35.json';
import review from '../../m5/golden/cards/edh-k-35-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const EDHK35 = edhk35 as Template[];
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/**
 * Design 6.9 evidence for a stable template: each wording these templates read is printed by one card (The Enigma Jewel), so none can reach three golden cards
 * ("Narrow wordings"): each is stable on its hand-verified golden card plus these tests and the played scenarios (a deviation
 * from 6.9 that the round's record names for the owner).
 */
const GOLDEN: Readonly<Record<string, readonly string[]>> = {
  'kw.edhk35.craft.shareCardType': ['Eye of Ojer Taq // Apex Observatory'],
  'rep.edhk35.enters.tapped.choose.cardType.sharedCraft': ['Eye of Ojer Taq // Apex Observatory'],
  'eff.edhk35.nextSpell.free.chosen': ['Eye of Ojer Taq // Apex Observatory'],
  'sta.edhk35.asAttached.choose.craftedCreatureCard': ["Paleontologist's Pick-Axe // Dinosaur Headdress"],
  'sta.edhk35.attached.copyOfLastChosenCard': ["Paleontologist's Pick-Axe // Dinosaur Headdress"],
  'sta.edhk35.has.allActivatedOf.onceEachTurn': ['Mairsil, the Pretender'],
  'eff.edhk35.may.exile.handOrGraveyard.counterOnIt': ['Mairsil, the Pretender'],
};

/** A synthetic card in which an example is an ability of the right kind: a keyword line on an artifact, a triggered ability on a creature. */
function exampleCard(t: Template, text: string): OracleCard {
  if (t.kind === 'ability' || t.kind === 'static') return card('Example Relic', 'Artifact', text);
  if (t.kind === 'effect' && text.includes('\n')) return card('Example Relic', 'Artifact', text);
  return card('Example Brute', 'Creature — Elf Warrior', text, { power: '3', toughness: '3' });
}
const parsedWith = (t: Template, text: string) => parseCard(exampleCard(t, text), OPTS).faces[0]!;

describe('edh-k-35 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-k-35.json, after trigger.json, before zz-fast1/) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-k-35.json');
    expect(files.indexOf('zz-cloud/edh-k-35.json')).toBeGreaterThan(files.indexOf('trigger.json'));
    expect(files.indexOf('zz-cloud/edh-k-35.json')).toBeLessThan(files.findIndex((f) => f.startsWith('zz-fast1/')));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 8; ids are kw./rep./eff./sta.edhk35.*', () => {
    expect(EDHK35.length).toBe(7);
    for (const t of EDHK35) {
      expect(t.id, t.id).toMatch(/^(kw|rep|eff|sta)\.edhk35\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect([8, 9], t.id).toContain(t.since);
    }
  });
  it('design 6.9 (narrow wordings): a stable template has its hand-verified golden card(s); the review pins every card as full', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of EDHK35.filter((x) => x.status === 'stable')) {
      const cards = golden.filter((g) => g.verified.includes(`(${t.id}`) || g.verified.includes(` ${t.id},`)).map((g) => g.card);
      expect(cards.slice().sort(), t.id).toEqual([...(GOLDEN[t.id] ?? [])].sort());
    }
    for (const g of golden) expect(g.expect, g.card).toBe('full');
  });
  it('guard G3: a critical word a pattern spells out is listed in `consumes`', () => {
    for (const t of EDHK35) {
      const words = t.pattern.toLowerCase().replace(/\{[^}]*:[^}]*\}/g, ' ').split(/[^a-z']+/).filter(Boolean);
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'chosen', 'additional', 'except', "can't", 'would', 'next', 'then', 'still']) {
        if (words.includes(w)) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
      }
    }
  });
});

describe('edh-k-35 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of EDHK35) {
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

/** Near-miss mutations of one example sentence (design 6.8 G9): each must not parse, or parse to different JSON. */
function nearMisses(text: string): string[] {
  const body = text.replace(/\.$/, '');
  const out = text.endsWith('.') ? [`${body} unless it is blue.`, `${body} instead.`, `${body} at random.`, `${body} twice.`, `${body} if able.`] : [`${text} unless it is blue`, `${text}, and a Wizard`];
  const swaps: [RegExp, string][] = [
    [/\bthat share a card type\b/, 'that share a color'], [/\bcard type shared among two\b/, 'card type shared among three'], [/\bof the chosen type\b/, 'of the chosen color'], [/\bcan be cast\b/, 'may be cast'],
    [/\bused to craft\b/, 'exiled with'], [/\bexiled creature card\b/, 'exiled card'], [/\bthe last chosen card\b/, 'the chosen card'], [/\bthis turn\b/, 'this game'], [/\bnext spell\b/, 'first spell'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-k-35 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of EDHK35) {
    it(`${t.id}: an appended rider or a swapped key word never gives the example's JSON`, () => {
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

describe('edh-k-35 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of EDHK35) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (w === '~' || w === '~.' || w === '~,' || /^"?\{/.test(w) || w.includes('\n')) return;
          if (/^counters?[.,]?$/.test(words[i + 1] ?? '')) return; // a counter kind is any word (CR 122.1b)
          const end = w.match(/[.,"]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000);
  }
});

describe('edh-k-35 parser, renderer and engine support', () => {
  const pickAxe = (extra: string) => `As ~ becomes attached to a creature, choose an exiled creature card used to craft ~.\n${extra}`;
  it('CR 707.2c, 701.3a: "Equipped creature is a copy of the last chosen card." reads the card the Equipment chose as it became attached; a copy of anything else, or for a duration, stays manual', () => {
    const ok = parseCard(card('Example Gear', 'Artifact — Equipment', pickAxe('Equipped creature is a copy of the last chosen card.')), OPTS).faces[0]!;
    expect(fullyAutomated(ok), JSON.stringify(ok.diagnostics)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"copyOf":{"ref":"linked","link":"craftedCard"}');
    for (const x of ['Equipped creature is a copy of the last chosen card until end of turn.', 'Enchanted creature is a copy of the last chosen card.', 'Creatures you control are copies of the last chosen card.']) {
      expect(fullyAutomated(parseCard(card('Example Gear', 'Artifact — Equipment', pickAxe(x)), OPTS).faces[0]!), x).toBe(false);
    }
    // the copy sentence alone has no choice to read: manual (the link has no producer)
    const lone = compileCard({ ...card('Example Gear', 'Artifact — Equipment', 'Equipped creature is a copy of the last chosen card.\nEquip {1}'), layout: 'normal' } as OracleCard);
    expect(lone.automation?.level).not.toBe('full');
  });

  const face = (type: string, text: string) => parseCard(card('Example Relic', type, text), OPTS).faces[0]!;
  it('CR 702.167a: "Craft with two that share a card type {6}" is the craft keyword with the quality "share a card type" and two materials of any kind', () => {
    const t = EDHK35.find((x) => x.id === 'kw.edhk35.craft.shareCardType')!;
    expect(parsedWith(t, t.examples[0]!.text).abilities[0]).toMatchObject({ keyword: 'craft', filter: {}, amount: 2, quality: 'share a card type' });
  });
  it('fail closed: other shared qualities, a different count word or a missing cost are no reading', () => {
    for (const x of ['Craft with two that share a color {6}', 'Craft with two that share a creature type {6}', 'Craft with two that share a card type', 'Craft with one that share a card type {6}', 'Craft with two or more that share a card type {6}']) {
      expect(fullyAutomated(face('Artifact', x)), x).toBe(false);
    }
  });
  it('CR 614.12a, 205.2a: the type choice is limited to the types the crafted cards share, and nothing else of the choice is read that way (a plain choice stays plain)', () => {
    const t = EDHK35.find((x) => x.id === 'rep.edhk35.enters.tapped.choose.cardType.sharedCraft')!;
    expect(JSON.stringify(parsedWith(t, t.examples[0]!.text).abilities)).toContain('"sharedAmongRemembered":true');
    const plain = face('Artifact', 'This artifact enters tapped. As it enters, choose a card type.');
    expect(JSON.stringify(plain.abilities)).not.toContain('sharedAmongRemembered');
  });
  it('CR 118.9, 607.2d: "of the chosen type" reads the card type choice of the same face; with no such choice the sentence stays manual', () => {
    const f = face('Artifact', '{T}: The next spell you cast this turn of the chosen type can be cast without paying its mana cost.');
    expect(fullyAutomated(f)).toBe(false);
    const g = face('Artifact', 'This artifact enters tapped. As it enters, choose a card type shared among two exiled cards used to craft it.\n{T}: The next spell you cast this turn of the chosen type can be cast without paying its mana cost.');
    expect(fullyAutomated(g), JSON.stringify(g.diagnostics)).toBe(true);
    expect(JSON.stringify(g.abilities)).toContain('"rider":"free"');
    expect(JSON.stringify(g.abilities)).toContain('"chosen":{"link":"cardType","quality":"cardType"}');
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-k-35 design 6.10 (local index): synthetic examples', () => {
  it('no edh-k-35 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
    const lines = new Set<string>();
    for (const c of index ?? []) {
      for (const [name, text] of [[c.name, c.oracle_text], ...(c.card_faces ?? []).map((x) => [x.name, x.oracle_text])] as [string, string | undefined][]) {
        if (typeof text !== 'string') continue;
        for (const l of text.split('\n')) {
          lines.add(l.trim());
          lines.add(l.replaceAll(name, '~').replace(/\bthis (creature|land|artifact|enchantment|Aura|spell|card)\b/gi, '~').trim());
        }
      }
    }
    const verbatim = EDHK35.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);

  // the try step on real cards: each card reads its line with the named template, passes the exact render gate and is fully automated
  const REAL: Readonly<Record<string, readonly string[]>> = {
    'kw.edhk35.craft.shareCardType': ['Eye of Ojer Taq // Apex Observatory'],
    'rep.edhk35.enters.tapped.choose.cardType.sharedCraft': ['Eye of Ojer Taq // Apex Observatory'],
    'eff.edhk35.nextSpell.free.chosen': ['Eye of Ojer Taq // Apex Observatory'],
    'sta.edhk35.asAttached.choose.craftedCreatureCard': ["Paleontologist's Pick-Axe // Dinosaur Headdress"],
    'sta.edhk35.attached.copyOfLastChosenCard': ["Paleontologist's Pick-Axe // Dinosaur Headdress"],
    'sta.edhk35.has.allActivatedOf.onceEachTurn': ['Mairsil, the Pretender'],
    'eff.edhk35.may.exile.handOrGraveyard.counterOnIt': ['Mairsil, the Pretender'],
  };
  for (const [id, names] of Object.entries(REAL)) {
    it(`${id}: ${names.join(', ')} read their line with it, pass the render gate and are fully automated`, () => {
      for (const name of names) {
        const c = (index ?? []).find((x) => x.name === name);
        expect(c, name).toBeDefined();
        const p = parseCard(c!, OPTS);
        expect(p.faces.some((f) => f.templatesUsed.includes(id)), `${name}: ${p.faces.map((f) => f.templatesUsed.join(',')).join(' | ')}`).toBe(true);
        for (const f of p.faces) {
          expect(fullyAutomated(f), `${name}: ${JSON.stringify(f.diagnostics)}`).toBe(true);
          expect(f.gate.every((g) => g.ok), name).toBe(true);
        }
      }
    }, 60_000);
  }
});
