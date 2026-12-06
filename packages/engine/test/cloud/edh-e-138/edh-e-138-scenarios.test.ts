/**
 * edh-e-138 (Commander group E, round edh-e-138): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test. Each group has its negative cases. CR cites from memory: unverified.
 *
 *   CR 701.24a, 406.1, 601.2          "Shuffle your library, then exile the top N cards. You may cast any number of spells with mana value M or less from among them without paying their mana costs." (Hazoret's Undying Fury)
 *   CR 601.2, 118.9, 202.3, 401.4     "... You may cast up to two sorcery spells ... from among them ... Put the exiled cards not cast this way on the bottom of your library in a random order." (Collected Conjuring)
 *   CR 107.3, 701.24a, 611.2a, 305.1  "Shuffle your library, then exile the top X cards, where X is one plus the number of spells cast this turn. Until end of turn, you may play lands and cast spells from among cards exiled this way without paying their mana costs." (Magus of the Mind)
 *   CR 601.3, 401.5, 607.2a, 205.2a   "Once each turn, you may cast a spell from the top of your library if it shares a card type with a card exiled with this creature." (Cemetery Illuminator)
 *   CR 701.24a, 701.20a, 608.2c       "Shuffle your library, then reveal the top card. If it's a nonland card, you may cast it ... If it's a land card, you may put it onto the battlefield and return ~ to its owner's hand." (Unexpected Results)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, type GameState, type ObjectId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, legal, life, pass, scenario } from '../../m3/scenario';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const names = (s: GameState, zone: 'library' | 'hand' | 'graveyard', p = 'p1'): string[] => s.zones[zone][p]!.map((id) => s.objects[id]!.defId);
const exileNames = (s: GameState, p = 'p1'): string[] => s.zones.exile.filter((id) => s.objects[id]!.owner === p).map((id) => s.objects[id]!.defId);
const nonPlains = (s: GameState, p = 'p1'): string[] => names(s, 'library', p).filter((n) => n !== 'Plains');
/** Cast `name` from hand and let it resolve until a decision of the resolving spell (or nothing) is pending. */
const castUntilDecision = (s0: GameState, name: string): GameState => {
  let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') }));
  for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
};
const options = (s: GameState): string[] => ((s.pending as { options?: ObjectId[] } | null)?.options ?? []).map((id) => s.objects[id]!.defId);
const pick = (s: GameState, ...ns: string[]): GameState => answer(s, { kind: 'chooseObjects', ids: ns.map((n) => (s.pending as { options: ObjectId[] }).options.find((id) => s.objects[id]!.defId === n)!) });

const GAIN1 = card('Test Gain One', 'Sorcery', 'You gain 1 life.');
const GAIN2 = card('Test Gain Two', 'Sorcery', 'You gain 2 life.');
const GAIN3 = card('Test Gain Three', 'Sorcery', 'You gain 3 life.');
const BIG = card('Test Big Gain', 'Sorcery', 'You gain 7 life.', undefined, '{5}');
const INSTANT = card('Test Gain Instant', 'Instant', 'You gain 1 life.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{2}');

