/**
 * Round edh-j-390 (code edhj390): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 701.23a, 701.20a, 201.2, 202.3, 608.2d, 701.24a   "Search your library and graveyard for up to four creature cards with different names that each have mana value X or less and reveal them. An opponent chooses two of those cards. Shuffle the chosen cards into your library and put the rest onto the battlefield." (Ecological Appreciation)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, answer, card, cast, find, full, passBoth, resolveAll, scenario } from '../r4-cost/support';

const NAMES = ['Test Alpha', 'Test Beta', 'Test Gamma', 'Test Delta', 'Test Epsilon'];
const critter = (name: string, cost: string) => card(name, 'Creature — Bear', '', cost, ['1', '1']);
const ALPHA = critter('Test Alpha', '{1}');
const BETA = critter('Test Beta', '{2}');
const GAMMA = critter('Test Gamma', '{3}');
const DELTA = critter('Test Delta', '{4}');
const EPS = critter('Test Epsilon', '{1}');
const PLAN = card('Test Appreciation', 'Sorcery', 'Search your library and graveyard for up to four creature cards with different names that each have mana value X or less and reveal them. An opponent chooses two of those cards. Shuffle the chosen cards into your library and put the rest onto the battlefield. Exile Test Appreciation.', '{X}');
const defs = [PLAN, ALPHA, BETA, GAMMA, DELTA, EPS];

const name = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const names = (s: GameState, ids: readonly string[]): string[] => ids.map((id) => name(s, id)).sort();

/** Cast the plan for X and take the first card offered at every step of the search; returns every card offered at any step and the end state. */
function play(x: number, setup: { library: string[]; graveyard?: string[] }): { s: GameState; offered: Set<string>; found: string[] } {
  let s = scenario(['Plains'], { defs, p1: { hand: ['Test Appreciation'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'], library: setup.library, graveyard: setup.graveyard ?? [] } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Appreciation', 'hand', 'p1') });
  const offered = new Set<string>();
  const found: string[] = [];
  for (let i = 0; i < 40 && s.pending !== null; i++) {
    const p = s.pending!;
    if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: x });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects') { if (p.player === 'p1') for (const n of names(s, p.options as string[])) offered.add(n); const take = (p.options as string[]).slice(0, p.max); if (p.player === 'p1') found.push(...names(s, take)); s = answer(s, { kind: 'chooseObjects', ids: take }); }
    else if (p.kind === 'priority' && s.zones.stack.length > 0) s = passBoth(s);
    else break;
  }
  return { s, offered, found };
}
const mine = (s: GameState, ids: readonly string[]): string[] => names(s, ids).filter((n) => NAMES.includes(n));

describe('CR 701.23a, 608.2d: Ecological Appreciation finds creatures of different names with mana value X or less in the library and graveyard', () => {
  it('is full', () => expect(full(PLAN)).toBe(true));
  it('X = 3: only creatures of mana value 3 or less are offered, one card per name, from the library and the graveyard; the opponent chooses two, which go into the library, and the rest enter the battlefield', () => {
    const { s, offered, found } = play(3, { library: ['Test Alpha', 'Test Epsilon', 'Test Gamma', 'Test Delta'], graveyard: ['Test Beta'] });
    expect([...offered].sort()).toEqual(['Test Alpha', 'Test Beta', 'Test Epsilon', 'Test Gamma']);
    expect(found.length).toBe(4);
    const onField = mine(s, s.zones.battlefield);
    const inLibrary = mine(s, s.zones.library.p1!);
    expect(onField.length).toBe(2);
    expect(inLibrary.filter((n) => n !== 'Test Delta').length).toBe(2);
    expect([...onField, ...inLibrary.filter((n) => n !== 'Test Delta')].sort()).toEqual([...found].sort());
    expect(inLibrary).toContain('Test Delta');
    expect(mine(s, s.zones.graveyard.p1!)).toEqual([]);
    expect(names(s, s.zones.exile)).toEqual(['Test Appreciation']);
  });
  it('two cards with the same name count once: only one of two copies is found (different names)', () => {
    const { s, found } = play(3, { library: ['Test Alpha', 'Test Alpha', 'Test Beta'] });
    expect(found.sort()).toEqual(['Test Alpha', 'Test Beta']);
    expect(mine(s, s.zones.battlefield)).toEqual([]); // both found cards are the two the opponent chooses: they are shuffled into the library
  });
  it('negative: with X = 0 no creature of mana value above 0 is found and nothing enters', () => {
    const { s, offered } = play(0, { library: ['Test Alpha', 'Test Beta'], graveyard: ['Test Gamma'] });
    expect([...offered]).toEqual([]);
    expect(mine(s, s.zones.battlefield)).toEqual([]);
  });
  it('fewer than two cards found: the opponent chooses all of them and none enter the battlefield', () => {
    const { s } = play(1, { library: ['Test Alpha', 'Test Beta'] });
    expect(mine(s, s.zones.battlefield)).toEqual([]);
    expect(mine(s, s.zones.library.p1!).sort()).toEqual(['Test Alpha', 'Test Beta']);
  });
});

