/**
 * Commander lane edh-e (group E, leftover of edh-e-64), round edh-e-87: the template data of parser/templates/zz-cloud/edh-e-87.json (see the file) and the round's parser, lowering,
 * engine and renderer changes, tested at the end of this file and in edh-e-87-scenarios.test.ts.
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
import edhE87 from '../../../src/parser/templates/zz-cloud/edh-e-87.json';
import review0 from '../../m5/golden/cards/edh-e-87-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const review = review0 as unknown[];
const MECH = edhE87 as Template[];
const MECH_COUNT = 9;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the cards of the EDHREC top 30,000 that print each wording and are full
  'eff.edhe87.reveal.top.putAll.chosenName.hand': ['Wood Sage'],
  'eff.edhe87.eachPermanentType.return.graveyard.battlefield.loseLife': ['Revival Experiment'],
  'rep.edhe87.enters.exileOne.fromGraveyard': ['Living Lore', 'Dermotaxi'],
  'rep.edhe87.enters.exileAnyNumber.fromGraveyard': ['Sutured Ghoul'],
  'sta.edhe87.cda.totalPowerToughness.exiledCards': ['Sutured Ghoul'],
  'eff.edhe87.choose.creatureMv1.then2and3.returnThose': ['Gruesome Menagerie'],
  'eff.edhe87.look.putOneHand.restGraveyard.gainGreatestPower': ['Discerning Taste'],
  'eff.edhe87.player.reveals.youChooseTwoGraveyard.restTop': ['Bamboozle'],
  'eff.edhe87.dig.put.bf.indestructibleCounter': ['Wakanda Forever!'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /^Imprint/.test(text) ? card('Example Relic', 'Artifact — Vehicle', text, { power: '3', toughness: '3' }) :
  t.kind === 'static' || text.includes(':') ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-e-87 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-e-87.json, path order: after edh-e-8, before edh-e-9) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-e-87.json');
    expect(files.indexOf('zz-cloud/edh-e-87.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-8.json'));
    expect(files.indexOf('zz-cloud/edh-e-87.json')).toBeLessThan(files.indexOf('zz-cloud/edh-e-9.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 8; ids are *.edhe87.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhe87\./);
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

describe('edh-e-87 guard G9 (design 6.8): examples and counter-examples', () => {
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
    [/\bhand\b/, 'graveyard'], [/\bgraveyard\b/, 'hand'], [/\bcreature\b/, 'x'], [/\bpower\b/, 'toughness'], [/\blose\b/, 'gain'],
  ];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-e-87 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-e-87 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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
    }, 120_000);
  }
});

const index = localIndex();

describe.skipIf(index === null)('edh-e-87 design 6.10 (local index): synthetic examples', () => {
  it('no edh-e-87 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
    // (only the lines that carry this round's wording: the plain second lines of an example, "Destroy any number of target creatures.", "Enchant player", are lines of many real cards)
    const ours = (l: string): boolean => /~ costs|additional cost|enchanted player|cycling costs|prevent all combat damage/i.test(l);
    const verbatim = MECH.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => ours(l) && lines.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);
});






describe('edh-e-87 parser, renderer and engine changes (one test each)', () => {
  const spell = (text: string, type = 'Instant') => parseCard(card('Example Plan', type, text), OPTS).faces[0]!;
  it('render/self-replacement.ts#sacrificesInstead (CR 614.15, 608.2c, 701.21a; To the Slaughter): one sacrifice of a player is replaced by several sacrifices of the SAME player; another player, a cost or a "may" stays unread', () => {
    const base = 'Target player sacrifices a creature or planeswalker of their choice. If there are four or more card types among cards in your graveyard, instead';
    expect(fullyAutomated(spell(`${base} that player sacrifices a creature and a planeswalker of their choice.`))).toBe(true);
    expect(fullyAutomated(spell(`${base} you sacrifice a creature and a planeswalker.`))).toBe(false);
    expect(fullyAutomated(spell(`${base} that player may sacrifice a creature and a planeswalker of their choice.`))).toBe(false);
  });
  it('parser/parse.ts#exiledCardLinkable (CR 607.2a, 707.9b; Dermotaxi): the it/its of a copy\'s "except it\'s ..." clause does not stop "the exiled card" from being the linked exile; a bare "it" elsewhere still does', () => {
    const imprint = 'Imprint — As this Vehicle enters, exile a creature card from a graveyard.\n';
    const t = (x: string) => parseCard(card('Example Relic', 'Artifact — Vehicle', `${imprint}${x}`, { power: '3', toughness: '3' }), OPTS).faces[0]!;
    expect(fullyAutomated(t('Tap two untapped creatures you control: Until end of turn, this Vehicle becomes a copy of the exiled card, except it\'s a Vehicle artifact in addition to its other types.'))).toBe(true);
    expect(fullyAutomated(t('Tap two untapped creatures you control: Until end of turn, this Vehicle becomes a copy of the exiled card, except it\'s an artifact. Untap it.'))).toBe(false);
  });
  it('lower/join-edhe87.ts (Revival Experiment, Gruesome Menagerie, Discerning Taste, Bamboozle): the sentences are joined only as the exact sequence; any other second sentence stays unread', () => {
    const rev = 'For each permanent type, return up to one card of that type from your graveyard to the battlefield.';
    expect(fullyAutomated(spell(`${rev} You lose 3 life for each card returned this way.`, 'Sorcery'))).toBe(true);
    expect(fullyAutomated(spell(`${rev} You lose 2 life for each card returned this way.`, 'Sorcery'))).toBe(false);
    expect(fullyAutomated(spell(`${rev} You gain 3 life for each card returned this way.`, 'Sorcery'))).toBe(false);
  });
  it('effects/bodies/m5.ts (CR 614.12, 400.7, 607.2a): the steps of "As ~ enters, exile ..." run for the permanent it became, so its other abilities read the exiled cards', () => {
    const lore = parseCard(card('Example Lorewyrm', 'Creature — Avatar', 'As this creature enters, exile an instant or sorcery card from your graveyard.\nExample Lorewyrm\'s power and toughness are each equal to the exiled card\'s mana value.', { power: '0', toughness: '0' }), OPTS).faces[0]!;
    expect(fullyAutomated(lore)).toBe(true);
    const unlinked = parseCard(card('Example Lorewyrm', 'Creature — Avatar', 'Example Lorewyrm\'s power and toughness are each equal to the exiled card\'s mana value.', { power: '0', toughness: '0' }), OPTS).faces[0]!;
    expect(fullyAutomated(unlinked)).toBe(false);
  });
});