describe('CR 701.24a, 406.1, 601.2: "Shuffle your library, then exile the top N cards. You may cast any number of spells with mana value M or less from among them without paying their mana costs."', () => {
  const FURY = card('Test Fury', 'Sorcery', 'Shuffle your library, then exile the top two cards. You may cast any number of spells with mana value 1 or less from among them without paying their mana costs.');
  const game = (): GameState => {
    const s = scenario([], { defs: [FURY, GAIN1, BEAR], p1: { hand: ['Test Fury'], library: ['Test Gain One', 'Test Gain One'] } });
    s.zones.library.p1 = s.zones.library.p1!.filter((id) => s.objects[id]!.defId !== 'Plains'); // exactly the two cards: the shuffle cannot change what is exiled
    return s;
  };
  it('is full', () => expect(full(FURY)).toBe(true));
  it('exiles exactly the top two cards after the shuffle and casts the chosen spells free (both, then none)', () => {
    const s0 = game();
    let s = castUntilDecision(s0, 'Test Fury');
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(options(s)).toEqual(['Test Gain One', 'Test Gain One']);
    expect(names(s, 'library')).toEqual([]);
    s = resolveAll(answer(s, { kind: 'chooseObjects', ids: (s.pending as { options: ObjectId[] }).options }));
    expect(life(s, 'p1')).toBe(22);
    const t0 = game();
    let t = castUntilDecision(t0, 'Test Fury');
    t = resolveAll(answer(t, { kind: 'chooseObjects', ids: [] }));
    expect(life(t, 'p1')).toBe(20);
    expect(exileNames(t)).toEqual(['Test Gain One', 'Test Gain One']); // negative: cards not cast stay exiled (no rest clause)
  });
  it('a spell above the mana value limit is not offered (negative)', () => {
    const s0 = scenario([], { defs: [FURY, GAIN1, BEAR], p1: { hand: ['Test Fury'], library: ['Test Gain One', 'Test Bear'] } });
    s0.zones.library.p1 = s0.zones.library.p1!.filter((id) => s0.objects[id]!.defId !== 'Plains');
    const s = castUntilDecision(s0, 'Test Fury');
    expect(options(s).sort()).toEqual(['Test Gain One']);
  });
});

describe('CR 601.2, 118.9, 202.3, 401.4: "You may cast up to two sorcery spells with mana value 3 or less from among them without paying their mana costs. Put the exiled cards not cast this way on the bottom of your library in a random order."', () => {
  const CONJ = card('Test Conjuring', 'Sorcery', 'Exile the top four cards of your library. You may cast up to two sorcery spells with mana value 3 or less from among them without paying their mana costs. Put the exiled cards not cast this way on the bottom of your library in a random order.');
  const game = (): GameState => scenario([], { defs: [CONJ, GAIN1, GAIN2, GAIN3, BIG, INSTANT], p1: { hand: ['Test Conjuring'], library: ['Test Gain One', 'Test Gain Two', 'Test Big Gain', 'Test Gain Instant'] } });
  it('is full', () => expect(full(CONJ)).toBe(true));
  it('offers only the sorceries of mana value 3 or less; the two chosen are cast, the other exiled cards go to the bottom of the library', () => {
    const s0 = game();
    let s = castUntilDecision(s0, 'Test Conjuring');
    expect(options(s).sort()).toEqual(['Test Gain One', 'Test Gain Two']); // negative: the mana value 5 sorcery and the instant are not offered
    s = resolveAll(pick(s, 'Test Gain One', 'Test Gain Two'));
    expect(life(s, 'p1')).toBe(23);
    expect(exileNames(s)).toEqual([]);
    const lib = names(s, 'library');
    expect(lib.slice(-2).sort()).toEqual(['Test Big Gain', 'Test Gain Instant']);
    expect(lib.length).toBe(20 + 2);
  });
  it('a chosen sorcery that cannot be cast was not cast this way: it goes to the bottom with the rest (negative)', () => {
    const DESTROY = card('Test Destroy Artifact', 'Sorcery', 'Destroy target artifact.');
    const s0 = scenario([], { defs: [CONJ, GAIN1, DESTROY], p1: { hand: ['Test Conjuring'], library: ['Test Destroy Artifact', 'Test Gain One'] } });
    let s = castUntilDecision(s0, 'Test Conjuring');
    s = resolveAll(pick(s, 'Test Destroy Artifact'));
    expect(exileNames(s)).toEqual([]);
    expect(names(s, 'library').slice(-6)).toEqual(expect.arrayContaining(['Test Destroy Artifact', 'Test Gain One'])); // the six exiled cards, the uncast sorcery among them
  });
  it('choosing none puts all four on the bottom; the choice is capped at two (negative)', () => {
    const s0 = game();
    let s = castUntilDecision(s0, 'Test Conjuring');
    expect((s.pending as { max: number }).max).toBe(2);
    s = resolveAll(answer(s, { kind: 'chooseObjects', ids: [] }));
    expect(life(s, 'p1')).toBe(20);
    expect(names(s, 'library').slice(-4).sort()).toEqual(['Test Big Gain', 'Test Gain Instant', 'Test Gain One', 'Test Gain Two']);
  });
});

