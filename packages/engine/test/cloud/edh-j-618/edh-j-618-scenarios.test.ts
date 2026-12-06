/**
 * edh-j-618: the round's pieces played through the engine with synthetic cards (invented names, design 6.10). CR cites from memory, unverified.
 *   CR 706.2, 607.2a, 608.2c   "At the beginning of your upkeep, exile the top four cards of your library, then roll a d20.
 *                               1-9 | You may put a land card from among those cards onto the battlefield.
 *                               10-19 | Create a 2/2 green Wolf creature token, then put a +1/+1 counter on it for each creature card among those cards.
 *                               20 | Put all permanent cards exiled with this enchantment onto the battlefield, then sacrifice it." (Journey to the Lost City)
 * The die is the state's seeded generator: each test reads the result from the game's log and checks what THAT result does, over many seeds, so every row is played.
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState } from '../../../src/index';
import { advanceTo, answer, findAll, pass, put, scenario } from '../../m3/scenario';
import { card, drive, full } from '../r3-cost/support';

const JOURNEY = card('Test Lost Trek', 'Enchantment', 'At the beginning of your upkeep, exile the top four cards of your library, then roll a d20.\n1-9 | You may put a land card from among those cards onto the battlefield.\n10-19 | Create a 2/2 green Wolf creature token, then put a +1/+1 counter on it for each creature card among those cards.\n20 | Put all permanent cards exiled with this enchantment onto the battlefield, then sacrifice it.');
const FOREST = card('Test Trek Meadow', 'Basic Land — Forest', '');
const BEAR = card('Test Trek Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const OGRE = card('Test Trek Ogre', 'Creature — Ogre', '', '{0}', ['3', '3']);
const ROCK = card('Test Trek Rock', 'Artifact', '');
const BOLT = card('Test Trek Bolt', 'Instant', 'Test Trek Bolt deals 1 damage to any target.');
const BYSTANDER = card('Test Trek Bystander', 'Artifact', '');
const NAMES = ['Test Trek Meadow', 'Test Trek Bear', 'Test Trek Ogre', 'Test Trek Bolt'];

const rolled = (s: GameState): number[] => s.log.flatMap((l) => { const m = /rolls a d\d+: (\d+)\./.exec(l.text); return m ? [Number(m[1])] : []; });
const SEEDS = Array.from({ length: 80 }, (_, i) => `j${i}`);

function board(seed: string): GameState {
  const s = scenario([], { seed, defs: [JOURNEY, FOREST, BEAR, OGRE, ROCK, BOLT, BYSTANDER], p1: { battlefield: ['Test Lost Trek'], library: [...NAMES, 'Test Trek Rock', 'Test Trek Rock'] } });
  put(s, 'p1', 'exile', 'Test Trek Bystander');
  return s;
}
/** Plays the upkeep trigger; the land choice picks the first option offered (the land). */
function upkeep(s0: GameState): GameState {
  let s = advanceTo(s0, 3, 'upkeep');
  for (let i = 0; i < 30 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0 || s.turn.step === 'upkeep'); i++) {
    if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: s.pending.options.slice(0, 1) });
    else if (s.pending && s.pending.kind !== 'priority') s = drive(s, { yes: [true] });
    else if (s.zones.stack.length > 0 || s.turn.step === 'upkeep') s = pass(s);
    else break;
  }
  return s;
}
const bySeed = (lo: number, hi: number): GameState[] => SEEDS.map((seed) => upkeep(board(seed))).filter((s) => rolled(s).length === 1 && rolled(s)[0]! >= lo && rolled(s)[0]! <= hi);

describe('Journey to the Lost City: the die-roll table over the four cards exiled with it', () => {
  it('the card is automated', () => expect(full(JOURNEY), JSON.stringify(JOURNEY.automation)).toBe(true));
  it('1-9: you may put the land card among the four onto the battlefield; the others stay in exile and the enchantment stays', () => {
    const runs = bySeed(1, 9);
    expect(runs.length).toBeGreaterThan(5);
    for (const s of runs) {
      expect(findAll(s, 'Test Trek Meadow', 'battlefield', 'p1').length).toBe(1);
      for (const n of ['Test Trek Bear', 'Test Trek Ogre', 'Test Trek Bolt']) expect(findAll(s, n, 'exile', 'p1').length, n).toBe(1);
      expect(findAll(s, 'Test Lost Trek', 'battlefield', 'p1').length).toBe(1);
      expect(s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token').length).toBe(0);
    }
  });
  it('10-19: a Wolf with a +1/+1 counter for each creature card among the four (two here); no card leaves exile', () => {
    const runs = bySeed(10, 19);
    expect(runs.length).toBeGreaterThan(5);
    for (const s of runs) {
      const wolves = s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token');
      expect(wolves.length).toBe(1);
      const c = getChars(s, wolves[0]!)!;
      expect([Number(c.power), Number(c.toughness)]).toEqual([4, 4]);
      for (const n of NAMES) expect(findAll(s, n, 'exile', 'p1').length, n).toBe(1);
      expect(findAll(s, 'Test Lost Trek', 'battlefield', 'p1').length).toBe(1);
    }
  });
  it('20: every permanent card exiled with it (not the instant, not a card exiled by something else) goes onto the battlefield and it is sacrificed', () => {
    const runs = bySeed(20, 20);
    expect(runs.length).toBeGreaterThan(0);
    for (const s of runs) {
      for (const n of ['Test Trek Meadow', 'Test Trek Bear', 'Test Trek Ogre']) expect(findAll(s, n, 'battlefield', 'p1').length, n).toBe(1);
      expect(findAll(s, 'Test Trek Bolt', 'exile', 'p1').length).toBe(1);
      expect(findAll(s, 'Test Trek Bystander', 'exile', 'p1').length).toBe(1);
      expect(findAll(s, 'Test Lost Trek', 'battlefield', 'p1').length).toBe(0);
      expect(findAll(s, 'Test Lost Trek', 'graveyard', 'p1').length).toBe(1);
    }
  });
  it('not on an opponent\'s upkeep: nothing is exiled', () => {
    const s = advanceTo(board('j0'), 2, 'upkeep');
    expect(s.zones.stack.length).toBe(0);
    expect(findAll(s, 'Test Trek Meadow', 'library', 'p1').length).toBe(1);
  });
});