// ---- Lucy MacLean, Positively Armed: "you may have target player other than its controller create a token that's a copy of it, then you draw a card if an opponent created a token this way. Do this only once each turn." ----

const ARMED = card('Test Armed', 'Legendary Creature — Human', "Whenever a token enters, you may have target player other than its controller create a token that's a copy of it, then you draw a card if an opponent created a token this way. Do this only once each turn.", '{0}', ['2', '2']);
const MAKER = card('Test Maker', 'Instant', 'Create a 1/1 white Soldier creature token.');
const ldefs = [ARMED, MAKER];
const soldiers = (s: GameState, p: 'p1' | 'p2'): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.objects[id]!.kind !== 'card').length;
function lucy(maker: 'p1' | 'p2', yes = true, twice = false): GameState {
  let s = scenario(['Plains'], { defs: ldefs, p1: { battlefield: ['Test Armed'], hand: maker === 'p1' ? (twice ? ['Test Maker', 'Test Maker'] : ['Test Maker']) : [] }, p2: { hand: maker === 'p2' ? ['Test Maker'] : [] } });
  if (maker === 'p2') s = act(s, { type: 'pass', player: 'p1' }); // the opponent gets priority in your turn and casts the instant
  s = act(s, { type: 'cast', player: maker, card: find(s, 'Test Maker', 'hand', maker) });
  for (let i = 0; i < 40 && s.pending !== null; i++) {
    const p = s.pending!;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: maker === 'p1' ? 'p2' : 'p1' } as never] });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'priority' && s.zones.stack.length > 0) s = passBoth(s);
    else break;
  }
  return s;
}
describe('CR 115.1, 707.2, 102.3: Lucy MacLean, Positively Armed lets another player create a copy of an entering token', () => {
  it('is full', () => expect(full(ARMED)).toBe(true));
  it('your token: an opponent creates a copy under their control and you draw a card', () => {
    const s = lucy('p1');
    expect(soldiers(s, 'p1')).toBe(1);
    expect(soldiers(s, 'p2')).toBe(1);
    expect(s.zones.hand.p1!.length).toBe(1);
  });
  it('declining the optional copy creates nothing and draws nothing', () => {
    const s = lucy('p1', false);
    expect(soldiers(s, 'p2')).toBe(0);
    expect(s.zones.hand.p1!.length).toBe(0);
  });
  it('once each turn: a second token in the same turn gets no copy and no card', () => {
    let s = lucy('p1', true, true);
    expect(soldiers(s, 'p2')).toBe(1);
    expect(s.zones.hand.p1!.length).toBe(2); // the second Maker and the card drawn
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Maker', 'hand', 'p1') });
    for (let i = 0; i < 40 && s.pending !== null; i++) {
      const p = s.pending!;
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' } as never] });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = passBoth(s);
      else break;
    }
    expect(soldiers(s, 'p1')).toBe(2);
    expect(soldiers(s, 'p2')).toBe(1);
    expect(s.zones.hand.p1!.length).toBe(1); // only the card drawn the first time
  });
  it("an opponent's token: the player other than its controller is you, so no opponent created a token and nothing is drawn", () => {
    const s = lucy('p2');
    expect(soldiers(s, 'p2')).toBe(1);
    expect(soldiers(s, 'p1')).toBe(1);
    expect(s.zones.hand.p1!.length).toBe(0);
  });
});

