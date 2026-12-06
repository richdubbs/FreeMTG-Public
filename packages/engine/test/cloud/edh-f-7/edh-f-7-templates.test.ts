/**
 * Commander group F, round edh-f-7 (EDHREC top 30,000, list lanes-2026-11-10/edh-f-2, second round): the template data of parser/templates/zz-cloud/edh-f-7.json (see the
 * file) and the round's parser, engine and renderer changes. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6);
 * every counter-example does not parse or parses to different JSON. Examples are synthetic wordings (design 6.10). CR cites: 509.1g-h, 615.1, 400.11b, 406.3, 205.3, 614.1a,
 * 603.4, 603.7, 702.84a, 608.2c, 701.20a, 201.2 (cited from memory: the round record lists them as unverified).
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
import edhF7 from '../../../src/parser/templates/zz-cloud/edh-f-7.json';
import review from '../../m5/golden/cards/edh-f-7-review.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';

const MECH = edhF7 as Template[];
/** design 6.9 deviation ("Narrow wordings"): the wording is printed by one card. */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhf7.prevent.combat.byObjAndWhatItBlocks': ['Sewers of Estark'],
  'eff.edhf7.mayFetchEldraziOutsideOrExile.toHand': ['Coax from the Blind Eternities'],
  'rep.edhf7.nextDraw.insteadCardFromOutside': ["Ring of Ma'rûf"],
  'eff.edhf7.return.firstCard.bf.owner.nextEnd': ['Lifeline'],
  'eff.edhf7.return.hand.ifUnearthExileThenReturn': ['Meticulous Excavation'],
  'eff.edhf7.player.revealsHand.exilesSameNameAs': ['Hour of Glory'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const TYPE_OF: Readonly<Record<string, string>> = {
  'eff.edhf7.prevent.combat.byObjAndWhatItBlocks': 'Instant', 'eff.edhf7.mayFetchEldraziOutsideOrExile.toHand': 'Artifact', 'rep.edhf7.nextDraw.insteadCardFromOutside': 'Artifact',
  'eff.edhf7.return.firstCard.bf.owner.nextEnd': 'Artifact', 'eff.edhf7.return.hand.ifUnearthExileThenReturn': 'Enchantment', 'eff.edhf7.player.revealsHand.exilesSameNameAs': 'Instant',
};
const parsedWith = (text: string, type = 'Creature — Angel') => parseCard(card('Example Plan', type, text), OPTS).faces[0]!;
const requiredCapabilities = (step: unknown): string[] => capabilitiesOfDef({ kind: 'spell', effect: { targets: [], steps: [step] } });
const auto = (text: string, type: string): boolean => { const f = parsedWith(text, type); return automated(f.abilities) && f.gate.every((g) => g.ok); };

describe('edh-f-7 template file (design 6.3, 6.9)', () => {
  it('is loaded by the default compiler and its ids are unique in the whole set', () => {
    expect(TEMPLATE_FILES.map((f) => f.file)).toContain('zz-cloud/edh-f-7.json');
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('every template cites rules, has two examples and two counter-examples; ids are *.edhf7.*; stable ones have their golden evidence', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH) {
      expect(t.id).toMatch(/^(eff|sta|rep|trg|rst|ch|rid|cm)\.edhf7\./);
      expect(t.cr.length).toBeGreaterThan(0);
      expect(t.examples.length).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length).toBeGreaterThanOrEqual(2);
      expect(Object.keys(NARROW), t.id).toContain(t.id);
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

describe('edh-f-7 guard G9: examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id}: every example parses with it, is automated and passes the render gate; counter-examples never give the same JSON`, () => {
      const type = TYPE_OF[t.id] ?? 'Creature — Angel';
      const first = parsedWith(t.examples[0]!.text, type);
      for (const e of t.examples) {
        const f = parsedWith(e.text, type);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities), e.text).toBe(true);
        expect(f.gate.every((g) => g.ok), e.text).toBe(true);
      }
      for (const c of t.counterExamples) {
        const f = parsedWith(c, type);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});

describe('edh-f-7 guard G2: a nonsense word in place of any word of an example never gives the same automated JSON', () => {
  for (const t of MECH) {
    it(`${t.id}`, () => {
      const type = TYPE_OF[t.id] ?? 'Creature — Angel';
      const text = t.examples[0]!.text;
      const base = jsonKey(parsedWith(text, type).abilities);
      const words = text.split(' ');
      for (let i = 0; i < words.length; i++) {
        const w = words[i]!;
        if (!/^[A-Za-z']+[.,]?$/.test(w)) continue;
        const mutated = [...words.slice(0, i), w.replace(/^[A-Za-z']+/, 'zorblax'), ...words.slice(i + 1)].join(' ');
        const f = parsedWith(mutated, type);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === base, mutated).toBe(false);
      }
    }, 120_000);
  }
});

describe('edh-f-7 readings: the wordings the round opens, and what stays manual', () => {
  const level = (text: string, type: string): string => compileCard(card('Example Plan', type, text)).automation.level;
  it('the creatures an object blocks (CR 509.1g-h): their combat damage prevented with the object\'s; near misses stay manual', () => {
    expect(level("Prevent all combat damage that would be dealt this turn by target blocking creature and each creature it's blocking.", 'Instant')).toBe('full');
    expect(level("Prevent all combat damage that would be dealt this turn to target blocking creature and each creature it's blocking.", 'Instant')).not.toBe('full');
    expect(level("Prevent all combat damage that would be dealt by target blocking creature and each creature it's blocking.", 'Instant')).not.toBe('full');
  });
  it('a card outside the game matched on a subtype (CR 205.3, 400.11b): a well-formed top-level `subtypes` list only', () => {
    const caps = (filter: unknown): string[] => requiredCapabilities({ op: 'fromOutside', who: { ref: 'you' }, reveal: true, filter });
    expect(caps({ subtypes: ['Eldrazi'] })).not.toContain('feature:fromOutside.filter');
    expect(caps({ subtypes: ['Eldrazi'], types: ['Creature'] })).not.toContain('feature:fromOutside.filter');
    expect(caps({ subtypes: [] })).toContain('feature:fromOutside.filter');
    expect(caps({ subtypes: 'Eldrazi' })).toContain('feature:fromOutside.filter');
    expect(caps({ anyOf: [{ subtypes: ['Eldrazi'] }] })).toContain('feature:fromOutside.filter');
    expect(caps({ subtypes: ['Eldrazi'], power: { op: '>=', value: 3 } })).toContain('feature:fromOutside.filter');
    const text = 'You may reveal an Eldrazi card you own from outside the game or choose a face-up Eldrazi card you own in exile. Put that card into your hand.';
    expect(level(text, 'Sorcery')).toBe('full');
    expect(level(text.replace(/Eldrazi/g, 'Goblin'), 'Sorcery')).not.toBe('full');
    expect(level(text.replace('in exile', 'in your graveyard'), 'Sorcery')).not.toBe('full');
  });
  it('the next draw replaced by a card from outside the game (CR 614.1a): only your own next draw, with a duration', () => {
    expect(level('{5}, {T}: The next time you would draw a card this turn, instead put a card you own from outside the game into your hand.', 'Artifact')).toBe('full');
    expect(level('{5}, {T}: The next time an opponent would draw a card this turn, instead put a card you own from outside the game into your hand.', 'Artifact')).not.toBe('full');
    expect(level('{5}, {T}: The next time you would draw a card this turn, instead put a card you own from outside the game onto the battlefield.', 'Artifact')).not.toBe('full');
  });
  it('"another creature is on the battlefield" (CR 603.4) is read only where the trigger has an event object; "the first card" only for a dies trigger', () => {
    const base = "return the first card to the battlefield under its owner's control at the beginning of the next end step.";
    expect(level(`Whenever a creature dies, if another creature is on the battlefield, ${base}`, 'Artifact')).toBe('full');
    expect(level('Whenever a creature dies, if another creature is on the battlefield, draw a card.', 'Artifact')).toBe('full');
    expect(level('At the beginning of your upkeep, if another creature is on the battlefield, draw a card.', 'Artifact')).not.toBe('full');
    // review: an event about something that is not a creature ("another" would then mean other than the source)
    expect(level('Whenever a land you control enters, if another creature is on the battlefield, you gain 1 life.', 'Creature — Horror')).not.toBe('full');
    expect(level('Draw a card. If another creature is on the battlefield, draw a card.', 'Sorcery')).not.toBe('full');
    expect(level(`Whenever a creature enters, ${base}`, 'Artifact')).not.toBe('full');
    expect(level(`At the beginning of your upkeep, ${base}`, 'Artifact')).not.toBe('full');
  });
  it('unearth: exile, then return that card (CR 702.84a): the pair of sentences only', () => {
    const a = "{2}{W}: Return target permanent you control to its owner's hand.";
    expect(level(`${a} If it has unearth, instead exile it, then return that card to its owner's hand.`, 'Enchantment')).toBe('full');
    expect(parsedWith(a, 'Enchantment').templatesUsed).not.toContain('eff.edhf7.return.hand.ifUnearthExileThenReturn');
    expect(level(`${a} If it has flying, instead exile it, then return that card to its owner's hand.`, 'Enchantment')).not.toBe('full');
    expect(level(`${a} If it has unearth, instead exile it, then return that card to the battlefield.`, 'Enchantment')).not.toBe('full');
  });
  it('a hand revealed and its cards of the same name exiled (CR 201.2): near misses stay manual', () => {
    expect(level('Destroy target creature. Its controller reveals their hand and exiles all cards from it with the same name as that creature.', 'Instant')).toBe('full');
    expect(level('Destroy target creature. Its controller reveals their hand and discards all cards from it with the same name as that creature.', 'Instant')).not.toBe('full');
    expect(level('Destroy target creature. Its controller reveals their hand and exiles all cards from it with the same mana value as that creature.', 'Instant')).not.toBe('full');
  });
});
