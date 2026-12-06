/**
 * Round edh-j-356: the behaviour it added, played through the engine with synthetic cards (invented names, the printed wordings), compiled by the game's default
 * compiler, in four-player games.
 *
 *   CR 603.2, 601.2h, 602.2b, 106.3   Vazi, Keen Negotiator: "Whenever an opponent casts a spell or activates an ability, if mana from a Treasure was spent to cast it or
 *                                     activate it, put a +1/+1 counter on target creature, then draw a card." (cites from memory, unverified)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, find, mpScenario } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';
import { activate, bfOf, powerOf, run } from '../edh-j-303/helpers';

const VAZI = card('Vazu, Brisk Haggler', 'Legendary Creature — Human Advisor', 'Haste\n{T}: Target opponent creates X Treasure tokens, where X is the number of Treasure tokens you created this turn.\nWhenever an opponent casts a spell or activates an ability, if mana from a Treasure was spent to cast it or activate it, put a +1/+1 counter on target creature, then draw a card.', ['2', '2']);
const COIN = card('Lucky Testcoin', 'Artifact — Treasure', '{T}, Sacrifice this artifact: Add one mana of any color.');
const CUB = card('Testcub', 'Creature — Bear', '', ['1', '1'], '{1}');
const PUMP = card('Test Fountain', 'Artifact', '{1}: You gain 1 life.');
const BEAR = card('Plain Bear', 'Creature — Bear', '', ['2', '2']);

describe('CR 603.2, 601.2h, 602.2b, 106.3: Vazi, Keen Negotiator ("casts a spell or activates an ability, if mana from a Treasure was spent to cast it or activate it")', () => {
  it('compiles full', () => expect(full(VAZI)).toBe(true));
  // p2 is the active player (an opponent of p1, the controller of the creature)
  const start = (): GameState => mpScenario({
    options: { startingPlayer: 'p2' }, cards: ['Swamp'], defs: [VAZI, COIN, CUB, PUMP, BEAR],
    zones: {
      p1: { battlefield: ['Vazu, Brisk Haggler', 'Plain Bear', 'Lucky Testcoin', 'Swamp', 'Swamp'], hand: ['Testcub'] },
      p2: { battlefield: ['Lucky Testcoin', 'Swamp', 'Swamp', 'Test Fountain'], hand: ['Testcub'] },
    },
  });
  const counters = (s: GameState, id: string): number => powerOf(s, id) - 2;
  const handSize = (s: GameState, p: string): number => s.zones.hand[p]!.length;

  it('an opponent casts a spell with Treasure mana: a +1/+1 counter on the target and its controller draws', () => {
    let s = start();
    const bear = bfOf(s, BEAR.id, 'p1')[0]!;
    const coin = bfOf(s, COIN.id, 'p2')[0]!;
    const before = handSize(s, 'p1');
    s = run(activate(s, coin, /Sacrifice/i, 'p2'), { color: 'B' });
    s = run(act(s, { type: 'cast', player: 'p2', card: find(s, 'Testcub', 'hand', 'p2') }), { targets: [bear] });
    expect(counters(s, bear)).toBe(1);
    expect(handSize(s, 'p1')).toBe(before + 1);
  });

  it('an opponent casts a spell with lands only: no trigger (CR 603.4)', () => {
    let s = start();
    const bear = bfOf(s, BEAR.id, 'p1')[0]!;
    const before = handSize(s, 'p1');
    s = run(act(s, { type: 'cast', player: 'p2', card: find(s, 'Testcub', 'hand', 'p2') }), { targets: [bear] });
    expect(counters(s, bear)).toBe(0);
    expect(handSize(s, 'p1')).toBe(before);
  });

  it('an opponent activates an ability paid with Treasure mana: the trigger happens too', () => {
    let s = start();
    const bear = bfOf(s, BEAR.id, 'p1')[0]!;
    const coin = bfOf(s, COIN.id, 'p2')[0]!;
    const fountain = bfOf(s, PUMP.id, 'p2')[0]!;
    const before = handSize(s, 'p1');
    s = run(activate(s, coin, /Sacrifice/i, 'p2'), { color: 'B' });
    s = run(activate(s, fountain, /^\{1\}: You gain/i, 'p2'), { targets: [bear] });
    expect(counters(s, bear)).toBe(1);
    expect(handSize(s, 'p1')).toBe(before + 1);
  });

  it('an opponent activates an ability paid with lands: no trigger', () => {
    let s = start();
    const bear = bfOf(s, BEAR.id, 'p1')[0]!;
    const fountain = bfOf(s, PUMP.id, 'p2')[0]!;
    s = run(activate(s, fountain, /^\{1\}: You gain/i, 'p2'), { targets: [bear] });
    expect(counters(s, bear)).toBe(0);
  });

  // a mana ability is an activation too (CR 605.1a): a Signet's {1} paid with a Treasure's mana is mana from a Treasure spent to activate it
  const SIGNET = card('Test Signet', 'Artifact', '{1}, {T}: Add {B}{B}.');
  const startSig = (): GameState => mpScenario({
    options: { startingPlayer: 'p2' }, cards: ['Swamp'], defs: [VAZI, COIN, CUB, PUMP, BEAR, SIGNET],
    zones: {
      p1: { battlefield: ['Vazu, Brisk Haggler', 'Plain Bear', 'Swamp'] },
      p2: { battlefield: ['Lucky Testcoin', 'Test Signet', 'Swamp'] },
    },
  });
  it('an opponent activates a Signet (a mana ability) paying its {1} with Treasure mana: the trigger happens', () => {
    let s = startSig();
    const bear = bfOf(s, BEAR.id, 'p1')[0]!;
    const coin = bfOf(s, COIN.id, 'p2')[0]!;
    const signet = bfOf(s, SIGNET.id, 'p2')[0]!;
    const before = handSize(s, 'p1');
    s = run(activate(s, coin, /Sacrifice/i, 'p2'), { color: 'B' });
    s = run(activate(s, signet, /Add \{B\}\{B\}/i, 'p2'), { targets: [bear] });
    expect(counters(s, bear)).toBe(1);
    expect(handSize(s, 'p1')).toBe(before + 1);
  });
  it('an opponent activates a Signet paying its {1} with a land: no trigger', () => {
    let s = startSig();
    const bear = bfOf(s, BEAR.id, 'p1')[0]!;
    const signet = bfOf(s, SIGNET.id, 'p2')[0]!;
    s = run(activate(s, signet, /Add \{B\}\{B\}/i, 'p2'), { targets: [bear] });
    expect(counters(s, bear)).toBe(0);
  });
});

const DIG = card('Test Delve', 'Sorcery', "Look at the top six cards of your library. You may reveal a creature card from among them and put it into your hand. If it's legendary, you gain 3 life. Put the rest on the bottom of your library in a random order.", undefined, '{1}');
const KING = card('Testking', 'Legendary Creature — Human', '', ['2', '2'], '{2}');
const PAWN = card('Testpawn', 'Creature — Human', '', ['1', '1'], '{1}');

describe('CR 608.2c, 701.20a: a creature revealed from among the top cards and put into the hand, then "If it\'s legendary, you gain 3 life" (Ellywick Tumblestrum)', () => {
  it('compiles full', () => expect(full(DIG)).toBe(true));
  const start = (top: string): GameState => mpScenario({
    cards: ['Swamp'], defs: [DIG, KING, PAWN],
    zones: { p1: { hand: ['Test Delve'], battlefield: ['Swamp', 'Swamp'], library: ['Swamp', top, 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'] } },
  });
  const cast = (s: GameState, pick: string | null): GameState => {
    return run(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Delve', 'hand', 'p1') }), { objects: (o, _p, st) => o.filter((id) => st.defs[st.objects[id]!.defId]?.name === pick).slice(0, 1) });
  };
  it('a legendary creature taken: it is in the hand and 3 life is gained', () => {
    const s0 = start('Testking');
    const life0 = s0.players.find((p) => p.id === 'p1')!.life;
    expect(s0.zones.hand['p1']!.some((id) => s0.objects[id]!.defId === KING.id)).toBe(false);
    const s = cast(s0, 'Testking');
    expect(s.zones.hand['p1']!.some((id) => s.objects[id]!.defId === KING.id)).toBe(true);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(life0 + 3);
  });
  it('a nonlegendary creature taken: no life is gained', () => {
    const s0 = start('Testpawn');
    const life0 = s0.players.find((p) => p.id === 'p1')!.life;
    expect(s0.zones.hand['p1']!.some((id) => s0.objects[id]!.defId === PAWN.id)).toBe(false);
    const s = cast(s0, 'Testpawn');
    expect(s.zones.hand['p1']!.some((id) => s.objects[id]!.defId === PAWN.id)).toBe(true);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(life0);
  });
});

const BANNER = card('Test Banner', 'Artifact', "Creatures you control have trample and get +2/+2 for each differently named dungeon you've completed.");

describe('CR 309.7, 201.2, 613.4c: "+2/+2 for each differently named dungeon you\'ve completed" (Ellywick Tumblestrum\'s emblem)', () => {
  it('compiles full', () => expect(full(BANNER)).toBe(true));
  const at = (done: Record<string, string[]> | undefined): GameState => {
    const s = structuredClone(mpScenario({ defs: [BANNER, BEAR], zones: { p1: { battlefield: ['Test Banner', 'Plain Bear'] }, p2: { battlefield: ['Plain Bear'] } } }));
    if (done !== undefined) s.designations.completedDungeons = done;
    return s;
  };
  it('none completed: no bonus; two different dungeons: +4/+4 for your creatures only; a dungeon completed twice counts once', () => {
    const s0 = at(undefined);
    expect(powerOf(s0, bfOf(s0, BEAR.id, 'p1')[0]!)).toBe(2);
    const s1 = at({ p1: ['Lost Mine of Phandelver', 'Tomb of Annihilation'] });
    expect(powerOf(s1, bfOf(s1, BEAR.id, 'p1')[0]!)).toBe(6);
    expect(powerOf(s1, bfOf(s1, BEAR.id, 'p2')[0]!)).toBe(2);
    const s2 = at({ p1: ['Lost Mine of Phandelver', 'Lost Mine of Phandelver'] });
    expect(powerOf(s2, bfOf(s2, BEAR.id, 'p1')[0]!)).toBe(4);
    const s3 = at({ p2: ['Lost Mine of Phandelver', 'Tomb of Annihilation'] }); // an opponent's dungeons are not yours
    expect(powerOf(s3, bfOf(s3, BEAR.id, 'p1')[0]!)).toBe(2);
  });
});
