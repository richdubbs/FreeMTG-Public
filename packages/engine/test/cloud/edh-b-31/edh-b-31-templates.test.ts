/**
 * Commander group B, part 2, round edh-b-31 (the hard remainder of the EDHREC top 30,000): the template data of parser/templates/zz-cloud/edh-b-31.json (see the file) and the round's parser, lowering,
 * engine and renderer changes, tested at the end of this file and in edh-b-31-scenarios.test.ts.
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
import edhB31 from '../../../src/parser/templates/zz-cloud/edh-b-31.json';
import review from '../../m5/golden/cards/edh-b-31-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';
import { compileCard, type OracleCard } from '../../../src/index';

const MECH = edhB31 as Template[];
const MECH_COUNT = 4;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the card of the EDHREC top 30,000 that prints the wording and is full
  'rid.edhb31.thatSpell.has.undaunted': ['Durnan of the Yawning Portal'],
  'eff.edhb31.mayChangeTheTargets': ['Goblin Flectomancer'],
  'eff.edhb31.effects.unlessAPlayerHasSelfDeal': ['Barbarian Bully'],
  'sta.edhb31.self.has.soulshiftX.where': ['Kodama of the Center Tree'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-31 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-31.json, path order: after edh-b-3, before edh-b-4) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-31.json');
    expect(files.indexOf('zz-cloud/edh-b-31.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-3.json'));
    expect(files.indexOf('zz-cloud/edh-b-31.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-4.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb31.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhb31\./);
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

describe('edh-b-31 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-b-31 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-31 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-b-31 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-31 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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

describe('edh-b-31 "That spell has undaunted." on a cast permission for a named card (PermissionDef.spellKeyword; CR 702.125a, 601.2f)', () => {
  it('the permission carries the keyword', () => {
    const f = face('Creature — Human', 'When ~ enters, exile the top card of your library. For as long as that card remains exiled, you may cast it. That spell has undaunted.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"action":"cast","of":{"is":{"ref":"bound"');
    expect(JSON.stringify(f.abilities)).toContain('"spellKeyword":{"kind":"keyword","keyword":"undaunted","text":"undaunted"}');
  });
  it('another keyword, a play permission, or no permission before it is not read (the negative cases)', () => {
    expect(fullyAutomated(face('Creature — Human', 'When ~ enters, exile the top card of your library. For as long as that card remains exiled, you may cast it. That spell has convoke.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Human', 'When ~ enters, exile the top card of your library. For as long as that card remains exiled, you may play it. That spell has undaunted.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Human', 'When ~ enters, draw a card. That spell has undaunted.'))).toBe(false);
  });
});

describe('edh-b-31 "you may change the targets of ..." (changeTarget.all; CR 115.7a)', () => {
  it('every target or none, of the spell named', () => {
    const f = face('Creature — Goblin', 'Sacrifice ~: You may change the targets of target instant or sorcery spell.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('{"op":"changeTarget","who":{"ref":"you"},"what":{"ref":"target","id":"t0"},"all":true}');
  });
  it('"change the target of" (one target) keeps its own reading, and a mandatory "change the targets" is not read (the negative cases)', () => {
    expect(JSON.stringify(face('Instant', 'Change the target of target spell with a single target.').abilities)).not.toContain('"all":true');
    expect(fullyAutomated(face('Creature — Goblin', 'Sacrifice ~: Change the targets of target instant or sorcery spell.'))).toBe(false);
    expect(fullyAutomated(face('Creature — Goblin', 'Sacrifice ~: Target opponent may change the targets of target instant or sorcery spell.'))).toBe(false);
  });
});

describe('edh-b-31 "landwalk of each of the land types of the sacrificed land" (parser/holes/misc.ts, model/cap-walk.ts, effects/handlers/lasting-fix.ts; CR 702.14a, 602.2b)', () => {
  it('read in an activated ability whose cost sacrifices one land', () => {
    const f = face('Artifact', '{T}, Sacrifice a basic land: Target creature gains landwalk of each of the land types of the sacrificed land until end of turn.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"keyword":"landwalk","quality":"costSacrificed:landTypes"');
  });
  it('with no land sacrificed as a cost, or as a static ability, the compiled card is not fully automated: the capability walker names a form nothing registers (the negative cases)', () => {
    const level = (text: string): string => compileCard({ name: 'Test Card', layout: 'normal', mana_cost: '{1}', type_line: 'Artifact', oracle_text: text, colors: [], keywords: [] } as unknown as OracleCard).automation.level;
    expect(level('{T}, Sacrifice a basic land: Target creature gains landwalk of each of the land types of the sacrificed land until end of turn.')).toBe('full');
    expect(level('{T}: Target creature gains landwalk of each of the land types of the sacrificed land until end of turn.')).not.toBe('full');
    expect(level('{T}, Sacrifice a creature: Target creature gains landwalk of each of the land types of the sacrificed land until end of turn.')).not.toBe('full');
    expect(level('Creatures you control have landwalk of each of the land types of the sacrificed land.')).not.toBe('full');
  });
});

describe('edh-b-31 "<effects> unless a player has ~ deal N damage to them" (eff.edhb31.effects.unlessAPlayerHasSelfDeal, render/fold-edhb31.ts; CR 608.2d, 101.4)', () => {
  it('any one player, the instructions only when none does', () => {
    const f = face('Creature — Human', '{T}: Draw a card unless a player has ~ deal 3 damage to them.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"op":"may","who":{"ref":"each","who":"player"},"anyOne":true,"do":[{"op":"damage","source":{"ref":"self"},"to":{"ref":"iterating"},"amount":3}]');
    expect(s).toContain('"cond":{"cond":"did","step":"anyHadDamage","not":true}');
  });
  it('the older "unless <its controller> has ~ deal N damage to them" readings are unchanged, and "an opponent" is not read (the negative cases)', () => {
    const older = face('Instant', '~ deals 5 damage to target creature unless that creature\'s controller has ~ deal 2 damage to them.');
    expect(older.templatesUsed).not.toContain('eff.edhb31.effects.unlessAPlayerHasSelfDeal');
    expect(fullyAutomated(face('Creature — Human', '{T}: Draw a card unless an opponent has ~ deal 3 damage to them.'))).toBe(false);
    // found by the golden corpus: "Any player may have ~ deal 5 damage to them. If no one does, ..." builds the same two instructions and keeps its own words
    expect(fullyAutomated(face('Sorcery', 'Any player may have ~ deal 5 damage to them. If no one does, target player draws three cards.'))).toBe(true);
  });
});

describe('edh-b-31 "~ has soulshift X, where X is ..." (sta.edhb31.self.has.soulshiftX.where, render/kw.ts; CR 702.46a)', () => {
  it('the keyword with a stated amount', () => {
    const f = face('Creature — Spirit', '~ has soulshift X, where X is the number of Spirits you control.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('{"kind":"keyword","keyword":"soulshift","amount":{"q":"count","of":{"ref":"each","filter":{"subtypes":["Spirit"],"controller":"you"}}}');
  });
  it('"soulshift X" with no stated X is not read (the negative case)', () => {
    expect(fullyAutomated(face('Creature — Spirit', '~ has soulshift X.'))).toBe(false);
  });
});

describe('edh-b-31 golden entries', () => {
  it('every card is pinned full', () => { for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full'); });
});
