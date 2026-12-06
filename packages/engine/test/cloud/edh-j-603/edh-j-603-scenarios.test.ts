/**
 * Commander round edh-j-603: the engine behavior of the round, played through the engine with synthetic cards (design 6.10).
 *
 *   CR 122.1, 603.2, 113.6m, 400.7   "When the last time counter is removed from this card, if it's exiled, you may cast it without paying its mana cost. If you cast a creature spell this
 *                                     way, it gains haste until end of turn." and "Then remove a time counter from each other card you own in exile." (Alaundo the Seer)
 *   CR 601.2f, 118.7, 122.1          "You may exile an instant or sorcery card from your hand and put three refine counters on it. It gains 'At the beginning of your upkeep, if this card is
 *                                     exiled, remove a refine counter from it' and 'When the last refine counter is removed from this card, if it's exiled, you may cast it. It costs {4} less
 *                                     to cast this way.'" (Uvilda, Dean of Perfection)
 * CR cites not checked against the Comprehensive Rules text: the record lists them as unverified.
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState } from '../../../src/index';
import { act, advanceTo, answer, card, drive, find, full, legal, resolveAll, scenario } from '../r3-cost/support';

const exiledOf = (s: GameState, name: string) => s.zones.exile.find((id) => s.objects[id]!.defId === name);
const onField = (s: GameState, name: string) => s.zones.battlefield.find((id) => s.objects[id]!.defId === name);

describe('Alaundo the Seer: "{T}: Draw a card, then exile a card from your hand and put a number of time counters on it equal to its mana value. It gains ..., Then remove a time counter from each other card you own in exile."', () => {
  const SEER = card('Test Seer', 'Creature — Human Shaman', `{T}: Draw a card, then exile a card from your hand and put a number of time counters on it equal to its mana value. It gains "When the last time counter is removed from this card, if it's exiled, you may cast it without paying its mana cost. If you cast a creature spell this way, it gains haste until end of turn." Then remove a time counter from each other card you own in exile.`, '{0}', ['1', '1']);
  const CUB = card('Test Cub', 'Creature — Bear', '', '{G}', ['2', '2'], ['G']);
  const TROLL = card('Test Troll', 'Creature — Troll', '', '{2}{G}', ['3', '3'], ['G']);
  const TONIC = card('Test Tonic', 'Instant', 'You gain 2 life.', '{W}');
  const defs = [SEER, CUB, TROLL, TONIC];
  const start = (hand: string[]): GameState => scenario([], { p1: { hand, library: Array<string>(8).fill('Plains'), battlefield: [{ name: 'Test Seer', since: -1 } as never, { name: 'Test Seer', since: -1 } as never] }, defs } as never);
  /** Activate one of the two Seers (the first untapped), choosing `pick` from the hand. */
  function activate(s0: GameState, pick: string, yes: boolean[] = []): GameState {
    const a = legal(s0, 'p1', 'activate').find((x) => !s0.objects[x.object!]!.tapped && s0.objects[x.object!]!.defId === 'Test Seer')!;
    let s = act(s0, a.action);
    for (let guard = 0; guard < 20 && s.pending && s.pending.kind !== 'priority'; guard++) {
      const p = s.pending;
      if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [p.options.find((o) => s.objects[o]!.defId === pick) ?? p.options[0]!] });
      else s = drive(s, { yes });
    }
    return resolveAll(s, { yes });
  }
  it('is fully automated', () => expect(full(SEER)).toBe(true));
  it('CR 122.1: the card exiled from the hand gets a time counter for each point of its mana value, and the counter removal skips that card', () => {
    const s = activate(start(['Test Troll']), 'Test Troll');
    const t = exiledOf(s, 'Test Troll')!;
    expect(t).toBeDefined();
    expect(s.objects[t]!.counters['time']).toBe(3); // not 2: "each other card" leaves the card just exiled out
    expect(s.zones.hand.p1!.map((id) => s.objects[id]!.defId)).toEqual(['Plains']); // drew first, then exiled the chosen card
  });
  it('CR 122.1, 603.2: a later activation removes a counter from the card in exile; the last one lets you cast it free, and a creature cast this way has haste', () => {
    let s = activate(start(['Test Cub']), 'Test Cub');
    expect(s.objects[exiledOf(s, 'Test Cub')!]!.counters['time']).toBe(1);
    s.objects[find(s, 'Plains', 'hand', 'p1')]!.defId = 'Test Troll'; // (the card drawn is the Troll now)
    s = activate(s, 'Test Troll', [true]);
    const cub = onField(s, 'Test Cub');
    expect(cub).toBeDefined();
    expect(s.objects[cub!]!.controller).toBe('p1');
    expect(getChars(s, cub!).keywords.some((k) => k.keyword === 'haste')).toBe(true);
    expect(exiledOf(s, 'Test Troll')).toBeDefined();
    expect(s.objects[exiledOf(s, 'Test Troll')!]!.counters['time']).toBe(3); // the new card kept all its counters
  });
  it('the negative case: declining the free cast leaves the card in exile with no counter, and nothing has haste', () => {
    let s = activate(start(['Test Cub']), 'Test Cub');
    s.objects[find(s, 'Plains', 'hand', 'p1')]!.defId = 'Test Troll';
    s = activate(s, 'Test Troll', [false]);
    expect(onField(s, 'Test Cub')).toBeUndefined();
    expect(exiledOf(s, 'Test Cub')).toBeDefined();
    expect(s.objects[exiledOf(s, 'Test Cub')!]!.counters['time'] ?? 0).toBe(0);
  });
  it('the negative case: an instant cast this way is not a creature spell (it resolves; nothing to give haste to)', () => {
    let s = activate(start(['Test Tonic']), 'Test Tonic');
    s.objects[find(s, 'Plains', 'hand', 'p1')]!.defId = 'Test Troll';
    s = activate(s, 'Test Troll', [true]);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(22);
    expect(exiledOf(s, 'Test Tonic')).toBeUndefined();
  });
  it('the cards of another player in exile keep their counters ("you own")', () => {
    let s = activate(start(['Test Cub']), 'Test Cub');
    const cubId = exiledOf(s, 'Test Cub')!;
    s.objects[cubId]!.owner = 'p2'; // the Cub is now an opponent\'s card in exile
    s.objects[find(s, 'Plains', 'hand', 'p1')]!.defId = 'Test Troll';
    s = activate(s, 'Test Troll', [true]);
    expect(s.objects[exiledOf(s, 'Test Cub')!]!.counters['time']).toBe(1);
  });
});