// ---- Selective Adaptation: "Choose from among them a card with flying, a card with first strike, and so on for double strike, ... and vigilance. Put one of the chosen cards onto the battlefield, the other chosen cards into your hand, and the rest into your graveyard." ----

const ADAPT = card('Test Adaptation', 'Sorcery', 'Reveal the top seven cards of your library. Choose from among them a card with flying, a card with first strike, and so on for double strike, deathtouch, haste, hexproof, indestructible, lifelink, menace, reach, trample, and vigilance. Put one of the chosen cards onto the battlefield, the other chosen cards into your hand, and the rest into your graveyard.');
const kw = (name: string, text: string) => card(name, 'Creature — Bear', text, '{0}', ['1', '1']);
const FLYER = kw('Test Flyer', 'Flying');
const STRIKER = kw('Test Striker', 'First strike');
const BOTH = kw('Test Both', 'Flying, first strike');
const LIFER = kw('Test Lifer', 'Lifelink');
const PLAIN = kw('Test Plain', '');
const adefs = [ADAPT, FLYER, STRIKER, BOTH, LIFER, PLAIN];

function adapt(library: string[], pickOnto: string): { s: GameState; asked: string[] } {
  let s = scenario(['Plains'], { defs: adefs, p1: { hand: ['Test Adaptation'], library } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Adaptation', 'hand', 'p1') });
  const asked: string[] = [];
  for (let i = 0; i < 40 && s.pending !== null; i++) {
    const p = s.pending!;
    if (p.kind === 'chooseObjects') {
      asked.push(p.prompt);
      const opts = p.options as string[];
      const want = p.prompt.includes('chooses') ? opts : opts;
      const pick = opts.find((id) => name(s, id) === pickOnto) ?? opts[0]!;
      s = answer(s, { kind: 'chooseObjects', ids: p.prompt.includes('a card with') ? [opts[0]!] : opts.includes(pick) && p.min === 1 && !p.prompt.includes('a card with') ? [pick] : want.slice(0, p.min) });
    } else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'priority' && s.zones.stack.length > 0) s = passBoth(s);
    else break;
  }
  return { s, asked };
}
const handNames = (s: GameState): string[] => names(s, s.zones.hand.p1!);
const gyNames = (s: GameState): string[] => names(s, s.zones.graveyard.p1!).filter((n) => n !== 'Test Adaptation' && n !== 'Plains');

describe('CR 608.2d: Selective Adaptation chooses one card for each keyword, one enters, the others go to the hand, the rest to the graveyard', () => {
  it('is full', () => expect(full(ADAPT)).toBe(true));
  it('a card with two of the keywords is chosen once; the cards for the other keywords are different cards', () => {
    const { s, asked } = adapt(['Test Flyer', 'Test Striker', 'Test Both', 'Test Lifer', 'Test Plain', 'Test Plain'], 'Test Flyer');
    expect(asked.filter((a) => a.includes('a card with')).length).toBe(3); // flying, first strike, lifelink
    expect(mine2(s, s.zones.battlefield)).toEqual(['Test Flyer']);
    expect(handNames(s).sort()).toEqual(['Test Lifer', 'Test Striker']);
    expect(gyNames(s).sort()).toEqual(['Test Both', 'Test Plain', 'Test Plain']);
  });
  it('a card chosen for flying is not chosen again for first strike: with only the flying-first-strike card, nothing is chosen for first strike', () => {
    const { s, asked } = adapt(['Test Both', 'Test Plain'], 'Test Both');
    expect(asked.filter((a) => a.includes('a card with')).length).toBe(1);
    expect(mine2(s, s.zones.battlefield)).toEqual(['Test Both']);
    expect(handNames(s)).toEqual([]);
    expect(gyNames(s)).toEqual(['Test Plain']);
  });
  it('negative: no card with any of the keywords means everything goes to the graveyard', () => {
    const { s } = adapt(['Test Plain', 'Test Plain'], 'Test Plain');
    expect(mine2(s, s.zones.battlefield)).toEqual([]);
    expect(handNames(s)).toEqual([]);
    expect(gyNames(s)).toEqual(['Test Plain', 'Test Plain']);
  });
});
const mine2 = (s: GameState, ids: readonly string[]): string[] => names(s, ids).filter((n) => n.startsWith('Test ') && n !== 'Test Adaptation');
