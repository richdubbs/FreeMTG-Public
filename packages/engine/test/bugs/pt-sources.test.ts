/**
 * ptSourcesOf: the static abilities that raise a creature's power and toughness, by source (CR 613.4c, 611.3a), for the board's card zoom ("+2/+2 from
 * Glorious Anthem, Honor of the Pure"). A creature's own ability, an opponent's creature an anthem does not reach and a source that left are not listed.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { CardDef, OracleCard } from '../../src/index';
import { compileCard, creatureSourcesOf, getChars, ptSourcesOf } from '../../src/index';
import { find, findAll, scenario } from '../m3/scenario';

const MARSHAL: CardDef = compileCard({ name: 'Test Marshal', layout: 'normal', mana_cost: '{W}{W}{W}', type_line: 'Creature — Human Knight', oracle_text: 'Other creatures you control get +1/+1.', colors: ['W'], keywords: [], power: '3', toughness: '3' } as OracleCard);
const LIONS: CardDef = compileCard({ name: 'Savannah Lions', layout: 'normal', mana_cost: '{W}', type_line: 'Creature — Cat', oracle_text: '', colors: ['W'], keywords: [], power: '2', toughness: '1' } as OracleCard);
const SELF: CardDef = compileCard({ name: 'Test Self Pump', layout: 'normal', mana_cost: '{W}', type_line: 'Creature — Soldier', oracle_text: 'This creature gets +1/+1 as long as you control an enchantment.', colors: ['W'], keywords: [], power: '1', toughness: '1' } as OracleCard);

describe('ptSourcesOf: where a creature\'s +N/+N comes from', () => {
  it('two anthems and a lord on one creature, each named once', () => {
    const s = scenario(['Glorious Anthem', 'Honor of the Pure', 'Grizzly Bears'], {
      defs: [MARSHAL, LIONS],
      p1: { battlefield: ['Glorious Anthem', 'Honor of the Pure', 'Savannah Lions', 'Test Marshal'] },
      p2: { battlefield: ['Grizzly Bears'] },
    });
    const lions = find(s, 'Savannah Lions', 'battlefield');
    expect(ptSourcesOf(s, lions).map((x) => [x.power, x.toughness])).toEqual([[1, 1], [1, 1], [1, 1]]);
    const names = ptSourcesOf(s, lions).map((x) => getChars(s, x.source).name).sort();
    expect(names).toEqual(['Glorious Anthem', 'Honor of the Pure', 'Test Marshal']);
    expect(getChars(s, lions).power).toBe('5'); // 2 + 3
    // the lord is not its own source; the anthems reach it (it is white too)
    const marshal = find(s, 'Test Marshal', 'battlefield');
    expect(ptSourcesOf(s, marshal).map((x) => getChars(s, x.source).name).sort()).toEqual(['Glorious Anthem', 'Honor of the Pure']);
    // the opponent's green creature gets nothing
    expect(ptSourcesOf(s, find(s, 'Grizzly Bears', 'battlefield'))).toEqual([]);
  });

  it('a creature\'s own "gets +1/+1 as long as" is not listed; a non-creature has no entries', () => {
    const s = scenario(['Glorious Anthem'], { defs: [SELF], p1: { battlefield: ['Glorious Anthem', 'Test Self Pump'] } });
    const me = find(s, 'Test Self Pump', 'battlefield');
    expect(getChars(s, me).power).toBe('3');
    expect(ptSourcesOf(s, me).map((x) => getChars(s, x.source).name)).toEqual(['Glorious Anthem']);
    expect(ptSourcesOf(s, find(s, 'Glorious Anthem', 'battlefield'))).toEqual([]);
    expect(findAll(s, 'Glorious Anthem', 'battlefield')).toHaveLength(1);
  });
});

describe('creatureSourcesOf: which permanents make a noncreature card a creature', () => {
  it('March of the Machines: a Sol Ring is a 1/1 artifact creature because of it; a real creature and the March itself are not listed', () => {
    const s = scenario(['March of the Machines', 'Sol Ring', 'Grizzly Bears'], { p1: { battlefield: ['Sol Ring', 'Grizzly Bears'] }, p2: { battlefield: ['March of the Machines'] } });
    const ring = find(s, 'Sol Ring', 'battlefield');
    expect(getChars(s, ring).types).toContain('Creature');
    const found = creatureSourcesOf(s, ring);
    expect(found.map((x) => [getChars(s, x.source).name, x.controller, x.makesCreature, x.base])).toEqual([['March of the Machines', 'p2', true, { power: 1, toughness: 1 }]]);
    expect(creatureSourcesOf(s, find(s, 'Grizzly Bears', 'battlefield'))).toEqual([]);
    expect(creatureSourcesOf(s, find(s, 'March of the Machines', 'battlefield'))).toEqual([]);
  });
  it('without March of the Machines nothing is listed', () => {
    const s = scenario(['Sol Ring'], { p1: { battlefield: ['Sol Ring'] } });
    expect(creatureSourcesOf(s, find(s, 'Sol Ring', 'battlefield'))).toEqual([]);
  });
});

describe('ptSourcesOf: an animated enchantment that its own ability reaches (Opalescence)', () => {
  const INDEX = fileURLToPath(new URL('../../../../.cache/scryfall/cards.jsonl', import.meta.url));
  const nosb: CardDef[] = (() => {
    try { const line = readFileSync(INDEX, 'utf8').split('\n').find((l) => l.includes('"name":"Night of Souls\' Betrayal"')); return line ? [compileCard(JSON.parse(line) as OracleCard)] : []; } catch { return []; }
  })();
  const withIndex = nosb.length ? it : it.skip;
  withIndex('Glorious Anthem lists its own +1/+1 next to Night of Souls\' Betrayal\'s -1/-1; Night of Souls\' Betrayal lists its own -1/-1', () => {
    const s = scenario(['Opalescence', 'Glorious Anthem'], { defs: nosb, p1: { battlefield: ['Opalescence', 'Glorious Anthem'] }, p2: { battlefield: ["Night of Souls' Betrayal"] } });
    const anthem = find(s, 'Glorious Anthem', 'battlefield');
    const betrayal = find(s, "Night of Souls' Betrayal", 'battlefield');
    expect(getChars(s, anthem).power).toBe('3'); // 3 (mana value) +1 -1
    expect(ptSourcesOf(s, anthem).map((x) => [getChars(s, x.source).name, x.power, x.toughness])).toEqual([['Glorious Anthem', 1, 1], ["Night of Souls' Betrayal", -1, -1]]);
    expect(getChars(s, betrayal).power).toBe('3'); // 4 -1
    expect(ptSourcesOf(s, betrayal).map((x) => [getChars(s, x.source).name, x.power, x.toughness])).toEqual([["Night of Souls' Betrayal", -1, -1]]);
  });
});
