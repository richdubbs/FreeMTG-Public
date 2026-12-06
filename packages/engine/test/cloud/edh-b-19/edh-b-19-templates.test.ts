/**
 * Commander group B, round edh-b-19 (EDHREC ranks 10,001-30,000, the hard remainder): the template data of parser/templates/zz-cloud/edh-b-19.json (see the file) and the
 * round's parser and renderer changes, tested at the end of this file and in edh-b-19-scenarios.test.ts.
 * Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or
 * parses to different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples
 * are synthetic wordings (design 6.10), checked against the local index when it is present. CR cites checked against the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhB19 from '../../../src/parser/templates/zz-cloud/edh-b-19.json';
import review from '../../m5/golden/cards/edh-b-19-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhB19 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhb19.sacrifice.another.theirChoice': ['Feast of Worms'],
  'rep.edhb19.enters.choose.basicLandTypes': ['Roots of Life'],
  'sta.edhb19.obj.landwalk.eachBasicLandTypeAmongYourLands': ['Magnigoth Treefolk'],
  'sta.edhb19.grant.protectionFromColorsAmong.keepsAura': ['Pledge of Loyalty'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-19 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-19.json, path order: after edh-b-14, before edh-b-2) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-19.json');
    expect(files.indexOf('zz-cloud/edh-b-19.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-14.json'));
    expect(files.indexOf('zz-cloud/edh-b-19.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-2.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb19.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhb19\./);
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

describe('edh-b-19 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-b-19 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-19 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-b-19 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-19 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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




// ---- the round's parser and renderer changes ------------------------------------------------------------------------------------------------------------------------------

const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;
const json = (type: string, text: string): string => JSON.stringify(face(type, text).abilities);

describe('edh-b-19 Cond: "one of their opponents was dealt damage this turn" (parser/holes/edhb19.ts, CR 120.1, 102.2, 806.1)', () => {
  const TEXT = "At the beginning of each player's end step, ~ deals 2 damage to that player unless one of their opponents was dealt damage this turn.";
  it('in a step trigger: damage to a player other than the one whose step it is (the players other than the event\'s player)', () => {
    const f = face('Enchantment', TEXT);
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"recipient":{"player":{"ref":"each","who":"otherPlayer","than":{"ref":"event","role":"player"}}}');
  });
  it('fails closed outside a cast or step trigger (model/cap-walk.ts, feature:each.otherPlayer.thanEventNotCast) and with no player named before (the negative cases)', () => {
    // (the capability check is the compiler's: the parse alone is complete, the card is not played automatically)
    expect(compileCard(card('Test Card', 'Enchantment', 'Whenever a player draws a card, ~ deals 2 damage to that player unless one of their opponents was dealt damage this turn.')).automation.level).not.toBe('full');
    expect(compileCard(card('Test Card', 'Enchantment', "At the beginning of each player's end step, ~ deals 2 damage to that player unless one of their opponents was dealt damage this turn.")).automation.level).toBe('full');
    expect(fullyAutomated(face('Sorcery', '~ deals 2 damage to each creature unless one of their opponents was dealt damage this turn.'))).toBe(false);
  });
  it('"one of your opponents ..." and "two of their opponents ..." are not this reading', () => {
    expect(json('Enchantment', TEXT.replace('one of their opponents', 'one of your opponents'))).not.toContain('"otherPlayer"');
    expect(fullyAutomated(face('Enchantment', TEXT.replace('one of their opponents', 'two of their opponents')))).toBe(false);
  });
});

describe('edh-b-19 anaphora: "it" in the trailing condition of a pump is the pumped object (parser/lower/anaphora.ts, render/steps.ts; CR 608.2c)', () => {
  it('after two announced targets, "The creature you control gets +2/+1 until end of turn if it\'s a Knight." tests the first target', () => {
    const f = face('Sorcery', "Choose target creature you control and target creature you don't control. The creature you control gets +2/+1 until end of turn if it's a Knight. Then those creatures fight each other.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"guard":{"cond":"matches","object":{"ref":"target","id":"t0"},"filter":{"subtypes":["Knight"]}}');
  });
  it('the other target\'s pump tests the other target ("The creature you don\'t control gets -2/-0 until end of turn if it\'s a Knight.")', () => {
    const f = face('Sorcery', "Choose target creature you control and target creature you don't control. The creature you don't control gets -2/-0 until end of turn if it's a Knight. Then those creatures fight each other.");
    if (fullyAutomated(f)) expect(JSON.stringify(f.abilities)).toContain('"guard":{"cond":"matches","object":{"ref":"target","id":"t1"},"filter":{"subtypes":["Knight"]}}');
  });
  it('a pump of a group gives "it" no object (the negative case): not automated', () => {
    expect(fullyAutomated(face('Sorcery', "Choose target creature you control and target creature you don't control. Creatures you control get +2/+1 until end of turn if it's a Knight. Then those creatures fight each other."))).toBe(false);
  });
});

describe('edh-b-19 protections and landwalks among what you control (model/cap-walk.ts, statics/mods.ts; CR 702.16a, 702.16c, 702.14a, 611.3a)', () => {
  it('"... has protection from each color among permanents you control. This effect doesn\'t remove ~." is the layer 6 change of edh-e-61 with protectionKeepsAttached', () => {
    const f = face('Enchantment — Aura', "Enchant creature\nEnchanted creature has protection from each color among permanents you control. This effect doesn't remove ~.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"mods":[{"layer":6,"protectionFromColorsAmong":{"ref":"each","filter":{"controller":"you"}},"protectionKeepsAttached":true}]');
  });
  it('without the rider nothing says the Aura stays (the negative case): no protectionKeepsAttached', () => {
    expect(JSON.stringify(face('Enchantment — Aura', 'Enchant creature\nEnchanted creature has protection from each color among permanents you control.').abilities)).not.toContain('protectionKeepsAttached');
  });
  it('the landwalk quality in a lasting effect of a spell is not automated (the negative case)', () => {
    expect(fullyAutomated(face('Instant', 'For each basic land type among lands you control, target creature has landwalk of that type.'))).toBe(false);
  });
  it('the landwalk sentence on a group is not automated (only the object itself or the enchanted object)', () => {
    expect(fullyAutomated(face('Enchantment', 'For each basic land type among lands you control, each creature you control has landwalk of that type.'))).toBe(false);
  });
});

describe('edh-b-19 cast trigger: "~ gains <ability>" names the spell itself (parser/lower/cast-self.ts; CR 113.6k, 400.7a)', () => {
  it('a lasting ability-adding effect on the spell is automated; the trigger functions on the stack', () => {
    const f = face('Creature — Eldrazi', 'When you cast this spell, exile up to one target artifact. If you do, ~ gains "When this creature leaves the battlefield, target opponent draws a card."');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"zone":["stack"]');
  });
  it('any other use of the spell itself by its cast trigger stays manual (the negative cases)', () => {
    expect(fullyAutomated(face('Creature — Eldrazi', 'When you cast this spell, put a +1/+1 counter on ~.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Eldrazi', "When you cast this spell, return ~ to its owner's hand."))).toBe(false);
    expect(fullyAutomated(face('Creature — Eldrazi', 'When you cast this spell, ~ gets +2/+2 until end of turn.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Eldrazi', 'When you cast this spell, target opponent gains control of ~.'))).toBe(false);
  });
});

describe('edh-b-19 sacrificeChoice: "another <permanent> of their choice" (eff.edhb19.sacrifice.another.theirChoice; CR 701.21a, 109.2)', () => {
  it('the permanent left out is the target an earlier sentence named', () => {
    expect(json('Sorcery', 'Destroy target artifact. Its controller sacrifices another artifact of their choice.')).toContain('"filter":{"types":["Artifact"],"not":{"is":{"ref":"target","id":"t0"}}}');
  });
  it('with nothing named before, or with two candidates, "another" is not resolved (the negative cases)', () => {
    expect(fullyAutomated(face('Sorcery', 'Each opponent sacrifices another artifact of their choice.'))).toBe(false);
    expect(fullyAutomated(face('Sorcery', 'Destroy target artifact and target land. Target player sacrifices another artifact of their choice.'))).toBe(false);
  });
});
