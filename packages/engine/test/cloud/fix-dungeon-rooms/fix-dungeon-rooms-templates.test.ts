/**
 * fix-dungeon-rooms: the template data of parser/templates/zz-cloud/fix-dungeon-rooms.json and the round's other changes: the mention of the cards a draw of several cards
 * revealed (parser/lower/mentions.ts), the folds of render/fold-fixdr.ts, the bare reading of a lasting play permission (render/steps-lasting.ts) and the sacrifice of one
 * permanent of each listed type by you (render/steps-zones.ts). Guards G9 and G2 as the earlier rounds run them; examples are synthetic (design 6.10). The behavior is in
 * fix-dungeon-rooms-scenarios.test.ts. CR cites from memory (rules/cr/ absent): unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { DUNGEONS } from '../../../src/core/dungeon-data';
import fixDr from '../../../src/parser/templates/zz-cloud/fix-dungeon-rooms.json';
import { automated, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const FDR = fixDr as Template[];
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const typeOf = (text: string): string => (/^Whenever|^When|^At the beginning|this creature|^\{/m.test(text) ? 'Creature — Beast' : 'Sorcery');
const face = (text: string, typeLine?: string) => {
  const type = typeLine ?? typeOf(text);
  return parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : undefined), OPTS).faces[0]!;
};
const understood = (f: ReturnType<typeof face>): boolean => automated(f.abilities) && f.gate.every((g) => g.ok) && f.diagnostics.every((d) => d.level !== 'manual' || d.code === 'experimental');
const level = (type: string, text: string): string =>
  compileCard({ name: 'Example Relic', layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(type.includes('Creature') ? { power: '2', toughness: '2' } : {}) } as OracleCard).automation.level;

const IDS = [
  'eff.fixdr.discard.sacrificeOneOfEach.creatureArtifactLand', 'eff.fixdr.permit.play.impulses.remainsExiled', 'eff.fixdr.dig.put.creature.battlefield.withCounters',
  'eff.fixdr.draw.n.revealThem', 'eff.fixdr.mayCast.oneOfDrawn.free',
];

describe('fix-dungeon-rooms template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/fix-dungeon-rooms.json, after zz-cloud/edh-zones-9.json, before zz-cloud/look3.json: path order) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/fix-dungeon-rooms.json');
    expect(files.indexOf('zz-cloud/fix-dungeon-rooms.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-zones-9.json'));
    expect(files.indexOf('zz-cloud/fix-dungeon-rooms.json')).toBeLessThan(files.indexOf('zz-cloud/look3.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status and a note with its evidence', () => {
    expect(FDR.map((t) => t.id)).toEqual(IDS);
    for (const t of FDR) {
      expect(t.id, t.id).toMatch(/^eff\.fixdr\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      // narrow wordings (a dungeon room is their one printed text), stable on the room plus these tests and the scenarios: a 6.9 deviation named in the record
      expect(t.status, t.id).toBe('stable');
      expect((t as { note?: string }).note ?? '', t.id).toMatch(/fix-dungeon-rooms \(/);
    }
  });
  it('guard G3: a critical word a pattern spells out is listed in `consumes`', () => {
    for (const t of FDR) {
      const words = t.pattern.toLowerCase().replace(/\{[^}]*:[^}]*\}/g, ' ').split(/[^a-z']+/).filter(Boolean);
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'chosen', 'except', "can't", 'would', 'then', 'when', 'also', 'whenever', 'and', 'without', 'up']) {
        if (words.includes(w)) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
      }
    }
  });
});

describe('fix-dungeon-rooms: the four rooms are automatic (CR 309.4c)', () => {
  it('Oubliette, Runestone Caverns, Mad Wizard\'s Lair and Throne of the Dead Three are full, and so is every room of the four dungeons', () => {
    const rooms = DUNGEONS.flatMap((d) => d.rooms.map((r) => ({ name: r.name, level: r.level })));
    for (const n of ['Oubliette', 'Runestone Caverns', "Mad Wizard's Lair", 'Throne of the Dead Three']) expect(rooms.find((r) => r.name === n)?.level, n).toBe('full');
    expect(rooms.filter((r) => r.level !== 'full')).toEqual([]);
  });
});

describe('fix-dungeon-rooms guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of FDR) {
    it(`${t.id} (${t.cr.join(', ')}): every example parses with it, is automated and passes the render gate; counter-examples do not give the same JSON`, () => {
      const first = face(t.examples[0]!.text);
      for (const e of t.examples) {
        const f = face(e.text);
        expect(f.templatesUsed, e.text).toContain(t.id);
        expect(understood(f), `${e.text}: ${JSON.stringify(f.abilities)} ${JSON.stringify(f.diagnostics)} ${JSON.stringify(f.gate)}`).toBe(true);
        expect(fullyAutomated(f), e.text).toBe(true);
      }
      for (const c of t.counterExamples) {
        const f = face(c, typeOf(t.examples[0]!.text));
        expect(understood(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});

function nearMisses(text: string): string[] {
  const body = text.replace(/\.$/, '');
  const out = [`${body} unless it is blue.`, `${body} twice.`];
  const swaps: [RegExp, string][] = [
    [/\bonto the battlefield\b/, 'into your hand'], [/\bone of them\b/, 'two of them'], [/\bexile the top\b/, 'mill the top'], [/\byour library\b/, "target player's library"],
    [/\ba land\b/, 'an enchantment'], [/\bdiscard a card\b/, 'discard two cards'], [/\bdraw (two|three) cards\b/, 'draw a card'], [/\byou may play them\b/, 'you may cast them'],
    [/\buntil your next turn\b/, 'until end of turn'], [/\breveal them\b/, 'reveal one of them'],
  ];
  for (const [re, by] of swaps) if (re.test(text.toLowerCase())) out.push(text.replace(new RegExp(re.source, 'i'), (m) => (m[0] === m[0]!.toUpperCase() ? by[0]!.toUpperCase() + by.slice(1) : by)));
  return out;
}

describe('fix-dungeon-rooms guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of FDR) {
    it(`${t.id}: an appended condition, or a swapped key word, never gives the example's JSON`, () => {
      for (const e of t.examples) {
        const orig = face(e.text);
        for (const m of nearMisses(e.text)) {
          if (m === e.text) continue;
          const f = face(m, typeOf(e.text));
          expect(understood(f) && jsonKey(f.abilities) === jsonKey(orig.abilities), m).toBe(false);
        }
      }
    });
  }
});

describe('fix-dungeon-rooms guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of FDR) {
    it(`${t.id}: replacing any one word of the example by an invented word makes the card not understood`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^\{/.test(w)) return; // a mana symbol is not a word
          if (/^counters?\b/.test(words[i + 1] ?? '')) return; // a counter's kind is any name (CR 122.1)
          const end = w.match(/[.,"]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(understood(face(mutated, typeOf(e.text))), mutated).toBe(false);
        });
      }
    });
  }
});

describe('fix-dungeon-rooms: the parser and renderer changes, each with its near misses', () => {
  it('"them" after a draw of several cards is the cards drawn and revealed only when the same sentence revealed them (parser/lower/mentions.ts)', () => {
    expect(level('Sorcery', 'Draw two cards and reveal them. You may cast one of them without paying its mana cost.')).toBe('full');
    expect(level('Sorcery', 'Draw two cards. You may cast one of them without paying its mana cost.')).not.toBe('full');
    expect(level('Sorcery', 'Target player draws two cards and reveals them. You may cast one of them without paying its mana cost.')).not.toBe('full');
  });
  it('"you may play them" with no duration is a permission for as long as they remain exiled, only for cards the instruction before exiled face up (render/steps-lasting.ts)', () => {
    expect(level('Sorcery', 'Exile the top two cards of your library. You may play them.')).toBe('full');
    expect(level('Sorcery', 'Exile the top two cards of your library. You may play them for as long as they remain exiled.')).toBe('full');
    const names = (j: string): string => j.replace(/"(as|name)":"[^"]*"/g, '"$1":"x"');
    expect(names(jsonKey(face('Exile the top two cards of your library. You may play them.').abilities))).toBe(names(jsonKey(face('Exile the top two cards of your library. You may play them for as long as they remain exiled.').abilities)));
    expect(level('Sorcery', 'Return two target cards from your graveyard to your hand. You may play them.')).not.toBe('full');
    expect(level('Sorcery', 'Exile the top two cards of your library face down. You may play them.')).not.toBe('full');
  });
  it('"sacrifice a creature, an artifact, and a land" by you is one permanent of each type, in that order; other lists stay as they were (render/steps-zones.ts)', () => {
    const j = JSON.stringify(face('Discard a card and sacrifice a creature, an artifact, and a land.').abilities);
    expect(j).toContain('"mode":"oneOfEach","keepTypes":["Creature","Artifact","Land"]');
    expect(level('Sorcery', 'Each player sacrifices an artifact, a creature, an enchantment, a land, and a planeswalker of their choice.')).toBe('full');
  });
});

const index = localIndex();

describe.skipIf(index === null)('fix-dungeon-rooms design 6.10 (local index): synthetic examples', () => {
  it('no example or counter-example line is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
    const lines = new Set<string>();
    for (const c of index ?? []) {
      for (const text of [c.oracle_text, ...(c.card_faces ?? []).map((x) => x.oracle_text)]) {
        if (typeof text !== 'string') continue;
        for (const l of text.split('\n')) {
          lines.add(l.trim());
          lines.add(l.replaceAll(c.name, '~').replace(/\bthis (creature|land|artifact|enchantment|Aura|Equipment|spell|card|Saga)\b/gi, '~').trim());
        }
      }
    }
    const verbatim = FDR.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  });
});
