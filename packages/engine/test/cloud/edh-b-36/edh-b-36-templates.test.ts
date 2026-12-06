/**
 * Commander group B, part 2, round edh-b-36 (the hard remainder of the EDHREC top 30,000): the template data of parser/templates/zz-cloud/edh-b-36.json (see the file) and the round's parser, lowering,
 * engine and renderer changes, tested at the end of this file and in edh-b-36-scenarios.test.ts.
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
import edhB36 from '../../../src/parser/templates/zz-cloud/edh-b-36.json';
import review from '../../m5/golden/cards/edh-b-36-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';
import { compileCard, type OracleCard } from '../../../src/index';

const MECH = edhB36 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the
 * wording on only one or two cards, with their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  // the card of the EDHREC top 30,000 that prints the wording and is full
  'eff.edhb36.linked.returnTwo.restBottom': ["Vault 13: Dweller's Journey"],
  'eff.edhb36.chooseCreatureName.goadAllWithNameChosenForSelf': ['Day of the Moon'],
  'eff.edhb36.choose.targetCreature.thenAnotherPerKick': ['Strength of the Tajuru'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or an activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted (creature|land|artifact|permanent|enchantment)/.test(text) ? card(
    'Example Boon', 'Enchantment — Aura', text) :
  t.kind === 'static' || text.includes(':') || /^(When|Whenever|At the beginning)/.test(text) || (text.startsWith('~') && !text.includes('as you cast ~')) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;

describe('edh-b-36 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-b-36.json, path order: after edh-b-3, before edh-b-4) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-b-36.json');
    expect(files.indexOf('zz-cloud/edh-b-36.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-b-3.json'));
    expect(files.indexOf('zz-cloud/edh-b-36.json')).toBeLessThan(files.indexOf('zz-cloud/edh-b-4.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhb36.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl)\.edhb36\./);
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

describe('edh-b-36 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-b-36 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-b-36 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe.skipIf(index === null)('edh-b-36 design 6.10 (local index): synthetic examples', () => {
  it('no edh-b-36 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
const compiled = (o: Record<string, unknown>) => compileCard({ colors: [], keywords: [], ...o } as unknown as OracleCard);

describe('edh-b-36 "return two cards exiled with ~ ... and put the rest on the bottom" (eff.edhb36.linked.returnTwo.restBottom, render/fold-edhb36.ts; CR 607.2a, 401.4)', () => {
  it('a choice of two linked cards still in exile, their return, and the rest to the bottom', () => {
    const f = parseCard(card('Test Card', 'Artifact', 'When ~ enters, exile target creature an opponent controls.\n{T}: Return two cards exiled with ~ to the battlefield under their owners\' control and put the rest on the bottom of their owners\' libraries.'), OPTS).faces[0]!;
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"min":2,"max":2,"as":"returned"');
    expect(s).toContain('"to":{"zone":"library","position":"bottom"}');
    expect(s).toContain('"link":"exiled"');
  });
  it('with nothing on the face that exiles, the reader is not automated (the negative case)', () => {
    expect(fullyAutomated(face('Artifact', '{T}: Return two cards exiled with ~ to the battlefield under their owners\' control and put the rest on the bottom of their owners\' libraries.'))).toBe(false);
  });
});

describe('edh-b-36 "choose a creature card name, then goad all creatures with a name chosen for ~" (chooseValue.keepEarlier; CR 607.2d)', () => {
  it('the name is added to the earlier ones', () => {
    const f = face('Enchantment', 'When ~ enters, choose a creature card name, then goad all creatures with a name chosen for ~.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"cardKind":"creature","keepEarlier":true');
  });
  it('"Choose a creature card name." alone keeps its reading (one name, no adding), and another verb is not read (the negative cases)', () => {
    expect(JSON.stringify(face('Enchantment', 'When ~ enters, choose a creature card name.').abilities)).not.toContain('keepEarlier');
    expect(fullyAutomated(face('Enchantment', 'When ~ enters, choose a creature card name, then destroy all creatures with a name chosen for ~.'))).toBe(false);
  });
});

describe('edh-b-36 a transforming card: "transform it" after an exile, and the back face reading the front face\'s exile (parser/lower/edhb36.ts, parser/parse.ts, model/lint-card.ts; CR 701.28a, 607.2a, 712.8)', () => {
  const FRONT = '{3}: Exile target creature. Then if there are three or more cards exiled with Test Parade, transform it.';
  const BACK = '{T}: Add one mana of any color.\n{2}, {T}: Put a creature card exiled with this permanent onto the battlefield under your control.';
  const dfc = (front: string, back: string, layout = 'transform') => compiled({ name: 'Test Parade // Test Tomb', layout, card_faces: [{ name: 'Test Parade', mana_cost: '{2}', type_line: 'Legendary Enchantment', oracle_text: front }, { name: 'Test Tomb', mana_cost: '', type_line: 'Legendary Land', oracle_text: back }] });
  it('"transform it" is the permanent, and the back face\'s reader is marked as reading the other face', () => {
    const c = dfc(FRONT, BACK);
    expect(c.automation.level).toBe('full');
    expect(JSON.stringify(c.faces[0]!.abilities)).toContain('{"op":"changeFace","what":{"ref":"self"},"to":"transform"}');
    expect(JSON.stringify(c.faces[1]!.abilities)).toContain('"ref":"linked","link":"exiled","otherFace":true');
  });
  it('a front face that exiles nothing, or a card that does not transform, leaves the back face\'s reader not automated (the negative cases)', () => {
    expect(dfc('{3}: Destroy target creature.', BACK).automation.level).not.toBe('full');
    expect(dfc(FRONT, BACK, 'modal_dfc').automation.level).not.toBe('full');
  });
  it('a single-faced card that reads "exiled with ~" with no exile of its own is still not automated', () => {
    expect(compiled({ name: 'Test Tomb', layout: 'normal', mana_cost: '{0}', type_line: 'Land', oracle_text: BACK }).automation.level).not.toBe('full');
  });
});

describe('edh-b-36 "choose target creature, then choose another target creature for each time ~ was kicked" (template, lower/mentions.ts#announcedGroup, render/program.ts; CR 601.2c, 702.33c)', () => {
  it('one target and as many others as the spell was kicked, named together as "each of them"', () => {
    const f = parseCard(card('Test Card', 'Sorcery', 'Multikicker {1}\nChoose target creature, then choose another target creature for each time this spell was kicked. Put two +1/+1 counters on each of them.'), OPTS).faces[0]!;
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"min":{"q":"kickCount"},"max":{"q":"kickCount"},"text":"another target creature","filter":{"types":["Creature"]},"distinctFrom":["t0"]');
  });
  it('the any-target form keeps its own template, and two different kinds are not read (the negative cases)', () => {
    const storm = parseCard(card('Test Card', 'Instant', 'Multikicker {1}\nChoose any target, then choose another target for each time this spell was kicked. ~ deals 2 damage to each of them.'), OPTS).faces[0]!;
    expect(storm.templatesUsed).toContain('eff.edhmk9.choose.anyTarget.thenAnotherPerKick');
    expect(fullyAutomated(parseCard(card('Test Card', 'Sorcery', 'Multikicker {1}\nChoose target creature, then choose another target artifact for each time this spell was kicked. Put two +1/+1 counters on each of them.'), OPTS).faces[0]!)).toBe(false);
  });
});

describe('edh-b-36 golden entries', () => {
  it('every card is pinned full', () => { for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full'); });
});
