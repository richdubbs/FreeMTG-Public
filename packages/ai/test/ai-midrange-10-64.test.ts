/**
 * The computer with a midrange deck: removal kept while a creature in hand takes the same lone creature as it enters (Ravenous Chupacabra, Nekrataal;
 * CR 603.3d: an enters trigger with no legal target is removed from the stack), so both cards are used.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const has = (s: GameState, re: RegExp): boolean => logs(s).some((l) => re.test(l));
const tail = (s: GameState): string => logs(s).filter((l) => !/pass/.test(l)).slice(-24).join(' | ');
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const target = (s: GameState, spell: string): string => (logs(s).find((l) => l.includes(`casts ${spell} targeting`)) ?? '').replace(/.*targeting /, '');
const destroyed = (s: GameState, name: string): boolean => has(s, new RegExp(`${name} is destroyed`));

describe('10-64: removal spell or a creature that removes as it enters', () => {
  it('keeps Murder at the end of the turn when Ravenous Chupacabra can take the lone Serra Angel next turn', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel', ...lands(5, 'Plains')] }, p2: { hand: ['Ravenous Chupacabra', 'Murder'], battlefield: lands(4, 'Swamp'), library: lands(5, 'Swamp') } });
    s = run(s, 2);
    expect(has(s, /Bob casts Murder/), tail(s)).toBe(false);
    expect(has(s, /Ravenous Chupacabra triggers targeting Serra Angel/), tail(s)).toBe(true);
    expect(destroyed(s, 'Serra Angel'), tail(s)).toBe(true);
  });
  it('in its own main phase with mana for both, the Chupacabra takes the Angel and Murder stays in hand', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel', ...lands(5, 'Plains')] }, p2: { hand: ['Murder', 'Ravenous Chupacabra'], battlefield: lands(7, 'Swamp'), library: lands(5, 'Swamp') } });
    s = run(s, 2);
    expect(has(s, /Bob casts Murder/), tail(s)).toBe(false);
    expect(destroyed(s, 'Serra Angel'), tail(s)).toBe(true);
  });
  it('with two creatures across, Murder still goes and the Chupacabra takes the other', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel', 'Air Elemental', ...lands(5, 'Plains')] }, p2: { hand: ['Ravenous Chupacabra', 'Murder'], battlefield: lands(4, 'Swamp'), library: lands(5, 'Swamp') } });
    s = run(s, 2);
    expect(destroyed(s, 'Serra Angel') && destroyed(s, 'Air Elemental'), tail(s)).toBe(true);
  });
  it('without mana for the Chupacabra next turn, Murder is cast', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel', ...lands(5, 'Plains')] }, p2: { hand: ['Ravenous Chupacabra', 'Murder'], battlefield: lands(3, 'Swamp'), library: ['Island', 'Island', 'Island'] } });
    s = run(s, 2);
    expect(target(s, 'Murder'), tail(s)).toMatch(/^Serra Angel/);
  });
  it('Nekrataal cannot take a black creature: Murder is cast on Vampire Nighthawk', () => {
    let s = sc({ p1: { battlefield: ['Vampire Nighthawk', ...lands(5, 'Swamp')] }, p2: { hand: ['Nekrataal', 'Murder'], battlefield: lands(4, 'Swamp'), library: lands(5, 'Swamp') } });
    s = run(s, 2);
    expect(target(s, 'Murder'), tail(s)).toMatch(/^Vampire Nighthawk/);
  });
});

describe('10-64: card draw with a full hand', () => {
  const seven = ['Sign in Blood', 'Lightning Bolt', 'Flametongue Kavu', 'Ravenous Chupacabra', 'Hill Giant', 'Hill Giant', 'Gray Merchant of Asphodel'];
  it('Sign in Blood waits on turn two with seven cards: nothing is discarded at cleanup', () => {
    let s = sc({ p1: { battlefield: lands(2, 'Plains') }, p2: { hand: seven, battlefield: lands(2, 'Swamp'), library: lands(6, 'Swamp') } });
    s = run(s, 2);
    expect(has(s, /Bob casts Sign in Blood/), tail(s)).toBe(false);
    expect(has(s, /Bob discards .* to hand size/), tail(s)).toBe(false);
  });
  it('with a small hand, Sign in Blood is cast', () => {
    let s = sc({ p1: { battlefield: lands(2, 'Plains') }, p2: { hand: ['Sign in Blood', 'Hill Giant'], battlefield: lands(2, 'Swamp'), library: lands(6, 'Swamp') } });
    s = run(s, 2);
    expect(has(s, /Bob casts Sign in Blood/), tail(s)).toBe(true);
  });
  it('Night\'s Whisper waits with seven cards too', () => {
    let s = sc({ p1: { battlefield: lands(2, 'Plains') }, p2: { hand: ["Night's Whisper", ...seven.slice(1)], battlefield: lands(2, 'Swamp'), library: lands(10, 'Swamp') } });
    s = run(s, 2);
    expect(has(s, /Bob casts Night's Whisper/), tail(s)).toBe(false);
  });
});

describe('10-64: Chandra, Torch of Defiance\'s +1 "exile the top card, you may cast it"', () => {
  const chandra = { name: 'Chandra, Torch of Defiance', counters: { loyalty: 4 } };
  it('Murder exiled with only the computer\'s own Hill Giant to target is not cast: Chandra deals 2 damage instead', () => {
    let s = sc({ p1: { battlefield: lands(3, 'Plains') }, p2: { battlefield: [chandra as never, 'Hill Giant', ...lands(3, 'Swamp'), 'Mountain'], library: lands(3, 'Murder') } });
    s = run(s, 2);
    expect(has(s, /Bob casts Murder/), tail(s)).toBe(false);
    expect(has(s, /Hill Giant is destroyed/), tail(s)).toBe(false);
    expect(has(s, /Chandra, Torch of Defiance deals 2 damage to Alice/), tail(s)).toBe(true);
  });
  it('Murder exiled with Alice\'s Colossal Dreadmaw (too big for the -3) across is cast on the Dreadmaw', () => {
    let s = sc({ p1: { battlefield: ['Colossal Dreadmaw', ...lands(6, 'Forest')] }, p2: { battlefield: [chandra as never, 'Hill Giant', ...lands(3, 'Swamp'), 'Mountain'], library: lands(3, 'Murder') } });
    s = run(s, 2);
    expect(has(s, /Murder resolves: Colossal Dreadmaw is destroyed/), tail(s)).toBe(true);
  });
  it('the +1 goes before Hill Giant from the hand, so the exiled Ravenous Chupacabra can be cast', () => {
    let s = sc({ p1: { battlefield: lands(3, 'Plains') }, p2: { hand: ['Hill Giant'], battlefield: [chandra as never, 'Swamp', 'Swamp', 'Mountain', 'Mountain'], library: lands(3, 'Ravenous Chupacabra') } });
    s = run(s, 2);
    expect(has(s, /Bob casts Ravenous Chupacabra from exile/), tail(s)).toBe(true);
    expect(has(s, /can't cast Ravenous Chupacabra/), tail(s)).toBe(false);
  });
  it('a land exiled by the +1: Chandra deals 2 damage and Hill Giant is still cast', () => {
    let s = sc({ p1: { battlefield: lands(3, 'Plains') }, p2: { hand: ['Hill Giant'], battlefield: [chandra as never, 'Swamp', 'Swamp', 'Mountain', 'Mountain'], library: lands(3, 'Swamp') } });
    s = run(s, 2);
    expect(has(s, /Chandra, Torch of Defiance deals 2 damage to Alice/), tail(s)).toBe(true);
    expect(has(s, /Bob casts Hill Giant/), tail(s)).toBe(true);
  });
  it('with a creature to kill, Chandra\'s -3 is chosen and Hill Giant is cast as usual', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel', ...lands(5, 'Plains')] }, p2: { hand: ['Hill Giant'], battlefield: [chandra as never, 'Swamp', 'Swamp', 'Mountain', 'Mountain'], library: lands(3, 'Swamp') } });
    s = run(s, 2);
    expect(has(s, /Bob casts Hill Giant/), tail(s)).toBe(true);
  });
});

describe('10-64: two draw spells and a full hand', () => {
  it('Night\'s Whisper and Sign in Blood with seven cards and four lands: no Gray Merchant is discarded', () => {
    const hand = ["Night's Whisper", 'Sign in Blood', 'Gray Merchant of Asphodel', 'Gray Merchant of Asphodel', 'Gray Merchant of Asphodel', 'Gray Merchant of Asphodel', 'Swamp'];
    let s = sc({ p1: { battlefield: lands(2, 'Plains') }, p2: { hand, battlefield: lands(3, 'Swamp'), library: lands(10, 'Gray Merchant of Asphodel') } });
    s = run(s, 2);
    expect(has(s, /Bob discards Gray Merchant of Asphodel to hand size/), tail(s)).toBe(false);
  });
});

describe('10-64: a hand of draw spells and lands', () => {
  it('Sign in Blood is cast when only lands and other draw spells would be discarded', () => {
    const hand = ['Sign in Blood', 'Sign in Blood', "Night's Whisper", "Night's Whisper", 'Swamp', 'Swamp', 'Swamp'];
    let s = sc({ p1: { battlefield: lands(2, 'Plains') }, p2: { hand, battlefield: lands(4, 'Swamp'), library: lands(10, 'Swamp') } });
    s = run(s, 2);
    expect(has(s, /Bob casts (Sign in Blood|Night's Whisper)/), tail(s)).toBe(true);
  });
});

describe('10-64: behind on board and short of green mana', () => {
  const T = (n: string) => ({ name: n, tapped: true }) as never;
  it('at 12 life against 12 power, Murder goes on the Craw Wurm before Night\'s Whisper digs for a land', () => {
    let s = sc({ p1: { battlefield: ['Thragtusk', 'Craw Wurm', 'Llanowar Elves', ...lands(6, 'Forest')] }, p2: { hand: ['Murder', "Night's Whisper", 'Llanowar Elves', 'Eternal Witness', 'Thragtusk', 'Kitchen Finks', 'Garruk, Primal Hunter'], battlefield: [T('Swamp'), T('Swamp'), T('Swamp'), T('Forest')], library: lands(6, 'Courser of Kruphix') } });
    s.players[1]!.life = 12;
    s = run(s, 2);
    expect(target(s, 'Murder'), tail(s)).toMatch(/^(Craw Wurm|Thragtusk)/);
    expect(has(s, /Bob discards Murder/), tail(s)).toBe(false);
  });
  it('at the cleanup discard, the green cards it has too few Forests for go before Murder', () => {
    const hand = ['Murder', 'Eternal Witness', 'Eternal Witness', 'Garruk, Primal Hunter', 'Garruk, Primal Hunter', 'Courser of Kruphix', 'Courser of Kruphix', 'Kitchen Finks'];
    let s = sc({ p1: { battlefield: lands(3, 'Plains') }, p2: { hand, battlefield: [...lands(3, 'Swamp'), 'Forest'], library: lands(6, 'Courser of Kruphix') } });
    s = run(s, 2);
    expect(has(s, /Bob discards .* to hand size/), tail(s)).toBe(true);
    expect(has(s, /Bob discards Murder to hand size/), tail(s)).toBe(false);
  });
});
