/**
 * Commander group F, round edh-f-30: the template data of parser/templates/zz-cloud/edh-f-30.json (see the file) and the round's parser, renderer and engine changes, tested
 * at the end of this file and in edh-f-30-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhF30 from '../../../src/parser/templates/zz-cloud/edh-f-30.json';
import review from '../../m5/golden/cards/edh-f-30-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhF30 as Template[];
const MECH_COUNT = 2;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf30.return.bf.underTheirControl': ['Jailbreak'],
  'eff.edhf30.token.withPowerEqualTo.andToughnessEqualTo': ['Soul Separator'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || t.kind === 'ability' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-f-30 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-f-30.json, path order: after edh-e-99, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-f-30.json');
    expect(files.indexOf('zz-cloud/edh-f-30.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-f-30.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhf30.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|kw)\.edhf30\./);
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

describe('edh-f-30 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-f-30 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-f-30 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-f-30 design 6.10 (local index): synthetic examples', () => {
  it('no edh-f-30 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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




// ---- the round's parser, renderer and engine changes --------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const json = (type: string, text: string): string => JSON.stringify(face(type, text).abilities);


describe('edh-f-30 hole reading "one or more cards are milled this way" (parser/holes/cond.ts, lower/conditions.ts; CR 701.17a, 603.12)', () => {
  it('names the mill right before it: the mill gets a name and the reflexive trigger waits for it', () => {
    const j = json('Sorcery', 'Each opponent mills two cards. When one or more cards are milled this way, draw a card.');
    expect(j).toContain('"op":"mill","who":{"ref":"each","who":"opponent"},"count":2,"as":"milled"},{"op":"reflexive","when":{"did":"milled"}');
  });
  it('near misses stay manual: after an instruction that is no mill, another participle, a number or a kind of card', () => {
    for (const t of ['Draw two cards. When one or more cards are milled this way, draw a card.', 'Each opponent mills two cards. When one or more cards are exiled this way, draw a card.',
      'Each opponent mills two cards. When two or more cards are milled this way, draw a card.', 'Each opponent mills two cards. When one or more land cards are milled this way, draw a card.']) {
      expect(fullyAutomated(face('Sorcery', t)), t).toBe(false);
    }
  });
});

describe('edh-f-30 hole reading "that permanent enters" and the mana value of the card that entered (parser/holes/cond.ts, lower/conditions.ts, lower/ability.ts; CR 603.12, 400.7, 202.3)', () => {
  it('after the return of ONE target onto the battlefield: the move gets a name, the reflexive trigger waits for it, and "equal or lesser mana value" compares with that permanent', () => {
    const j = json('Sorcery', 'Return target creature card from your graveyard to the battlefield. When that permanent enters, destroy target creature with equal or lesser mana value.');
    expect(j).toContain('"to":{"zone":"battlefield","controller":{"ref":"you"}},"as":"moved"},{"op":"reflexive","when":{"did":"moved"}');
    expect(j).toContain('"manaValue":{"op":"<=","value":{"q":"stat","stat":"manaValue","of":{"ref":"target","id":"t0"}}}');
  });
  it('near misses stay manual: several targets, a return to hand, nothing before it; and "equal or lesser mana value" with no permanent that entered and no spell cast', () => {
    for (const t of ['Return up to two target creature cards from your graveyard to the battlefield. When that permanent enters, draw a card.', 'Return target creature card from your graveyard to your hand. When that permanent enters, draw a card.',
      'When that permanent enters, draw a card.', 'Draw a card. When you do, destroy target creature with equal or lesser mana value.', 'Destroy target creature with equal or lesser mana value than that spell.']) {
      expect(fullyAutomated(face('Sorcery', t)), t).toBe(false);
    }
  });
  it('review: in a triggered ability "that permanent enters" is not read (the comparison would be with the trigger\'s event), and "than that spell" needs a spell cast', () => {
    expect(fullyAutomated(face('Creature — Ogre', 'When ~ enters, return target creature card from your graveyard to the battlefield. When that permanent enters, destroy target artifact with equal or lesser mana value.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Ogre', 'Whenever ~ attacks, exile target creature card with equal or lesser mana value than that spell from a graveyard.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Ogre', 'When ~ dies, exile target creature card with equal or lesser mana value than that spell from a graveyard.'))).toBe(false);
  });
  it('in a cast trigger "with equal or lesser mana value than that spell" is the spell cast (as "with equal or lesser mana value")', () => {
    const a = json('Creature — Wizard', 'Whenever you cast a spell, exile target instant card with equal or lesser mana value than that spell from a graveyard.');
    const b = json('Creature — Wizard', 'Whenever you cast a spell, exile target instant card with equal or lesser mana value from a graveyard.');
    expect(a).toContain('"of":{"ref":"event","role":"spell"}');
    expect(a.replaceAll(' than that spell', '')).toBe(b);
  });
});

describe('edh-f-30 template eff.edhf30.return.bf.underTheirControl (render/fold-edhf30.ts; CR 110.2, 404.1)', () => {
  it('is the return under its owner\'s control, only for ONE target card in an opponent\'s graveyard', () => {
    const a = json('Sorcery', 'Return target creature card from an opponent\'s graveyard to the battlefield under their control.');
    expect(a).toContain('"to":{"zone":"battlefield","controller":"owner"}');
    expect(jsonKey(face('Sorcery', 'Return target creature card from an opponent\'s graveyard to the battlefield under their control.').abilities))
      .toBe(jsonKey(face('Sorcery', 'Return target creature card from an opponent\'s graveyard to the battlefield under its owner\'s control.').abilities));
    for (const t of ['Return target creature card from your graveyard to the battlefield under their control.', 'Return target creature card from a graveyard to the battlefield under their control.',
      'Return up to two target creature cards from an opponent\'s graveyard to the battlefield under their control.', 'Return target creature an opponent controls to the battlefield under their control.']) {
      expect(fullyAutomated(face('Sorcery', t)), t).toBe(false);
    }
  });
});

describe('edh-f-30 a rider that sets the size of the token (parser/lower/anaphora.ts, templates/zz-cloud/edh-e-43.json "@into"; CR 111.4, 208.1, 608.2c)', () => {
  const SIZE = 'Its power is equal to that creature\'s power and its toughness is equal to that creature\'s toughness.';
  it('"that creature" is the one other creature, never the token; the rider reaches the token an "if" creates', () => {
    const j = json('Sorcery', `Destroy target creature. If that creature dies this way, create a black Vampire creature token. ${SIZE}`);
    expect(j).toContain('"subtypes":["Vampire"],"power":{"q":"stat","stat":"power","of":{"ref":"target","id":"t0"}},"toughness":{"q":"stat","stat":"toughness","of":{"ref":"target","id":"t0"}}');
    expect(json('Sorcery', `Tap target creature. Create a black Vampire creature token. ${SIZE}`)).toContain('"power":{"q":"stat","stat":"power","of":{"ref":"target","id":"t0"}}');
  });
  it('negative: with two other creatures named, or none, the sentence stays manual', () => {
    for (const t of [`Tap target creature. Untap another target creature. Create a black Vampire creature token. ${SIZE}`, `Create a black Vampire creature token. ${SIZE}`]) expect(fullyAutomated(face('Sorcery', t)), t).toBe(false);
  });
});

describe('edh-f-30 "that card" is never a token an instruction made (parser/lower/anaphora.ts#compatible; CR 108.2b, 111.6)', () => {
  it('after a token copy of the exiled card, "that card" is still the card', () => {
    const j = json('Artifact', '{T}: Exile target creature card from your graveyard. Create a token that\'s a copy of that card. Create a black Zombie creature token with power equal to that card\'s power and toughness equal to that card\'s toughness.');
    expect(j).toContain('"subtypes":["Zombie"],"power":{"q":"stat","stat":"power","of":{"ref":"target","id":"t0"}}');
  });
  it('negative: with no card named, "that card" after a token is unresolved (manual)', () => {
    expect(fullyAutomated(face('Sorcery', 'Create a 2/2 black Zombie creature token. Put a +1/+1 counter on that card.'))).toBe(false);
  });
});

describe('edh-f-30 the "it" of the reflexive trigger of an optional sacrifice of ~ inside a condition (parser/lower/anaphora.ts#focusAt; CR 603.12, 608.2c, 201.5)', () => {
  it('"Then if C, you may sacrifice ~. When you do, it deals 7 damage to any target.": the damage is dealt by ~, not by the token created before', () => {
    const j = json('Enchantment', 'At the beginning of your end step, create a 1/1 red Human creature token. Then if you control exactly thirteen permanents, you may sacrifice ~. When you do, it deals 7 damage to any target.');
    expect(j).toContain('"op":"damage","source":{"ref":"self"}');
  });
  it('only that shape: with an optional sacrifice of another permanent the reading is not changed ("it" is not read as ~)', () => {
    const j = json('Enchantment', 'At the beginning of your end step, create a 1/1 red Human creature token. Then if you control exactly thirteen permanents, you may sacrifice a land. When you do, it deals 7 damage to any target.');
    expect(j).not.toContain('"op":"damage","source":{"ref":"self"}');
  });
});
