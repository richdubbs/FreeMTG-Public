/**
 * CR 605.1a, 605.3a, 118.3, 602.2b (cited from memory, unverified): a mana ability whose cost is {T} and removing counters from its own source (Gemstone Mine, the
 * depletion lands, Tendo Ice Bridge), or whose mana depends on a counter on it (Gemstone Caverns), counts as a mana source while the counters are there: the
 * castability check, the automatic payer and the computer's mana read it (rules/sources.ts#manaSources).
 */
import { describe, expect, it } from 'vitest';
import { castDenial, compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { manaSources } from '../../src/rules/sources';
import { castAuto, find, pool, scenario } from './scenario';

const card = (name: string, type: string, text: string, cost = '{0}'): CardDef => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [] } as OracleCard);
const DEFS = [
  card('Gemstone Mine', 'Land', 'This land enters with three mining counters on it.\n{T}, Remove a mining counter from this land: Add one mana of any color. If there are no mining counters on this land, sacrifice it.'),
  card('Hickory Woodlot', 'Land', 'This land enters tapped with two depletion counters on it.\n{T}, Remove a depletion counter from this land: Add {G}{G}. If there are no depletion counters on this land, sacrifice it.'),
  card('Saprazzan Skerry', 'Land', 'This land enters tapped with two depletion counters on it.\n{T}, Remove a depletion counter from this land: Add {U}{U}. If there are no depletion counters on this land, sacrifice it.'),
  card('Tendo Ice Bridge', 'Land', 'This land enters with a charge counter on it.\n{T}: Add {C}.\n{T}, Remove a charge counter from this land: Add one mana of any color.'),
  card('Vivid Creek', 'Land', 'This land enters tapped with two charge counters on it.\n{T}: Add {U}.\n{T}, Remove a charge counter from this land: Add one mana of any color.'),
  card('Gemstone Caverns', 'Legendary Land', "If this card is in your opening hand and you're not the starting player, you may begin the game with Gemstone Caverns on the battlefield with a luck counter on it. If you do, exile a card from your hand.\n{T}: Add {C}. If this land has a luck counter on it, instead add one mana of any color."),
  card('Pentad Prism', 'Artifact', 'Sunburst (This enters with a charge counter on it for each color of mana spent to cast it.)\nRemove a charge counter from this artifact: Add one mana of any color.', '{2}'),
  card('Blue Test', 'Sorcery', 'Draw a card.', '{1}{U}{U}'),
  card('Green Test', 'Sorcery', 'Draw a card.', '{G}{G}{G}'),
  card('Skerry Test', 'Sorcery', 'Draw a card.', '{U}{U}{U}'),
];

const counters = (s: GameState, name: string): Record<string, number> => s.objects[find(s, name, 'battlefield')]!.counters;
const onField = (s: GameState, name: string): boolean => s.zones.battlefield.some((id) => s.objects[id]!.defId === name);
const stackNames = (s: GameState): string[] => s.zones.stack.map((id) => s.objects[id]?.defId ?? '');
const game = (land: string | { name: string; counters?: Record<string, number> }, spell: string, others: string[] = ['Plains', 'Island']): GameState =>
  scenario(['Plains', 'Island', 'Forest'], { p1: { battlefield: [...others, land], hand: [spell] }, defs: DEFS });
const denial = (s: GameState, spell: string): string | null => castDenial(s, 'p1', find(s, spell, 'hand'))?.message ?? null;