describe('Uvilda, Dean of Perfection: "... It gains \'At the beginning of your upkeep, if this card is exiled, remove a refine counter from it\' and \'When the last refine counter is removed ..., you may cast it. It costs {4} less to cast this way.\'"', () => {
  const DEAN = card('Test Dean', 'Creature — Human Wizard', `{T}: You may exile an instant or sorcery card from your hand and put three refine counters on it. It gains "At the beginning of your upkeep, if this card is exiled, remove a refine counter from it" and "When the last refine counter is removed from this card, if it's exiled, you may cast it. It costs {4} less to cast this way."`, '{0}', ['1', '1']);
  const BURST = card('Test Burst', 'Instant', 'You gain 3 life.', '{4}{R}', undefined, ['R']);
  const BEAR = card('Test Cub', 'Creature — Bear', '', '{G}', ['2', '2'], ['G']);
  const defs = [DEAN, BURST, BEAR];
  const start = (): GameState => scenario(['Mountain'], { p1: { hand: ['Test Burst', 'Test Cub'], library: Array<string>(12).fill('Plains'), battlefield: [{ name: 'Test Dean', since: -1 } as never, 'Mountain'] }, p2: { library: Array<string>(12).fill('Plains') }, defs } as never);
  const exile = (s0: GameState, yes: boolean, pick = 'Test Burst'): GameState => {
    const a = legal(s0, 'p1', 'activate').find((x) => s0.objects[x.object!]!.defId === 'Test Dean')!;
    let s = act(s0, a.action);
    for (let guard = 0; guard < 20 && s.pending && s.pending.kind !== 'priority'; guard++) {
      const p = s.pending;
      if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [p.options.find((o) => s.objects[o]!.defId === pick) ?? p.options[0]!] });
      else s = drive(s, { yes: [yes] });
    }
    return resolveAll(s, { yes: [yes] });
  };
  it('is fully automated', () => expect(full(DEAN)).toBe(true));
  it('only an instant or sorcery card can be exiled: asked for the creature card, the instant is the card that goes', () => {
    const s = exile(start(), true, 'Test Cub');
    expect(exiledOf(s, 'Test Burst')).toBeDefined();
    expect(exiledOf(s, 'Test Cub')).toBeUndefined();
    expect(s.zones.hand.p1!.map((id) => s.objects[id]!.defId)).toContain('Test Cub');
  });
  it('CR 122.1: three refine counters, one removed at each of your upkeeps; after the third the card can be cast for {4} less, so one Mountain pays {4}{R}', () => {
    let s = exile(start(), true);
    const b = exiledOf(s, 'Test Burst')!;
    expect(s.objects[b]!.counters['refine']).toBe(3);
    s = advanceTo(s, 3, 'draw');
    expect(s.objects[exiledOf(s, 'Test Burst')!]!.counters['refine']).toBe(2); // only your upkeep (not the opponent's turn 2)
    s = advanceTo(s, 5, 'draw');
    expect(s.objects[exiledOf(s, 'Test Burst')!]!.counters['refine']).toBe(1);
    s = advanceTo(s, 7, 'upkeep');
    s = resolveAll(s, { yes: [true] });
    expect(exiledOf(s, 'Test Burst')).toBeUndefined();
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(23);
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === 'Test Burst')).toBe(true);
  });
  it('the negative case: without the three upkeeps the spell is not cast, and a card that was never exiled gets no ability', () => {
    let s = exile(start(), true);
    s = advanceTo(s, 5, 'draw');
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(20);
    expect(exiledOf(s, 'Test Burst')).toBeDefined();
    const none = exile(start(), false); // declined: nothing is exiled and nothing gains the abilities
    expect(exiledOf(none, 'Test Burst')).toBeUndefined();
    expect(none.zones.hand.p1!.map((id) => none.objects[id]!.defId)).toContain('Test Burst');
  });
  it('the negative case: declining the cast keeps the card in exile (no counters left), and the reduction does not stay on the card', () => {
    let s = exile(start(), true);
    s = advanceTo(s, 3, 'draw');
    s = advanceTo(s, 5, 'draw');
    s = advanceTo(s, 7, 'upkeep');
    s = resolveAll(s, { yes: [false] });
    const b = exiledOf(s, 'Test Burst')!;
    expect(b).toBeDefined();
    expect(s.objects[b]!.counters['refine'] ?? 0).toBe(0);
    expect((s.objects[b] as { castReduce?: unknown }).castReduce).toBeUndefined();
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(20);
  });
});
