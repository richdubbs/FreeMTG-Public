/**
 * Commander group F, round edh-h-7: the template data of parser/templates/zz-cloud/edh-h-7.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-7-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH7 from '../../../src/parser/templates/zz-cloud/edh-h-7.json';
import review from '../../m5/golden/cards/edh-h-7-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH7 as Template[];
const MECH_COUNT = 6;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'sta.edhh7.cantBeTargetOfSpells.unless': ['Lurker'],
  'eff.edhh7.damage.eachCreature.nForEachAttachedToThatCreature': ["Baki's Curse"],
  'eff.edhh7.ifLifeDifference.exchangeLifeTotals': ['Psychic Transfer'],
  'eff.edhh7.forEach.returnToOwnersHand.unlessOwnerPays': ['Cut the Tethers'],
  'rst.edhh7.cast.self.cantIf': ['Rock Jockey'],
  'sta.edhh7.player.cantPlayLands.ifSelfCastThisTurn': ['Rock Jockey'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-7 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-7.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-7.json');
    expect(files.indexOf('zz-cloud/edh-h-7.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-7.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh7.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh7\./);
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

describe('edh-h-7 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-7 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-7 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-7: the parser, lowering and renderer changes', () => {
  it('lower/anaphora.ts#ownSourceMention (CR 608.2h, 107.3a; Magmatic Core): in "~ deals X damage ..., where X is the number of age counters on it", "it" is the source of the damage; with another object as the source it is not', () => {
    const ok = compiled('Enchantment', 'At the beginning of your end step, ~ deals X damage divided as you choose among any number of target creatures, where X is the number of age counters on it.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"amount":{"q":"counters","on":{"ref":"self"},"kind":"age"}');
    const each = compiled('Enchantment', 'At the beginning of your end step, ~ deals X damage to each opponent, where X is the number of age counters on it.');
    expect(JSON.stringify(each.abilities)).toContain('"amount":{"q":"counters","on":{"ref":"self"},"kind":"age"}');
    // not a damage step of the object itself: the pronoun stays without an antecedent (manual)
    expect(fullyAutomated(compiled('Enchantment', 'At the beginning of your end step, you gain X life, where X is the number of age counters on it.'))).toBe(false);
    expect(fullyAutomated(compiled('Enchantment', 'At the beginning of your end step, target creature deals X damage to you, where X is the number of age counters on it.')) && JSON.stringify(compiled('Enchantment', 'At the beginning of your end step, target creature deals X damage to you, where X is the number of age counters on it.').abilities).includes('"on":{"ref":"self"}')).toBe(false);
  });
  it('holes/cond.ts (CR 305.1; Rock Jockey): "you\'ve played a land this turn" is the land-play history of "you played a land this turn"; render/stat.ts#castSelfIf prints the perfect', () => {
    const f = compiled('Creature — Goblin', "You can't cast ~ if you've played a land this turn.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"mode":"cant","action":"cast","when":{"cond":"happened","event":{"ev":"action","verb":"playLand","actor":"you"},"scope":"turn"}');
    expect(JSON.stringify(f.abilities)).toContain('"zone":["stack"]');
    // the simple past is not the wording this renderer prints: the gate refuses it (manual, never wrong)
    expect(fullyAutomated(compiled('Creature — Goblin', "You can't cast ~ if you played a land this turn."))).toBe(false);
    // "unless" stays the older template's `onlyIf`
    expect(JSON.stringify(compiled('Creature — Goblin', "You can't cast ~ unless you control a Wizard.").abilities)).toContain('"mode":"onlyIf"');
  });
  it('render/stat-edhh7.ts (CR 305.1, 601.2a; Rock Jockey): the land ban holds while the permanent was cast and entered this turn; another condition or another ban is not this static', () => {
    const f = compiled('Creature — Goblin', "You can't play lands if ~ was cast this turn.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"condition":{"cond":"all","of":[{"cond":"wasCast"},{"cond":"matches","object":{"ref":"self"},"filter":{"enteredThisTurn":true}}]}');
    expect(fullyAutomated(compiled('Creature — Goblin', "You can't play lands if ~ was kicked this turn."))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Goblin', "You can't play lands if target creature was cast this turn."))).toBe(false);
  });
  it('render/fold-edhh7.ts (CR 120.3, 303.4; Baki\'s Curse): the count is of what is attached to the creature being dealt damage; "attached to it" stays the older reading; X or a player group is not this program', () => {
    const f = compiled('Sorcery', '~ deals 2 damage to each creature for each Aura attached to that creature.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"attachedToObject":{"ref":"bound","name":"eachCreature"}');
    expect(JSON.stringify(compiled('Sorcery', '~ deals 2 damage to each creature for each Aura attached to it.').abilities)).toContain('"attachedToObject":{"ref":"self"}');
    expect(fullyAutomated(compiled('Sorcery', '~ deals X damage to each creature for each Aura attached to that creature.'))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', '~ deals 2 damage to each creature for each Aura attached to that player.'))).toBe(false);
  });
  it('render/fold-edhh7.ts (CR 701.12c; Psychic Transfer): one target player, read in the condition and in the exchange; "or more", or an exchange with another player, is not this program', () => {
    const f = compiled('Sorcery', "If the difference between your life total and target player's life total is 5 or less, exchange life totals with that player.");
    expect(fullyAutomated(f)).toBe(true);
    const json = JSON.stringify(f.abilities);
    expect(json.split('"kind":"player"').length).toBe(2); // one target spec
    expect(json).toContain('"then":[{"op":"exchange","a":{"ref":"you"},"b":{"ref":"target","id":"t0"},"what":"life"}]');
    expect(fullyAutomated(compiled('Sorcery', "If the difference between your life total and target player's life total is 5 or more, exchange life totals with that player."))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', "If the difference between your life total and target player's life total is 5 or less, exchange life totals with each opponent."))).toBe(false);
  });
  it('Cut the Tethers (CR 118.12a): the owner of each object pays, not its controller and not you', () => {
    const f = compiled('Sorcery', "For each Spirit, return it to its owner's hand unless that player pays {3}.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"op":"pay","who":{"ref":"ownerOf","object":{"ref":"bound","name":"eachOne"}}');
    expect(fullyAutomated(compiled('Sorcery', "For each Spirit, return it to its owner's hand unless its controller pays {3}.")) && JSON.stringify(compiled('Sorcery', "For each Spirit, return it to its owner's hand unless its controller pays {3}.").abilities).includes('ownerOf')).toBe(false);
  });
  it('Lurker (CR 115.1): only spells are stopped, and only while the condition is false', () => {
    const f = compiled('Creature — Beast', "~ can't be the target of spells unless it attacked or blocked this turn.");
    expect(fullyAutomated(f)).toBe(true);
    const json = JSON.stringify(f.abilities);
    expect(json).toContain('"action":"beTargeted","other":{"stackKind":"spell"}');
    expect(json).toContain('"condition":{"cond":"not","of":{"cond":"any"');
    expect(JSON.stringify(compiled('Creature — Beast', "~ can't be the target of spells or abilities unless it attacked or blocked this turn.").abilities)).not.toContain('"other":{"stackKind":"spell"}');
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-7 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-7 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
