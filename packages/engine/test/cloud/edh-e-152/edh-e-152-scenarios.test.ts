/**
 * edh-e-152 (Commander group E, round edh-e-152): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 106.7, 605.1a, 601.2f   "This spell costs {1} less to cast for each land your opponents control that could produce {C}." (Obsidian Charmaw)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import type { ObjectId } from '../../../src/index';
import { card, cast, full, resolveAll } from '../cmd3/helpers';

const tappedPlains = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.tapped && s.objects[id]!.defId === 'Plains').length;

describe('CR 106.7, 605.1a, 601.2f: "for each land your opponents control that could produce {C}"', () => {
  const RUSH = card('Test Colorless Rush', 'Instant', 'This spell costs {1} less to cast for each land your opponents control that could produce {C}.\nYou gain 1 life.', undefined, '{3}');
  const WASTE = card('Test Waste', 'Land', '{T}: Add {C}.');
  const DUO = card('Test Duo', 'Land', '{T}: Add {C} or {G}.');
  const BOG = card('Test Bog', 'Land', '{T}: Add {B}.');
  const PRISM = card('Test Prism', 'Land', '{T}: Add one mana of any color.');
  // review (Opus): a land whose {C} sits inside an `if` (Urza's Tower shape) could produce {C} too; and one whose mana line the engine cannot read is not counted by a static cost reduction
  const TOWER = card('Test Tower', 'Land', "{T}: Add {C}. If you control a land named Test Mine, add {C}{C}{C} instead.");
  const defs = [RUSH, WASTE, DUO, BOG, PRISM, TOWER];
  const PLAINS = ['Plains', 'Plains', 'Plains'];
  const game = (p1: string[], p2: string[]): GameState => scenario(['Plains'], { p1: { hand: ['Test Colorless Rush'], battlefield: [...PLAINS, ...p1] }, p2: { battlefield: p2 }, defs });
  it('is full', () => expect(full(RUSH)).toBe(true));
  it('two opponent lands that could make {C} (a Waste and a land of {C} or {G}) take {2} off: one mana is paid', () => {
    const s = resolveAll(cast(game([], ['Test Waste', 'Test Duo', 'Test Bog', 'Test Prism']), 'Test Colorless Rush'));
    expect(tappedPlains(s)).toBe(1);
  });
  it('a land with a conditional {C} line (Tower shape) counts', () => {
    expect(full(TOWER)).toBe(true);
    expect(tappedPlains(resolveAll(cast(game([], ['Test Tower', 'Test Waste', 'Test Bog']), 'Test Colorless Rush')))).toBe(1);
  });
  it('negatives: lands that only make colors, or your own Waste, take nothing off ({3} is paid)', () => {
    expect(tappedPlains(resolveAll(cast(game([], ['Test Bog', 'Test Prism']), 'Test Colorless Rush')))).toBe(3);
    expect(tappedPlains(resolveAll(cast(game(['Test Waste'], ['Test Bog']), 'Test Colorless Rush')))).toBe(3);
  });
});

describe('CR 614.1c, 608.2c, 107.3: "If its mana cost contains {X}, it enters with a number of +1/+1 counters on it equal to ..."', () => {
  const TIDE = card('Test Tide Saga', 'Sorcery', 'You may put a creature card from your hand onto the battlefield. If its mana cost contains {X}, it enters with a number of +1/+1 counters on it equal to the number of lands you control.');
  const XCREA = card('Test X Hatchling', 'Creature — Hydra', '', ['0', '0'], '{X}{G}');
  const PLAIN = card('Test Plain Brute', 'Creature — Ogre', '', ['2', '2'], '{2}{G}');
  const defs = [TIDE, XCREA, PLAIN];
  const withCard = (name: string): GameState => {
    const s0 = scenario(['Plains'], { p1: { hand: ['Test Tide Saga', name], battlefield: ['Plains', 'Plains', 'Plains'] }, defs });
    return resolveAll(cast(s0, 'Test Tide Saga'), { yes: true, objects: [find(s0, name, 'hand')] });
  };
  it('is full', () => expect(full(TIDE)).toBe(true));
  it('a card with {X} in its mana cost enters with a counter for each land (the three lands, the cast saga is not a land)', () => {
    const s = withCard('Test X Hatchling');
    const id = s.zones.battlefield.find((i) => s.objects[i]!.defId === 'Test X Hatchling');
    expect(id).toBeDefined();
    expect(s.objects[id!]!.counters['+1/+1']).toBe(3);
  });
  it('negative: a card without {X} in its mana cost enters with no counters', () => {
    const s = withCard('Test Plain Brute');
    const id = s.zones.battlefield.find((i) => s.objects[i]!.defId === 'Test Plain Brute');
    expect(id).toBeDefined();
    expect(s.objects[id!]!.counters['+1/+1'] ?? 0).toBe(0);
  });
});

describe('CR 115.1, 608.2c, 701.14a, 207.2c: "... put a +1/+1 counter on the chosen creature you control. Then the chosen creatures fight each other."', () => {
  const DUEL = card('Test Duel', 'Instant', "Choose target creature you control and target creature you don't control. If you control three or more creatures with different powers, put a +1/+1 counter on the chosen creature you control. Then the chosen creatures fight each other.");
  const ONE = card('Test One', 'Creature — Bear', '', ['1', '5']);
  const TWO = card('Test Two', 'Creature — Bear', '', ['2', '5']);
  const THREE = card('Test Three', 'Creature — Bear', '', ['3', '5']);
  const FOE = card('Test Foe', 'Creature — Ogre', '', ['2', '6']);
  const defs = [DUEL, ONE, TWO, THREE, FOE];
  const play = (mine: string[]): GameState => {
    const s0 = scenario([], { p1: { hand: ['Test Duel'], battlefield: mine }, p2: { battlefield: ['Test Foe'] }, defs });
    const t0 = { kind: 'object' as const, id: find(s0, mine[0]!, 'battlefield') };
    const t1 = { kind: 'object' as const, id: find(s0, 'Test Foe', 'battlefield', 'p2') };
    // each announced target is its own decision (CR 601.2c): answer them in order
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Duel', 'hand') });
    for (const t of [t0, t1]) if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [t] });
    return resolveAll(s);
  };
  it('is full', () => expect(full(DUEL)).toBe(true));
  it('three different powers: the creature you chose gets the counter, then the two fight (power 1+1 = 2 damage to the Foe, 2 to your creature)', () => {
    const s = play(['Test One', 'Test Two', 'Test Three']);
    const mine = find(s, 'Test One', 'battlefield');
    expect(s.objects[mine]!.counters['+1/+1']).toBe(1);
    expect(s.objects[find(s, 'Test Foe', 'battlefield', 'p2')]!.damage).toBe(2);
    expect(s.objects[mine]!.damage).toBe(2);
  });
  it('negative: only two different powers (a creature of power 1 twice) gives no counter, the fight still happens', () => {
    const s = play(['Test One', 'Test One', 'Test Two']);
    const mine = find(s, 'Test One', 'battlefield');
    expect(s.objects[mine]!.counters['+1/+1'] ?? 0).toBe(0);
    expect(s.objects[find(s, 'Test Foe', 'battlefield', 'p2')]!.damage).toBe(1);
  });
});

describe('CR 115.1, 115.3, 601.2c, 702.33c: "Choose target creature, then choose another target creature for each time ~ was kicked. Put X +1/+1 counters on each of them."', () => {
  const GROW = card('Test Grow', 'Instant', 'Multikicker {1}\nChoose target creature, then choose another target creature for each time this spell was kicked. Put X +1/+1 counters on each of them.', undefined, '{X}');
  const CUB = card('Test Cub', 'Creature — Bear', '', ['1', '1']);
  const defs = [GROW, CUB];
  const board = (): GameState => scenario([], { defs, p1: { hand: ['Test Grow'], battlefield: [...Array(6).fill('Plains'), 'Test Cub', 'Test Cub', 'Test Cub'] as string[] } });
  const cubs = (s: GameState): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Cub');
  function announce(s0: GameState, kicks: number, x: number): GameState {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Grow', 'hand', 'p1') });
    const numbers = [kicks, x];
    for (let g = 0; g < 5 && s.pending?.kind === 'chooseNumber'; g++) s = answer(s, { kind: 'chooseNumber', n: numbers.shift()! });
    return s;
  }
  function castGrow(s0: GameState, kicks: number, x: number, picks: ObjectId[][]): GameState {
    let s = announce(s0, kicks, x);
    const queue = [...picks];
    for (let g = 0; g < 30 && s.pending && s.pending.kind !== 'priority'; g++) {
      const d = s.pending;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (queue.shift() ?? []).map((id) => ({ kind: 'object' as const, id })) });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return resolveAll(s);
  }
  it('the card is fully automated', () => expect(full(GROW)).toBe(true));
  it('kicked twice: three different creatures each get X counters', () => {
    const s0 = board();
    const [a, b, c] = cubs(s0);
    const s = castGrow(s0, 2, 2, [[a!], [b!, c!]]);
    for (const id of [a!, b!, c!]) expect(s.objects[id]!.counters['+1/+1']).toBe(2);
  });
  it('not kicked: only the first creature gets counters', () => {
    const s0 = board();
    const [a, b] = cubs(s0);
    const s = castGrow(s0, 0, 3, [[a!]]);
    expect(s.objects[a!]!.counters['+1/+1']).toBe(3);
    expect(s.objects[b!]!.counters['+1/+1'] ?? 0).toBe(0);
  });
  it('negative: the first creature cannot be chosen again for the others (CR 115.3)', () => {
    const s0 = board();
    const [a] = cubs(s0);
    let s = announce(s0, 1, 1);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: a! }] });
    expect(() => answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: a! }] })).toThrow();
  });
});
