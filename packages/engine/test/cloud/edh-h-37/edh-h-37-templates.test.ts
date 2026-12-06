/**
 * Commander group F, round edh-h-37: the template data of parser/templates/zz-cloud/edh-h-37.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-37-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH37 from '../../../src/parser/templates/zz-cloud/edh-h-37.json';
import review from '../../m5/golden/cards/edh-h-37-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH37 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'sta.edhh37.aslong.pump.color.grant.andHas': ['Wayward Angel'],
  'sta.edhh37.attached.pump.cantBeBlocked.unlessAttackingItsOwner': ['Become the Pilot'],
  'sta.edhh37.altCost.spendOnlyManaFrom.thisWay': ['Security Rhox'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  text.startsWith('Enchant ') ? card('Example Binding', 'Enchantment — Aura', text)
    : t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text),
  OPTS,
).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-37 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-37.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-37.json');
    expect(files.indexOf('zz-cloud/edh-h-37.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-e-99.json'));
    expect(files.indexOf('zz-cloud/edh-h-37.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh37.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh37\./);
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

describe('edh-h-37 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-37 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-37 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-37: the lowering, renderer and engine changes', () => {
  it('Wayward Angel (CR 613.1f): the keywords and the quoted ability are ONE grant list (each granted ability has its own key, statics/abilities.ts#grantedKey); a creature type or a loss is not this reading', () => {
    const ok = compiled('Creature — Angel', 'As long as you control a Swamp, ~ gets +1/+1, is black, has menace, and has "At the beginning of your upkeep, you lose 1 life."');
    expect(fullyAutomated(ok)).toBe(true);
    const mods = (ok.abilities[0] as unknown as { effects: { mods: { layer: unknown; add?: unknown[] }[] }[] }).effects[0]!.mods;
    expect(mods.filter((m) => m.layer === 6).length).toBe(1);
    expect(mods.find((m) => m.layer === 6)!.add!.length).toBe(2);
    // the older reading of one grant keeps its JSON and its words
    const one = compiled('Creature — Angel', 'As long as you control a Swamp, ~ gets +1/+1, is black, and has menace.');
    expect(fullyAutomated(one)).toBe(true);
    expect(fullyAutomated(compiled('Creature — Angel', 'As long as you control a Swamp, ~ gets +1/+1, is a Zombie, has menace, and has "At the beginning of your upkeep, you lose 1 life."'))).toBe(false);
  });
  it('Shapeshifter\'s Marrow (CR 707.2, 608.2c; render/fold-edhh37.ts: the reading is the older templates\', eff.edhe149.thePlayer.putsIt.intoTheirGraveyard and eff.r4copy.becomeCopy; the round adds the words the render gate accepts): only right after a reveal of the top card by a player other than "you"; another destination or another object that becomes the copy is not this reading', () => {
    const lead = "At the beginning of each opponent's upkeep, that player reveals the top card of their library.";
    const ok = compiled('Enchantment', `${lead} If it's a creature card, the player puts the card into their graveyard and ~ becomes a copy of that card.`);
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"then":[{"op":"move","what":{"ref":"bound","name":"them"},"to":{"zone":"graveyard"}},{"op":"effect","duration":{"d":"permanent"},"effects":[{"s":"continuous","affects":{"ref":"self"},"mods":[{"layer":"1a","copyOf":{"ref":"bound","name":"them"}}]}]}]');
    for (const near of [
      `${lead} If it's a creature card, the player puts the card into their hand and ~ becomes a copy of that card.`,
      `${lead} If it's a creature card, the player puts the card into their graveyard and target creature becomes a copy of that card.`,
      "At the beginning of your upkeep, reveal the top card of your library. If it's a creature card, the player puts the card into their graveyard and ~ becomes a copy of that card.",
      "At the beginning of your upkeep, if it's a creature card, the player puts the card into their graveyard and ~ becomes a copy of that card.",
    ]) expect(fullyAutomated(compiled('Enchantment', near)), near).toBe(false);
  });
  it('Become the Pilot (CR 509.1b, 506.2, 108.3): the ban holds while the defending player is not the enchanted creature\'s owner; "its controller", "if" and a ban on blocking are not this reading', () => {
    const aura = (text: string) => parseCard(card('Example Binding', 'Enchantment — Aura', `Enchant creature\n${text}`), OPTS).faces[0]!;
    const ok = aura("Enchanted creature gets +1/+1 and can't be blocked unless it's attacking its owner or a permanent its owner controls.");
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"action":"beBlocked","when":{"cond":"not","of":{"cond":"exists","of":{"ref":"each","filter":{"is":{"ref":"attachedTo"},"attacking":{"defender":{"ref":"ownerOf","object":{"ref":"attachedTo"}},"orPlaneswalker":true}}}}}');
    for (const near of [
      "Enchanted creature gets +1/+1 and can't be blocked unless it's attacking its controller or a permanent its controller controls.",
      "Enchanted creature gets +1/+1 and can't be blocked if it's attacking its owner or a permanent its owner controls.",
      "Enchanted creature gets +1/+1 and can't be blocked unless it's attacking its owner.",
    ]) expect(JSON.stringify(aura(near).abilities), near).not.toContain('"orPlaneswalker":true');
  });
  it('Security Rhox (CR 118.9, 601.2h): the rule names its alternative cost (`viaAlt`); the capability feature:rulemod.spendManaOnlyFrom.viaAlt is the engine\'s; "to cast this spell" keeps the rule for every way of casting', () => {
    const ok = compiled('Creature — Rhino', "You may pay {1}{U} rather than pay ~'s mana cost. Spend only mana produced by artifacts to cast it this way.");
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"effects":[{"s":"alternativeCost","cost":{"mana":[{"kind":"generic","amount":1},{"kind":"colored","color":"U"}]},"name":"alternativeSpendOnly"},{"s":"rule","rule":"spendManaOnlyFrom","of":{"types":["Artifact"]},"viaAlt":"alternativeSpendOnly"}]');
    expect(ENGINE_CAPABILITIES.has('feature:rulemod.spendManaOnlyFrom.viaAlt')).toBe(true);
    expect(ENGINE_CAPABILITIES.has('feature:rulemod.viaAlt.other')).toBe(false);
    const whole = compiled('Creature — Rhino', 'Spend only mana produced by artifacts to cast ~.');
    expect(fullyAutomated(whole)).toBe(true);
    expect(JSON.stringify(whole.abilities)).not.toContain('viaAlt');
    expect(fullyAutomated(compiled('Creature — Rhino', "You may pay {1}{U} rather than pay ~'s mana cost. Spend only blue mana to cast it this way."))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-37 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-37 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
