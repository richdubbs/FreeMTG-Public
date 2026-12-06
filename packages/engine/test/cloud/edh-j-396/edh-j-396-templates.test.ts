/**
 * Commander replacement worker, round edh-j-396: the template data of parser/templates/zz-cloud/edh-j-396.json and the round's parser, engine and renderer changes. Guard G9 (design
 * 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to different JSON. Examples are
 * synthetic wordings (design 6.10). CR cites: 120.1, 400.7, 700.4, 603.4, 603.7c, 108.4, 701.21a (cited from memory: the round record lists them as unverified).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { capabilitiesOfDef } from '../../../src/model/cap-walk';
import { factsMatchFilter } from '../../../src/rules/history';
import edhJ396 from '../../../src/parser/templates/zz-cloud/edh-j-396.json';
import review from '../../m5/golden/cards/edh-j-396-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhJ396 as Template[];
/** design 6.9 deviation ("Narrow wordings"): the wording is printed by one card. */
const NARROW: Readonly<Record<string, readonly string[]>> = { 'eff.edhj396.putThatCard.sacrificeItWhenLoseControlOfSelf': ['Krovikan Vampire'] };
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const parsedWith = (text: string) => parseCard(card('Example Plan', 'Creature — Vampire', text), OPTS).faces[0]!;
const auto = (text: string): boolean => { const f = parsedWith(text); return automated(f.abilities) && f.gate.every((g) => g.ok) && compileCard(card('Example Plan', 'Creature — Vampire', text)).automation.level === 'full'; };
const HEAD = 'At the beginning of each end step, if a creature dealt damage by ~ this turn died, ';

describe('edh-j-396 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler and its ids are unique in the whole set', () => {
    expect(TEMPLATE_FILES.map((f) => f.file)).toContain('zz-cloud/edh-j-396.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules and has examples and two counter-examples; ids are *.edhj396.*; stable ones have their golden evidence', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH) {
      expect(t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhj396\./);
      expect(t.cr.length).toBeGreaterThan(0);
      expect(t.examples.length).toBeGreaterThanOrEqual(1);
      expect(t.counterExamples.length).toBeGreaterThanOrEqual(2);
      const cards = golden.filter((g) => g.verified.includes(t.id)).map((g) => g.card);
      for (const n of NARROW[t.id] ?? []) expect(cards, t.id).toContain(n);
    }
    for (const g of golden) expect(g.expect, g.card).toBe('full');
  });
  it('design 6.10: no example or counter-example is a real Oracle line (against the local index, when there is one)', () => {
    const index = join(process.env['OPENMTG_CACHE_DIR'] ?? join(process.cwd(), '.cache/scryfall'), 'cards.jsonl');
    if (!existsSync(index)) return;
    const norm = (x: string): string => x.toLowerCase().replace(/\s+/g, ' ').trim();
    const lines = new Set<string>();
    for (const row of readFileSync(index, 'utf8').split('\n')) {
      if (row === '') continue;
      const c = JSON.parse(row) as { name: string; oracle_text?: string; card_faces?: { name: string; oracle_text?: string }[] };
      for (const f of [c, ...(c.card_faces ?? [])]) for (const l of (f.oracle_text ?? '').split('\n')) lines.add(norm(l.split(f.name).join('~')));
    }
    for (const t of MECH) for (const x of [...t.examples.map((e) => e.text), ...t.counterExamples]) expect(lines.has(norm(x)), `${t.id}: ${x}`).toBe(false);
  });
});

describe('edh-j-396 guard G9: examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id}: every example parses with it, is automated and passes the render gate; counter-examples never give the same JSON`, () => {
      const first = parsedWith(t.examples[0]!.text);
      for (const e of t.examples) {
        const f = parsedWith(e.text);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities), e.text).toBe(true);
        expect(f.gate.every((g) => g.ok), e.text).toBe(true);
      }
      for (const c of t.counterExamples) {
        const f = parsedWith(c);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});