describe('CR 107.3, 701.24a, 611.2a, 305.1: "Shuffle your library, then exile the top X cards, where X is one plus the number of spells cast this turn. Until end of turn, you may play lands and cast spells from among cards exiled this way without paying their mana costs."', () => {
  const MAGUS = card('Test Magus', 'Creature — Wizard', '{0}, {T}, Sacrifice this creature: Shuffle your library, then exile the top X cards, where X is one plus the number of spells cast this turn. Until end of turn, you may play lands and cast spells from among cards exiled this way without paying their mana costs.', ['1', '1']);
  const game = (): GameState => {
    const s = scenario([], { defs: [MAGUS, GAIN1, GAIN2, GAIN3, BEAR], p1: { battlefield: ['Test Magus'], hand: ['Test Gain One'], library: ['Test Bear', 'Test Gain Two', 'Test Gain Three'] } });
    s.zones.library.p1 = s.zones.library.p1!.filter((id) => s.objects[id]!.defId !== 'Plains');
    return s;
  };
  const activate = (s0: GameState): GameState => {
    const src = find(s0, 'Test Magus', 'battlefield', 'p1');
    return resolveAll(settle(act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key })));
  };
  it('is full', () => expect(full(MAGUS)).toBe(true));
  const castable = (s: GameState): ObjectId[] => legal(s, 'p1', 'cast').map((a) => a.object as ObjectId).filter((id) => s.objects[id]?.zone === 'exile');
  it('with no spell cast X is one: exactly one card is exiled and it can be cast free this turn', () => {
    const s = activate(game());
    expect(s.zones.exile.filter((id) => s.objects[id]!.owner === 'p1').length).toBe(1);
    expect(names(s, 'library').length).toBe(2); // negative: not all three
    expect(castable(s).length).toBe(1); // the {2} bear included: no mana is available and none is needed
  });
  it('after one spell was cast this turn X is two (the count of the turn)', () => {
    let s0 = game();
    s0 = resolveAll(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Gain One', 'hand', 'p1') })));
    const s = activate(s0);
    expect(s.zones.exile.filter((id) => s.objects[id]!.owner === 'p1').length).toBe(2);
    expect(names(s, 'library').length).toBe(1);
  });
  it('the permission ends with the turn (negative)', () => {
    const s0 = activate(game());
    expect(castable(s0).length).toBe(1);
    const s = advanceTo(s0, 2, 'upkeep');
    expect(castable(s).length).toBe(0);
  });
});

