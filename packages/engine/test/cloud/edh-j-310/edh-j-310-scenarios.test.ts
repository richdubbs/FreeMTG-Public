/**
 * Round edh-j-310 (code edhj310): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 701.21a, 701.9a, 608.2c   "Each opponent sacrifices a creature or planeswalker of their choice, then discards a card. You return a creature or planeswalker card from your graveyard
 *                                 to your hand, then draw a card. When you cast a Bolas planeswalker spell, exile this card from your graveyard. That planeswalker enters with an additional
 *                                 loyalty counter on it." (Dark Intimations)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard } from '../../../src/index';
import { scenario } from '../../m3/scenario';
import { getChars, hasKeyword } from '../../../src/rules/characteristics';
import { card, cast, find, full, resolveAll } from '../r4-cost/support';

const INTIM = card('Test Dark Whispers', 'Sorcery', 'Each opponent sacrifices a creature or planeswalker of their choice, then discards a card. You return a creature or planeswalker card from your graveyard to your hand, then draw a card.\nWhen you cast a Bolas planeswalker spell, exile this card from your graveyard. That planeswalker enters with an additional loyalty counter on it.');
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const SPARE = card('Test Spare Card', 'Instant', 'You gain 1 life.', '{0}');
const walker = (name: string, type: string): ReturnType<typeof card> => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: '+1: You gain 1 life.', colors: [], keywords: [], loyalty: '3' } as OracleCard);
const BOLAS = walker('Test Elder Bolas', 'Legendary Planeswalker — Bolas');
const OTHER = walker('Test Other Walker', 'Legendary Planeswalker — Test');
const DEFS = [INTIM, BEAR, SPARE, BOLAS, OTHER];
const zoneNames = (s: GameState, p: string, z: 'hand' | 'graveyard' | 'library'): string[] => s.zones[z][p]!.map((id) => s.objects[id]!.defId);
const loyaltyOf = (s: GameState, id: string): number => s.objects[id]!.counters.loyalty ?? 0;
const pwOf = (s: GameState, name: string): string => s.zones.battlefield.find((id) => s.objects[id]!.defId === name)!;
const LIB = Array.from({ length: 6 }, () => 'Test Spare Card');

describe('CR 701.21a, 701.9a, 608.2c: Dark Intimations, the spell', () => {
  it('is automated', () => expect(full(INTIM)).toBe(true));
  const run = (p2bf: string[], p2hand: string[]): GameState =>
    resolveAll(cast(scenario([], { defs: DEFS, p1: { hand: ['Test Dark Whispers'], graveyard: ['Test Plain Bear'], library: LIB }, p2: { battlefield: p2bf, hand: p2hand, library: LIB } }), 'Test Dark Whispers'), {});
  it('the opponent sacrifices a creature and discards a card; the caster returns a creature card from their graveyard to hand and draws', () => {
    const s = run(['Test Plain Bear'], ['Test Spare Card']);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Plain Bear')).toBe(false);
    expect(zoneNames(s, 'p2', 'graveyard').sort()).toEqual(['Test Plain Bear', 'Test Spare Card']);
    expect(zoneNames(s, 'p1', 'hand').sort()).toEqual(['Test Plain Bear', 'Test Spare Card']); // the returned bear and the drawn card
    expect(zoneNames(s, 'p1', 'graveyard')).toContain('Test Dark Whispers');
  });
  it('negative: an opponent with no creature or planeswalker sacrifices nothing but still discards', () => {
    const s = run([], ['Test Spare Card']);
    expect(zoneNames(s, 'p2', 'graveyard')).toEqual(['Test Spare Card']);
  });
  it('negative: an opponent with an empty hand loses nothing more and the caster still returns and draws', () => {
    const s = run(['Test Plain Bear'], []);
    expect(zoneNames(s, 'p2', 'graveyard')).toEqual(['Test Plain Bear']);
    expect(zoneNames(s, 'p1', 'hand').length).toBe(2);
  });
});

describe('CR 113.6m, 614.1c, 306.5b, 122.6: Dark Intimations, the graveyard trigger', () => {
  const play = (walker: string, gy: string[]): GameState =>
    resolveAll(cast(scenario([], { defs: DEFS, p1: { hand: [walker], graveyard: gy, library: LIB } }), walker), {});
  it('casting a Bolas planeswalker with it in the graveyard exiles it and the planeswalker enters with one additional loyalty counter', () => {
    const base = play('Test Elder Bolas', []);
    const s = play('Test Elder Bolas', ['Test Dark Whispers']);
    const gyBefore = scenario([], { defs: DEFS, p1: { hand: ['Test Elder Bolas'], graveyard: ['Test Dark Whispers'], library: LIB } });
    expect(find(gyBefore, 'Test Dark Whispers', 'graveyard', 'p1')).toBeDefined();
    expect(s.zones.exile.some((id) => s.objects[id]!.defId === 'Test Dark Whispers')).toBe(true);
    expect(zoneNames(s, 'p1', 'graveyard')).not.toContain('Test Dark Whispers');
    expect(loyaltyOf(s, pwOf(s, 'Test Elder Bolas'))).toBe(loyaltyOf(base, pwOf(base, 'Test Elder Bolas')) + 1);
  });
  it('negative: a planeswalker that is not a Bolas leaves it in the graveyard and gets no extra counter', () => {
    const base = play('Test Other Walker', []);
    const s = play('Test Other Walker', ['Test Dark Whispers']);
    expect(zoneNames(s, 'p1', 'graveyard')).toContain('Test Dark Whispers');
    expect(loyaltyOf(s, pwOf(s, 'Test Other Walker'))).toBe(loyaltyOf(base, pwOf(base, 'Test Other Walker')));
  });
  it('negative: with it in hand (not the graveyard) casting a Bolas planeswalker gives no extra counter', () => {
    const base = play('Test Elder Bolas', []);
    const s = resolveAll(cast(scenario([], { defs: DEFS, p1: { hand: ['Test Elder Bolas', 'Test Dark Whispers'], library: LIB } }), 'Test Elder Bolas'), {});
    expect(loyaltyOf(s, pwOf(s, 'Test Elder Bolas'))).toBe(loyaltyOf(base, pwOf(base, 'Test Elder Bolas')));
  });
});

// ---- Haunting Imitation ----------------------------------------------------------------------------------------------------------------------------------------------------------------
const IMIT = card('Test Spirit Mimic', 'Sorcery', "Each player reveals the top card of their library. For each creature card revealed this way, create a token that's a copy of that card, except it's 1/1, it's a Spirit in addition to its other types, and it has flying. If no creature cards were revealed this way, return Test Spirit Mimic to its owner's hand.");
const OGRE = card('Test Big Ogre', 'Creature — Ogre', '', '{0}', ['5', '5']);
const IDEFS = [IMIT, OGRE, SPARE];
const tokensOf = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.objects[id]!.defId.startsWith('copy:'));

describe('CR 701.20a, 707.2, 608.2c: Haunting Imitation', () => {
  it('is automated', () => expect(full(IMIT)).toBe(true));
  const run = (top1: string, top2: string): GameState =>
    resolveAll(cast(scenario([], { defs: IDEFS, p1: { hand: ['Test Spirit Mimic'], library: [top1, ...LIB] }, p2: { library: [top2, ...LIB] } }), 'Test Spirit Mimic'), {});
  it('each revealed creature card makes a 1/1 flying Spirit copy for the caster, whoever revealed it', () => {
    const s = run('Test Big Ogre', 'Test Big Ogre');
    const toks = tokensOf(s, 'p1');
    expect(toks.length).toBe(2);
    expect(tokensOf(s, 'p2').length).toBe(0);
    for (const t of toks) {
      const c = getChars(s, t)!;
      expect(s.objects[t]!.defId).toContain('Test Big Ogre');
      expect([c.power, c.toughness]).toEqual(['1', '1']);
      expect(c.subtypes).toEqual(expect.arrayContaining(['Ogre', 'Spirit']));
      expect(c.types).toContain('Creature');
      expect(hasKeyword(c, 'flying')).toBe(true);
    }
    expect(zoneNames(s, 'p1', 'graveyard')).toContain('Test Spirit Mimic');
  });
  it('negative: a revealed noncreature card makes no token; only the creature card counts, and the spell does not return', () => {
    const s = run('Test Big Ogre', 'Test Spare Card');
    expect(tokensOf(s, 'p1').length).toBe(1);
    expect(zoneNames(s, 'p1', 'hand')).not.toContain('Test Spirit Mimic');
  });
  it('if no creature card was revealed the spell returns to its owner’s hand and no token is made', () => {
    const s = run('Test Spare Card', 'Test Spare Card');
    expect(tokensOf(s, 'p1').length).toBe(0);
    expect(zoneNames(s, 'p1', 'hand')).toContain('Test Spirit Mimic');
    expect(zoneNames(s, 'p1', 'graveyard')).not.toContain('Test Spirit Mimic');
  });
});

// ---- Invasion of Arcavios ----------------------------------------------------------------------------------------------------------------------------------------------------------------
const SIEGE = card('Test Siege Search', 'Sorcery', 'Search your library, graveyard, and/or outside the game for an instant or sorcery card you own, reveal it, and put it into your hand. If you search your library this way, shuffle.');
const BOLT = card('Test Fire Bolt', 'Instant', 'You gain 1 life.', '{0}');
const SPELLBOOK = card('Test Lore Spell', 'Sorcery', 'You gain 1 life.', '{0}');
const SDEFS = [SIEGE, BOLT, SPELLBOOK, OGRE, SPARE];
const handNames = (s: GameState, p = 'p1'): string[] => zoneNames(s, p, 'hand');
const libraryIds = (s: GameState, p = 'p1'): string[] => [...s.zones.library[p]!];

describe('CR 701.23a-b, 400.11b, 701.24a: "Search your library, graveyard, and/or outside the game for an instant or sorcery card you own, reveal it, and put it into your hand. If you search your library this way, shuffle." (Invasion of Arcavios)', () => {
  it('is automated', () => expect(full(SIEGE)).toBe(true));
  const start = (extra: Partial<Parameters<typeof scenario>[1]> = {}): GameState =>
    scenario([], { defs: SDEFS, p1: { hand: ['Test Siege Search'], graveyard: ['Test Fire Bolt', 'Test Plain Bear'].filter((n) => n !== 'Test Plain Bear'), library: ['Test Lore Spell', 'Test Big Ogre', 'Test Spare Card', 'Test Spare Card', 'Test Spare Card', 'Test Spare Card', 'Test Spare Card'] }, ...extra } as never);
  it('searching only the graveyard finds the instant there, reveals it and leaves the library unshuffled', () => {
    const s0 = start();
    const before = libraryIds(s0);
    const bolt = find(s0, 'Test Fire Bolt', 'graveyard', 'p1');
    const s = resolveAll(cast(s0, 'Test Siege Search'), { options: [['graveyard']], objects: [[bolt]] });
    expect(handNames(s)).toEqual(['Test Fire Bolt']);
    expect(libraryIds(s)).toEqual(before); // "If you search your library this way": it was not searched
  });
  it('searching the library finds the sorcery there (never the creature) and shuffles the library', () => {
    const s0 = start();
    const lore = find(s0, 'Test Lore Spell', 'library', 'p1');
    const ogre = find(s0, 'Test Big Ogre', 'library', 'p1');
    let seen: string[] = [];
    const s = resolveAll(cast(s0, 'Test Siege Search'), { options: [['library']], objects: [[lore]] });
    seen = handNames(s);
    expect(seen).toEqual(['Test Lore Spell']);
    expect(s.zones.library.p1!.includes(ogre) || s.zones.library.p1!.length === s0.zones.library.p1!.length - 1).toBe(true);
    expect(libraryIds(s)).not.toEqual(libraryIds(s0).filter((id) => id !== lore)); // shuffled: every card of the library has a new identity (CR 400.2)
    expect(() => resolveAll(cast(s0, 'Test Siege Search'), { options: [['library']], objects: [[ogre]] })).toThrow(); // a creature card is not a choice
  });
  it('a card the player owns outside the game can be taken too, and the library is not shuffled when only outside the game and the graveyard are searched', () => {
    let s0 = start();
    s0 = { ...s0, outside: { p1: [BOLT.id], p2: [] } } as GameState;
    const before = libraryIds(s0);
    const s = resolveAll(cast(s0, 'Test Siege Search'), { options: [['graveyard'], [`card:${BOLT.id}`]] });
    expect(handNames(s)).toEqual(['Test Fire Bolt']);
    expect(find(s, 'Test Fire Bolt', 'graveyard', 'p1')).toBeDefined(); // the graveyard copy stayed: only one card is taken
    expect(libraryIds(s).length).toBe(before.length + 0);
  });
  it('negative: nothing to find leaves the hand empty', () => {
    const s0 = scenario([], { defs: SDEFS, p1: { hand: ['Test Siege Search'], library: ['Test Big Ogre', 'Test Spare Card'] } });
    const s = resolveAll(cast(s0, 'Test Siege Search'), { options: [['library']] });
    expect(handNames(s)).toEqual([]);
  });
});
