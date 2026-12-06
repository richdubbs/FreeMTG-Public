/**
 * Commander group B, part 2, round edh-b-41 (the hard remainder of the EDHREC top 30,000): the template data of parser/templates/zz-cloud/edh-b-41.json (see the file) and the round's parser, lowering,
 * engine and renderer changes, tested at the end of this file and in edh-b-41-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhB41 from '../../../src/parser/templates/zz-cloud/edh-b-41.json';
import review from '../../m5/golden/cards/edh-b-41-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';
import { compileCard, type OracleCard } from '../../../src/index';

const MECH = edhB41 as Template[];
const MECH_COUNT = 5;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the card of the EDHREC top 30,000 that prints the wording and is full
  'sta.edhb41.each.has.madness.manaCost': ['Falkenrath Gorger'],
  'trg.edhb41.permanentEntering.causesTrigger': ['Strict Proctor'],
  'trg.edhb41.spell.causesYouToGainLife': ['Firesong and Sunspeaker'],
  'rid.edhb41.encore.costIsManaCost': ['Araumi of the Dead Tide'],
  'eff.edhb41.youMayRemoveAllOfThem': ['Sarulf, Realm Eater'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-41 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-41.json, path order: after edh-b-4, before edh-b-5) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-41.json');
    expect(files.indexOf('zz-cloud/edh-b-41.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-4.json'));
    expect(files.indexOf('zz-cloud/edh-b-41.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-5.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb41.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhb41\./);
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

describe('edh-b-41 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\bmore\b/, 'fewer'], [/\badditional\b/, 'other'], [/\bshares\b/, 'lacks'], [/\bor less\b/, 'or greater'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-b-41 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-41 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?\b/.test(words[i + 1] ?? '')) return; // a counter's kind is any word (CR 122.1): "a blorfty counter" is a counter kind, not nonsense
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000);
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-b-41 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-41 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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




// ---- the round's parser, engine and renderer changes -------------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string, extra: Record<string, string> = {}) => parseCard(card('Test Card', type, text, { ...(/Creature/.test(type) ? { power: '2', toughness: '2' } : {}), ...extra }), OPTS).faces[0]!;
const level = (type: string, text: string): string => compileCard({ name: 'Test Card', layout: 'normal', mana_cost: '{1}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(/Creature/.test(type) ? { power: '2', toughness: '2' } : {}) } as unknown as OracleCard).automation.level;

describe('edh-b-41 "Each <subtype> creature card you own that isn\'t on the battlefield has madness. The madness cost is equal to its mana cost." (CR 702.35a, 118.9)', () => {
  it('a granted madness whose cost is the card\'s mana cost, in every zone but the battlefield', () => {
    const f = face('Creature — Vampire', 'Each Zombie creature card you own that isn\'t on the battlefield has madness. The madness cost is equal to that card\'s mana cost.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"keyword":"madness","text":"madness","costIsManaCost":true');
    expect(s).toContain('"subtypes":["Zombie"]');
    expect(s).toContain('"zone":["hand","graveyard","library","exile","command","stack"]');
  });
  it('without the cost sentence, or with a cost other than the mana cost, it is not read (the negative cases)', () => {
    expect(level('Creature — Vampire', 'Each Zombie creature card you own that isn\'t on the battlefield has madness.')).not.toBe('full');
    expect(level('Creature — Vampire', 'Each Zombie creature card you own that isn\'t on the battlefield has madness. The madness cost is equal to its mana value.')).not.toBe('full');
  });
});

describe('edh-b-41 "Whenever a permanent entering causes a triggered ability to trigger" (abilityTriggered causedBy anyEntering; CR 603.2, 603.6a)', () => {
  it('the event names any entering permanent as the cause', () => {
    const f = face('Creature — Spirit', 'Whenever a permanent entering causes a triggered ability to trigger, you gain 1 life.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"ev":"abilityTriggered","causedBy":"anyEntering"');
  });
  it('another cause in the same words is not read as this one (the negative cases)', () => {
    expect(JSON.stringify(face('Creature — Spirit', 'Whenever a permanent leaving causes a triggered ability to trigger, you gain 1 life.').abilities)).not.toContain('"causedBy":"anyEntering"');
    expect(JSON.stringify(face('Creature — Spirit', 'Whenever a permanent entering causes an activated ability to trigger, you gain 1 life.').abilities)).not.toContain('"causedBy":"anyEntering"');
  });
});

describe('edh-b-41 "Whenever a <spell> causes you to gain life" (lifeChanged bySpell; CR 119.3, 120.3f)', () => {
  it('the life event carries the description of the spell', () => {
    const f = face('Creature — Minotaur', 'Whenever a blue instant spell causes you to gain life, draw a card.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"bySpell"');
    expect(s).toContain('"colors":["U"]');
  });
  it('"causes you to lose life" and a source that is no spell are not read as this (the negative cases)', () => {
    expect(JSON.stringify(face('Creature — Minotaur', 'Whenever a blue instant spell causes you to lose life, draw a card.').abilities)).not.toContain('"bySpell"');
    expect(JSON.stringify(face('Creature — Minotaur', 'Whenever a blue creature causes you to gain life, draw a card.').abilities)).not.toContain('"bySpell"');
  });
});

describe('edh-b-41 "Exile cards from your graveyard equal to the number of opponents you have" (parser/holes/cost.ts, model/cap-walk.ts, actions/activate.ts; CR 118.3, 602.2b) and the encore cost rider', () => {
  it('a cost part with the count of your opponents, automated as an activated ability\'s cost only', () => {
    const text = '{T}, Exile cards from your graveyard equal to the number of opponents you have: Draw a card.';
    expect(JSON.stringify(face('Artifact', text).abilities)).toContain('{"kind":"exileFrom","zone":"graveyard","count":{"q":"countPlayers","of":{"ref":"each","who":"opponent"}}}');
    expect(level('Artifact', text)).toBe('full');
    expect(level('Artifact', '{T}, Exile cards from your graveyard equal to the number of opponents you have: Add {C}.')).not.toBe('full');
    expect(level('Sorcery', 'As an additional cost to cast this spell, exile cards from your graveyard equal to the number of opponents you have.\nDraw a card.')).not.toBe('full');
    expect(level('Artifact', '{T}, Exile cards from your graveyard equal to the number of players: Draw a card.')).not.toBe('full');
  });
  it('"The encore cost is equal to its mana cost." after a resolved grant of encore alone; after another keyword it is not read (the negative case)', () => {
    const f = face('Artifact', '{3}, {T}: Target creature card in your graveyard gains encore until end of turn. The encore cost is equal to its mana cost.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"keyword":"encore","text":"encore","costIsManaCost":true');
    expect(fullyAutomated(face('Artifact', '{3}, {T}: Target creature card in your graveyard gains unearth until end of turn. The encore cost is equal to its mana cost.'))).toBe(false);
  });
});

describe('edh-b-41 "remove all of them" after an intervening if about ~\'s counters, and "If you do, ... counters removed this way" (parser/lower/edhb41.ts, parser/lower/conditions.ts; CR 603.4, 122.1, 608.2c)', () => {
  it('all counters of the kind the condition counted, from ~; the "if you do" sentence reads the number the optional removal took', () => {
    const f = face('Creature — Wolf', 'At the beginning of your end step, if ~ has two or more charge counters on it, you may remove all of them. If you do, draw cards equal to the number of counters removed this way.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('{"op":"removeCounters","from":{"ref":"self"},"count":"all","kind":"charge"}');
    expect(s).toContain('{"q":"countersRemoved","step":"removed"}');
  });
  it('with no such condition, a condition about another object, or about something else, the sentence stays manual (the negative cases)', () => {
    expect(fullyAutomated(face('Creature — Wolf', 'At the beginning of your end step, you may remove all of them. If you do, draw a card.'))).toBe(false);
    expect(fullyAutomated(face('Enchantment — Aura', 'Enchant creature\nAt the beginning of your end step, if enchanted creature has two or more charge counters on it, you may remove all of them. If you do, draw a card.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Wolf', 'At the beginning of your end step, if you control two or more artifacts, you may remove all of them. If you do, draw a card.'))).toBe(false);
  });
  it('"If you do" after an option that removes no counters does not read "removed this way" (the negative case)', () => {
    expect(fullyAutomated(face('Creature — Wolf', 'When ~ enters, you may draw a card. If you do, you gain life equal to the number of counters removed this way.'))).toBe(false);
  });
});

describe('edh-b-41 golden entries', () => {
  it('every card is pinned full', () => { for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full'); });
});
