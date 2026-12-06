/**
 * Round edh-j-108: the round's readings played through the engine with synthetic cards (invented names, design 6.10). Alice (p1) is the active player of turn 1.
 * CR cites are from memory of the Comprehensive Rules (unverified).
 *
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState } from '../../../src/index';
import { answer, card, cast, find, full, obj, passBoth, resolveAll, scenario } from '../r3-cost/support';

/** Resolve the stack; a choice of objects takes the first `k` of its options (the ids of the exiled cards are only known once they are exiled), a yes-or-no is answered yes. */
function resolveTaking(s0: GameState, k: number): GameState {
  let s = s0;
  for (let i = 0; i < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
    const p = s.pending;
    if (p && p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, k) });
    else if (p && p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (p && p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p && p.kind !== 'priority') throw new Error(`unexpected decision ${p.kind}`);
    else s = passBoth(s);
  }
  return s;
}

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;

describe('"If this creature would enter and it wasn\'t cast or no mana was spent to cast it, exile it instead." (CR 614.1a, 601.2h; Primeval Spawn)', () => {
  const SPAWN = card('Test Spawn', 'Creature — Avatar', "If this creature would enter and it wasn't cast or no mana was spent to cast it, exile it instead.", '{1}', ['4', '4']);
  const CHEAT = card('Test Cheat', 'Sorcery', 'Put target creature card from your hand onto the battlefield.');
  const FREE = card('Test Free', 'Sorcery', 'Exile the top two cards of your library. You may cast any number of spells with total mana value 5 or less from among them without paying their mana costs.');
  const base = (): GameState => scenario(['Forest'], { p1: { hand: ['Test Spawn', 'Test Cheat'], battlefield: ['Forest'] }, p2: {}, defs: [SPAWN, CHEAT, FREE] });
  const exiled = (s: GameState): boolean => s.zones.exile.some((id) => nameOf(s, id) === 'Test Spawn');
  const onField = (s: GameState): boolean => s.zones.battlefield.some((id) => nameOf(s, id) === 'Test Spawn');
  it('has no manual part', () => expect(full(SPAWN)).toBe(true));
  it('cast for its mana cost it enters the battlefield (the negative case)', () => {
    const s = resolveAll(cast(base(), 'Test Spawn'));
    expect(onField(s)).toBe(true);
    expect(exiled(s)).toBe(false);
  });
  it('put onto the battlefield without being cast it is exiled instead', () => {
    const s0 = base();
    const s = resolveAll(cast(s0, 'Test Cheat', { targets: [[obj(find(s0, 'Test Spawn', 'hand', 'p1'))]] }));
    expect(exiled(s)).toBe(true);
    expect(onField(s)).toBe(false);
  });
  it('cast without paying its mana cost, no mana was spent to cast it and it is exiled instead', () => {
    const s0 = scenario(['Forest'], { p1: { hand: ['Test Free'], library: ['Test Spawn', 'Test Junk'], battlefield: ['Forest'] }, p2: {}, defs: [SPAWN, CHEAT, FREE, card('Test Junk', 'Sorcery', '')] });
    const s = resolveTaking(cast(s0, 'Test Free'), 1);
    expect(exiled(s)).toBe(true);
    expect(onField(s)).toBe(false);
  });
});

describe('"You may cast any number of spells with total mana value N or less from among them without paying their mana costs." (CR 608.2d, 601.2, 118.9, 202.3; Primeval Spawn)', () => {
  const DIG = card('Test Dig', 'Sorcery', 'Exile the top three cards of your library. You may cast any number of spells with total mana value 4 or less from among them without paying their mana costs.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{2}', ['2', '2']);
  const start = (): GameState => scenario([], { p1: { hand: ['Test Dig'], library: ['Test Bear', 'Test Bear', 'Test Bear'] }, p2: {}, defs: [DIG, BEAR] });
  const bears = (s: GameState): number => s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Bear').length;
  it('has no manual part', () => expect(full(DIG)).toBe(true));
  it('two spells of mana value 2 fit in a total of 4 and are cast for free', () => {
    const s = resolveTaking(cast(start(), 'Test Dig'), 2);
    expect(bears(s)).toBe(2);
  });
  it('the negative case: a third spell would make the total 6, more than 4, so it cannot be chosen', () => {
    expect(() => resolveTaking(cast(start(), 'Test Dig'), 3)).toThrow(/total mana value must be <= 4/);
  });
});