describe('edh-j-396 guard G2: a nonsense word in place of any word of an example never gives the same automated JSON', () => {
  for (const t of MECH) {
    it(`${t.id}`, () => {
      const text = t.examples[0]!.text;
      const base = jsonKey(parsedWith(text).abilities);
      const words = text.split(' ');
      for (let i = 0; i < words.length; i++) {
        const w = words[i]!;
        if (!/^[A-Za-z']+[.,]?$/.test(w)) continue;
        const mutated = [...words.slice(0, i), w.replace(/^[A-Za-z']+/, 'zorblax'), ...words.slice(i + 1)].join(' ');
        const f = parsedWith(mutated);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === base, mutated).toBe(false);
      }
    }, 120_000);
  }
});

describe('edh-j-396 readings: the wordings the round opens, and what stays manual', () => {
  it('"a creature dealt damage by ~ this turn died" (CR 120.1, 700.4) is a history question about the creature that died; near misses stay manual', () => {
    const tail = 'put that card onto the battlefield under your control. Sacrifice it when you lose control of ~.';
    expect(auto(HEAD + tail)).toBe(true);
    expect(auto('At the beginning of each end step, if a creature died this turn, ' + tail)).toBe(false); // "that card" needs the damaged creature
    expect(auto('At the beginning of each end step, if a creature dealt damage by ~ this turn died, put that card onto the battlefield under an opponent\'s control. Sacrifice it when you lose control of ~.')).toBe(false);
    expect(auto(HEAD + 'put that card onto the battlefield under your control. Sacrifice it when you lose control of target creature.')).toBe(false);
    expect(auto(HEAD + 'put that card onto the battlefield under your control. Exile it when you lose control of ~.')).toBe(false);
  });
  it('the history fact (CR 120.1, 400.7): the filter field is answered from the entry\'s damagedBy fact, the source and its earlier ids; an entry without the fact never matches', () => {
    const f = { dealtDamageBySourceThisTurn: true } as never;
    expect(factsMatchFilter({ damagedBy: '|a|b|' }, '', f, { you: 'p1', sourceId: 'b' })).toBe(true);
    expect(factsMatchFilter({ damagedBy: '|a|b|' }, '', f, { you: 'p1', sourceId: 'c' })).toBe(false);
    expect(factsMatchFilter({ damagedBy: '||' }, '', f, { you: 'p1', sourceId: 'a' })).toBe(false);
    expect(factsMatchFilter({}, '', f, { you: 'p1', sourceId: 'a' })).toBe(false);
    expect(factsMatchFilter({ damagedBy: '|a|' }, '', { dealtDamageBySourceThisTurn: true } as never, { you: 'p1' })).toBe(false);
  });
  it('capabilities: the graveyard filter field is a registered history filter', () => {
    const move = { op: 'move', what: { ref: 'each', filter: { zone: 'graveyard', types: ['Creature'], isCard: true, diedAfterDamageBySourceThisTurn: true } }, to: { zone: 'battlefield', controller: { ref: 'you' } } };
    const ifDied = { cond: 'happened', event: { ev: 'zoneChange', subject: { types: ['Creature'], dealtDamageBySourceThisTurn: true }, from: 'battlefield', to: 'graveyard' }, scope: 'turn' };
    const trig = (interveningIf?: unknown) => ({ kind: 'triggered', trigger: { on: [{ ev: 'step', step: 'end' }] }, ...(interveningIf !== undefined ? { interveningIf } : {}), effect: { targets: [], steps: [move] } }) as never;
    const caps = capabilitiesOfDef(trig(ifDied));
    expect(caps).toContain('filter:diedAfterDamageBySourceThisTurn');
    expect(caps).not.toContain('feature:filter.diedAfterDamageBySourceThisTurn.other');
    for (const c of caps) expect(ENGINE_CAPABILITIES.has(c), c).toBe(true);
    // negative: in a spell, in a trigger without that condition, or under another condition the field has no registered form
    expect(capabilitiesOfDef({ kind: 'spell', effect: { targets: [], steps: [move] } } as never)).toContain('feature:filter.diedAfterDamageBySourceThisTurn.other');
    expect(capabilitiesOfDef(trig())).toContain('feature:filter.diedAfterDamageBySourceThisTurn.other');
    expect(capabilitiesOfDef(trig({ ...ifDied, event: { ...ifDied.event, subject: { types: ['Creature'] } } }))).toContain('feature:filter.diedAfterDamageBySourceThisTurn.other');
  });
});