describe('CR 701.24a, 701.20a, 608.2c: "Shuffle your library, then reveal the top card. If it\'s a nonland card, you may cast it without paying its mana cost. If it\'s a land card, you may put it onto the battlefield and return ~ to its owner\'s hand."', () => {
  const RES = card('Test Results', 'Sorcery', "Shuffle your library, then reveal the top card. If it's a nonland card, you may cast it without paying its mana cost. If it's a land card, you may put it onto the battlefield and return ~ to its owner's hand.");
  const only = (hand: string[], lib: string[]): GameState => {
    const s = scenario([], { defs: [RES, GAIN2], p1: { hand, library: lib } });
    s.zones.library.p1 = s.zones.library.p1!.filter((id) => lib.length === 0 ? true : s.objects[id]!.defId !== 'Plains');
    return s;
  };
  it('is full', () => expect(full(RES)).toBe(true));
  it('a land: put onto the battlefield and the spell returns to its owner\'s hand (both together)', () => {
    const s0 = only(['Test Results'], []);
    let s = castUntilDecision(s0, 'Test Results');
    for (let i = 0; i < 4 && s.pending && s.pending.kind !== 'priority'; i++) s = settle(s, { yes: true });
    s = resolveAll(s, { yes: true });
    expect(findAll(s, 'Plains', 'battlefield', 'p1').length).toBeGreaterThanOrEqual(1);
    expect(names(s, 'hand')).toContain('Test Results');
  });
  it('declining keeps the spell in the graveyard and the land on top (negative)', () => {
    const s0 = only(['Test Results'], []);
    let s = castUntilDecision(s0, 'Test Results');
    for (let i = 0; i < 4 && s.pending && s.pending.kind !== 'priority'; i++) s = settle(s, { yes: false });
    s = resolveAll(s, { yes: false });
    expect(names(s, 'graveyard')).toContain('Test Results');
    expect(names(s, 'hand')).not.toContain('Test Results');
  });
  it('a nonland card is cast free', () => {
    const s0 = only(['Test Results'], ['Test Gain Two']);
    let s = castUntilDecision(s0, 'Test Results');
    for (let i = 0; i < 4 && s.pending && s.pending.kind !== 'priority'; i++) s = settle(s, { yes: true });
    s = resolveAll(s, { yes: true });
    expect(life(s, 'p1')).toBe(22);
  });
});

describe('CR 601.3, 401.5, 607.2a, 205.2a: "Once each turn, you may cast a spell from the top of your library if it shares a card type with a card exiled with this creature."', () => {
  const ILL = card('Test Illuminator', 'Creature — Spirit', '{0}: Exile target card from a graveyard.\nYou may look at the top card of your library any time.\nOnce each turn, you may cast a spell from the top of your library if it shares a card type with a card exiled with this creature.', ['1', '1']);
  const SORC = card('Test Burn Sorcery', 'Sorcery', 'You gain 1 life.');
  const SORC2 = card('Test Other Sorcery', 'Sorcery', 'You gain 2 life.', undefined, '{1}');
  const game = (top: string[]): GameState => scenario([], { defs: [ILL, SORC, SORC2, BEAR], p1: { battlefield: ['Test Illuminator', 'Plains', 'Plains'], graveyard: ['Test Burn Sorcery'], library: top } });
  const topCastable = (s: GameState, name: string): boolean => legal(s, 'p1', 'cast').some((a) => a.object !== undefined && s.objects[a.object]!.zone === 'library' && s.defs[s.objects[a.object]!.defId]!.name === name);
  const exileIt = (s0: GameState): GameState => {
    const src = find(s0, 'Test Illuminator', 'battlefield', 'p1');
    const gy = find(s0, 'Test Burn Sorcery', 'graveyard', 'p1');
    return resolveAll(settle(act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key }), { targets: [{ kind: 'object', id: gy }] }));
  };
  it('is full', () => expect(full(ILL)).toBe(true));
  it('a sorcery on top is castable once a sorcery was exiled with it; a creature on top is not; before any exile nothing is', () => {
    const s0 = game(['Test Other Sorcery']);
    expect(topCastable(s0, 'Test Other Sorcery')).toBe(false); // negative: nothing exiled with it yet
    const s = exileIt(s0);
    expect(exileNames(s)).toEqual(['Test Burn Sorcery']);
    expect(topCastable(s, 'Test Other Sorcery')).toBe(true);
    const t = exileIt(game(['Test Bear']));
    expect(topCastable(t, 'Test Bear')).toBe(false); // negative: a creature shares no card type with the exiled sorcery
  });
  it('only once each turn (negative)', () => {
    let s = exileIt(game(['Test Other Sorcery', 'Test Other Sorcery']));
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: s.zones.library.p1![0]! })));
    expect(life(s, 'p1')).toBe(22);
    expect(topCastable(s, 'Test Other Sorcery')).toBe(false);
  });
});
