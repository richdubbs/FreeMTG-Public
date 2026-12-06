/**
 * Commander round edh-j-370: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler,
 * each with its negative case. CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type Color, type GameState, type ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { advanceTo, find, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string; colors?: Color[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const automated = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const nameOf = (s: GameState, id: ObjectId): string => getChars(s, id).name;
const inZone = (s: GameState, zone: 'exile' | 'graveyard' | 'battlefield', name: string, owner?: 'p1' | 'p2'): ObjectId[] =>
  (Object.values(s.objects) as { id: ObjectId; zone: string; owner: string }[]).filter((o) => o.zone === zone && nameOf(s, o.id) === name && (owner === undefined || o.owner === owner)).map((o) => o.id);
const countersOf = (s: GameState, id: ObjectId, kind: string): number => Number((s.objects[id] as unknown as { counters?: Record<string, number> }).counters?.[kind] ?? 0);

describe('CR 113.6m, 122.1, 603.4: "At the beginning of your upkeep, if this card is exiled with a scream counter on it, remove a scream counter from it. If there are no more scream counters on it, ..." (All Hallow\'s Eve)', () => {
  const EVE = card('Test Eve', 'Sorcery', 'Exile Test Eve with two scream counters on it.\nAt the beginning of your upkeep, if this card is exiled with a scream counter on it, remove a scream counter from it. If there are no more scream counters on it, put it into your graveyard and each player returns all creature cards from their graveyard to the battlefield.', { cost: '{0}' });
  const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{1}{G}', colors: ['G'] });
  const defs = [EVE, BEAR];
  it('is automated', () => expect(automated(EVE)).toBe(true));
  it('with two counters: the first upkeep leaves one and nothing returns; the next removes the last, the card goes to its owner\'s graveyard and every player\'s creature cards return', () => {
    const s0 = scenario(['Island'], { p1: { exile: [{ name: 'Test Eve', counters: { scream: 2 } }], graveyard: ['Test Bear'] }, p2: { graveyard: ['Test Bear'] }, defs });
    let s = advanceTo(s0, 3, 'draw'); // turn 3: the first player's second turn (one upkeep passed)
    const eve = inZone(s, 'exile', 'Test Eve', 'p1')[0]!;
    expect(countersOf(s, eve, 'scream')).toBe(1);
    expect(inZone(s, 'battlefield', 'Test Bear')).toHaveLength(0);
    s = advanceTo(s, 5, 'draw'); // the next upkeep of the first player
    expect(inZone(s, 'exile', 'Test Eve')).toHaveLength(0);
    expect(inZone(s, 'graveyard', 'Test Eve', 'p1')).toHaveLength(1);
    expect(inZone(s, 'battlefield', 'Test Bear', 'p1')).toHaveLength(1);
    expect(inZone(s, 'battlefield', 'Test Bear', 'p2')).toHaveLength(1);
  });
  it('NEGATIVE: a card in exile with no scream counter does nothing at the upkeep (and gets none)', () => {
    const s0 = scenario(['Island'], { p1: { exile: ['Test Eve'], graveyard: ['Test Bear'] }, defs });
    const s = advanceTo(s0, 5, 'draw');
    expect(inZone(s, 'exile', 'Test Eve', 'p1')).toHaveLength(1);
    expect(inZone(s, 'battlefield', 'Test Bear')).toHaveLength(0);
  });
  it('NEGATIVE: a card in the graveyard with scream counters is not exiled: its upkeep ability does not work there', () => {
    const s0 = scenario(['Island'], { p1: { graveyard: [{ name: 'Test Eve', counters: { scream: 1 } }, 'Test Bear'] }, defs });
    const s = advanceTo(s0, 3, 'draw');
    expect(inZone(s, 'battlefield', 'Test Bear')).toHaveLength(0);
    expect(inZone(s, 'graveyard', 'Test Eve', 'p1')).toHaveLength(1);
  });
  it('NEGATIVE: the opponent\'s upkeep does not count (your upkeep only): the counter stays through turn 2', () => {
    const s0 = scenario(['Island'], { p1: { exile: [{ name: 'Test Eve', counters: { scream: 2 } }] }, defs });
    const s = advanceTo(s0, 2, 'draw');
    expect(countersOf(s, inZone(s, 'exile', 'Test Eve', 'p1')[0]!, 'scream')).toBe(2);
  });
});

describe('CR 614.1a, 614.6, 122.1, 113.6m: "If this creature would die, instead exile it with three egg counters on it." and its upkeep return (Darigaaz Reincarnated)', () => {
  const EGGER = card('Test Egger', 'Legendary Creature — Dragon', 'Flying\nIf this creature would die, instead exile it with three egg counters on it.\nAt the beginning of your upkeep, if this card is exiled with an egg counter on it, remove an egg counter from it. Then if this card has no egg counters on it, return it to the battlefield.', { pt: ['4', '4'], cost: '{3}{R}', colors: ['R'] });
  const defs = [EGGER];
  it('is automated', () => expect(automated(EGGER)).toBe(true));
  it('exiled with three egg counters instead of dying; returns to the battlefield at the third upkeep, not before', () => {
    const s0 = scenario(['Island'], { p1: { exile: [{ name: 'Test Egger', counters: { egg: 3 } }] }, defs });
    let s = advanceTo(s0, 3, 'draw');
    expect(countersOf(s, inZone(s, 'exile', 'Test Egger', 'p1')[0]!, 'egg')).toBe(2);
    expect(inZone(s, 'battlefield', 'Test Egger')).toHaveLength(0);
    s = advanceTo(s, 5, 'draw');
    expect(countersOf(s, inZone(s, 'exile', 'Test Egger', 'p1')[0]!, 'egg')).toBe(1);
    s = advanceTo(s, 7, 'draw');
    expect(inZone(s, 'exile', 'Test Egger')).toHaveLength(0);
    expect(inZone(s, 'battlefield', 'Test Egger', 'p1')).toHaveLength(1);
  });
  it('NEGATIVE: in exile with no egg counter it stays there', () => {
    const s0 = scenario(['Island'], { p1: { exile: ['Test Egger'] }, defs });
    const s = advanceTo(s0, 5, 'draw');
    expect(inZone(s, 'exile', 'Test Egger', 'p1')).toHaveLength(1);
    expect(inZone(s, 'battlefield', 'Test Egger')).toHaveLength(0);
  });
  it('dying from lethal damage: exiled with three egg counters instead of the graveyard', () => {
    const s0 = scenario(['Island'], { p1: { battlefield: ['Test Egger'] }, defs });
    const id = find(s0, 'Test Egger', 'battlefield', 'p1');
    const s = { ...s0 } as GameState;
    (s.objects[id] as unknown as { damage: number }).damage = 4;
    // state-based actions run when the next player receives priority: pass once via advancing
    const s2 = advanceTo(s, 1, 'end');
    expect(inZone(s2, 'graveyard', 'Test Egger')).toHaveLength(0);
    const ex = inZone(s2, 'exile', 'Test Egger', 'p1');
    expect(ex).toHaveLength(1);
    expect(countersOf(s2, ex[0]!, 'egg')).toBe(3);
  });
});