describe('Gemstone Mine: {T}, Remove a mining counter: Add one mana of any color', () => {
  it('counts as a source while it has a counter, and the automatic payer uses it', () => {
    const s = game({ name: 'Gemstone Mine', counters: { mining: 2 } }, 'Blue Test');
    expect(manaSources(s, 'p1').find((x) => x.name === 'Gemstone Mine')?.modes[0]?.units).toEqual([['W', 'U', 'B', 'R', 'G']]);
    expect(denial(s, 'Blue Test')).toBeNull();
    const t = castAuto(s, 'Blue Test');
    expect(stackNames(t)).toEqual(['Blue Test']);
    expect(counters(t, 'Gemstone Mine')['mining']).toBe(1);
    expect(pool(t, 'p1')).toBe('');
  });
  it('the last counter: the spell is cast and the land is sacrificed after its mana', () => {
    const s = game({ name: 'Gemstone Mine', counters: { mining: 1 } }, 'Blue Test');
    expect(denial(s, 'Blue Test')).toBeNull();
    const t = castAuto(s, 'Blue Test');
    expect(stackNames(t)).toEqual(['Blue Test']);
    expect(onField(t, 'Gemstone Mine')).toBe(false);
  });
  it('with no counter it is not a source (the cost can\'t be paid, CR 118.3)', () => {
    const s = game({ name: 'Gemstone Mine', counters: {} }, 'Blue Test');
    expect(manaSources(s, 'p1').some((x) => x.name === 'Gemstone Mine')).toBe(false);
    expect(denial(s, 'Blue Test')).toMatch(/can't pay \{1\}\{U\}\{U\}/);
  });
  it('a plain land is used before the mine when either pays', () => {
    const s = game({ name: 'Gemstone Mine', counters: { mining: 3 } }, 'Blue Test', ['Island', 'Island', 'Plains']);
    const t = castAuto(s, 'Blue Test');
    expect(stackNames(t)).toEqual(['Blue Test']);
    expect(counters(t, 'Gemstone Mine')['mining']).toBe(3);
  });
});

describe('depletion lands: {T}, Remove a depletion counter: Add two mana', () => {
  it('Hickory Woodlot pays {G}{G} of a {G}{G}{G} spell', () => {
    const s = game({ name: 'Hickory Woodlot', counters: { depletion: 2 } }, 'Green Test', ['Forest']);
    expect(denial(s, 'Green Test')).toBeNull();
    const t = castAuto(s, 'Green Test');
    expect(stackNames(t)).toEqual(['Green Test']);
    expect(counters(t, 'Hickory Woodlot')['depletion']).toBe(1);
  });
  it('Saprazzan Skerry with its last counter pays and is sacrificed', () => {
    const s = game({ name: 'Saprazzan Skerry', counters: { depletion: 1 } }, 'Skerry Test', ['Island']);
    expect(denial(s, 'Skerry Test')).toBeNull();
    const t = castAuto(s, 'Skerry Test');
    expect(stackNames(t)).toEqual(['Skerry Test']);
    expect(onField(t, 'Saprazzan Skerry')).toBe(false);
  });
  it('with no counter it is not a source', () => {
    const s = game({ name: 'Hickory Woodlot', counters: {} }, 'Green Test', ['Forest', 'Forest']);
    expect(denial(s, 'Green Test')).toMatch(/can't pay/);
  });
});

describe('Tendo Ice Bridge: {T}: Add {C}, or {T}, Remove a charge counter: any color', () => {
  it('with its counter it pays a colored symbol and uses the counter', () => {
    const s = game({ name: 'Tendo Ice Bridge', counters: { charge: 1 } }, 'Blue Test');
    expect(denial(s, 'Blue Test')).toBeNull();
    const t = castAuto(s, 'Blue Test');
    expect(stackNames(t)).toEqual(['Blue Test']);
    expect(counters(t, 'Tendo Ice Bridge')['charge'] ?? 0).toBe(0);
    expect(onField(t, 'Tendo Ice Bridge')).toBe(true);
  });
  it('without it only its {C}', () => {
    const s = game({ name: 'Tendo Ice Bridge', counters: {} }, 'Blue Test');
    expect(manaSources(s, 'p1').find((x) => x.name === 'Tendo Ice Bridge')?.modes.map((m) => m.units)).toEqual([[['C']]]);
    expect(denial(s, 'Blue Test')).toMatch(/can't pay/);
  });
});

describe('Vivid Creek: {T}: Add {U}, or {T}, Remove a charge counter: any color', () => {
  it('pays the green of a {G}{G}{G} spell with a counter', () => {
    const s = game({ name: 'Vivid Creek', counters: { charge: 2 } }, 'Green Test', ['Forest', 'Forest']);
    expect(denial(s, 'Green Test')).toBeNull();
    const t = castAuto(s, 'Green Test');
    expect(stackNames(t)).toEqual(['Green Test']);
    expect(counters(t, 'Vivid Creek')['charge']).toBe(1);
  });
  it('a blue symbol is paid with its {U}, keeping the counter', () => {
    const s = game({ name: 'Vivid Creek', counters: { charge: 2 } }, 'Blue Test', ['Island', 'Plains']);
    const t = castAuto(s, 'Blue Test');
    expect(stackNames(t)).toEqual(['Blue Test']);
    expect(counters(t, 'Vivid Creek')['charge']).toBe(2);
  });
});

describe('Gemstone Caverns: {T}: Add {C}; with a luck counter, any color instead', () => {
  it('with a luck counter it pays a colored symbol (the counter stays)', () => {
    const s = game({ name: 'Gemstone Caverns', counters: { luck: 1 } }, 'Blue Test');
    expect(denial(s, 'Blue Test')).toBeNull();
    const t = castAuto(s, 'Blue Test');
    expect(stackNames(t)).toEqual(['Blue Test']);
    expect(counters(t, 'Gemstone Caverns')['luck']).toBe(1);
  });
  it('without one it adds {C}: it pays the generic part only', () => {
    const s = game({ name: 'Gemstone Caverns', counters: {} }, 'Blue Test');
    expect(manaSources(s, 'p1').find((x) => x.name === 'Gemstone Caverns')?.modes[0]?.units).toEqual([['C']]);
    expect(denial(s, 'Blue Test')).toMatch(/can't pay/);
    const u = game({ name: 'Gemstone Caverns', counters: {} }, 'Blue Test', ['Island', 'Island']);
    expect(stackNames(castAuto(u, 'Blue Test'))).toEqual(['Blue Test']);
  });
});

describe('Pentad Prism: Remove a charge counter: Add one mana of any color (no {T})', () => {
  it('pays a colored symbol with a counter', () => {
    const s = game({ name: 'Pentad Prism', counters: { charge: 2 } }, 'Blue Test');
    expect(denial(s, 'Blue Test')).toBeNull();
    const t = castAuto(s, 'Blue Test');
    expect(stackNames(t)).toEqual(['Blue Test']);
    expect(counters(t, 'Pentad Prism')['charge']).toBe(1);
  });
  it('with no counter it is no source', () => {
    const s = game({ name: 'Pentad Prism', counters: {} }, 'Blue Test');
    expect(denial(s, 'Blue Test')).toMatch(/can't pay/);
  });
});
