/**
 * Commander group B, part 2, round edh-b-46 (the hard remainder of the EDHREC top 30,000): the template data of parser/templates/zz-cloud/edh-b-46.json (see the file) and the round's parser, lowering,
 * engine and renderer changes, tested at the end of this file and in edh-b-46-scenarios.test.ts.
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
import edhB46 from '../../../src/parser/templates/zz-cloud/edh-b-46.json';
import review from '../../m5/golden/cards/edh-b-46-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';
import { compileCard, type OracleCard } from '../../../src/index';

const MECH = edhB46 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the card of the EDHREC top 30,000 that prints the wording and is full
  'eff.edhb46.player.mayPay.forEach': ['Overencumbered'],
  'eff.edhb46.player.createsThreeTokens': ['Overencumbered'],
  'eff.edhb46.attachSelf.toPlayer': ['Archnemesis'],
  'sta.edhb46.group.getPT.cantBeSacrificed': ['Garland, Royal Kidnapper'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-46 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-46.json, path order: after edh-b-4, before edh-b-5) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-46.json');
    expect(files.indexOf('zz-cloud/edh-b-46.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-4.json'));
    expect(files.indexOf('zz-cloud/edh-b-46.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-5.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb46.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhb46\./);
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

describe('edh-b-46 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-b-46 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-46 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-b-46 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-46 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

describe('edh-b-46 "<player> may pay <cost> for each <things>" and "<player> creates A, B, and C" (CR 118.12, 608.2d, 111.1)', () => {
  it('the payment is the cost times the count, counted as the ability resolves', () => {
    const f = face('Enchantment', 'At the beginning of combat on your turn, target opponent may pay {2} for each creature they control. If they don\'t, you gain 3 life.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"times":{"q":"count","of":{"ref":"each","filter":{"types":["Creature"],"controller":{"ref":"target","id":"t0"}}}}');
  });
  it('three tokens made by the player named, one list', () => {
    const f = face('Enchantment', 'When ~ enters, each opponent creates a Treasure token, a Food token, and a Clue token.');
    expect(fullyAutomated(f)).toBe(true);
    expect((JSON.stringify(f.abilities).match(/"op":"createToken","who":\{"ref":"each","who":"opponent"\}/g) ?? []).length).toBe(3);
  });
  it('your own three tokens keep the older reading; two tokens for a player are not this template (the negative cases)', () => {
    expect(face('Enchantment', 'When ~ enters, create a Treasure token, a Food token, and a Clue token.').templatesUsed).not.toContain('eff.edhb46.player.createsThreeTokens');
    expect(face('Enchantment', 'When ~ enters, target opponent creates a Treasure token and a Food token.').templatesUsed).not.toContain('eff.edhb46.player.createsThreeTokens');
  });
});

describe('edh-b-46 "whenever you attack enchanted player" (parser/holes/event.ts, render/refs.ts; CR 508.1b, 603.2c) and "attach ~ to that player" (op:attach.toEventPlayer; CR 303.4, 701.3a)', () => {
  it('one batch of your attackers against the enchanted player; "that player" is the player attacked', () => {
    const f = face('Enchantment — Aura', 'Enchant player\nWhenever you attack enchanted player, that player discards a card.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('{"ev":"attacks","attacker":{"controller":"you"},"count":{"op":">=","value":1},"defender":{"ref":"enchantedPlayer"}}');
    expect(s).toContain('"who":{"ref":"event","role":"defender"}');
  });
  it('the older "a player attacks enchanted player" keeps "that player" for the attacking player (unchanged)', () => {
    const s = JSON.stringify(face('Enchantment — Aura Curse', 'Enchant player\nWhenever a player attacks enchanted player with one or more creatures, that attacking player may draw a card.').abilities);
    expect(s).not.toContain('"role":"defender"');
  });
  it('attaching to the event\'s player is automated; to you, a group or the defending player it is not (the capability walker names a form nothing registers)', () => {
    expect(level('Enchantment — Aura', 'Enchant player\nWhenever a player attacks you, you may attach ~ to that player.')).toBe('full');
    expect(level('Enchantment — Aura', 'Enchant player\nWhenever a player attacks you, you may attach ~ to you.')).not.toBe('full');
    expect(level('Enchantment — Aura', 'Enchant player\nWhenever a player attacks you, you may attach ~ to each opponent.')).not.toBe('full');
    expect(level('Enchantment — Aura', 'Enchant player\nWhenever a creature you control attacks, you may attach ~ to defending player.')).not.toBe('full');
  });
});

describe('edh-b-46 "for as long as they\'re the monarch" (dur:asLongAs.monarch) and "<group> get +N/+N and can\'t be sacrificed" (CR 726.1, 611.2b, 701.21a)', () => {
  it('the duration is the event\'s player being the monarch; only that condition is advertised', () => {
    const text = 'Whenever an opponent becomes the monarch, gain control of target creature that player controls for as long as they\'re the monarch.';
    expect(JSON.stringify(face('Creature — Human', text).abilities)).toContain('"duration":{"d":"asLongAs","cond":{"cond":"designation","who":{"ref":"event","role":"player"},"what":"monarch"}}');
    expect(level('Creature — Human', text)).toBe('full');
    expect(level('Creature — Human', 'Whenever an opponent becomes the monarch, gain control of target creature that player controls for as long as that player is the monarch.')).toBe('full');
    expect(level('Creature — Human', 'Whenever an opponent becomes the monarch, gain control of target creature that player controls for as long as you control three or more artifacts.')).not.toBe('full');
    expect(level('Creature — Human', 'Whenever an opponent becomes the monarch, gain control of target creature that player controls for as long as there is no monarch.')).not.toBe('full');
  });
  it('the static ability: a P/T change and the ban on sacrificing for the same group', () => {
    const f = face('Creature — Human', 'Goblins you control get +1/+1 and can\'t be sacrificed.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('{"s":"restrict","subject":{"ref":"each","filter":{"subtypes":["Goblin"],"controller":"you"}},"mode":"cant","action":"beSacrificed"}');
  });
});

describe('edh-b-46 golden entries', () => {
  it('every card is pinned full', () => { for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full'); });
});
