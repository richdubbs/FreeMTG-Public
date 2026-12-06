/**
 * Commander worker K=2, round edh-k-27: the round's card played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Alice (p1) is the active player of turn 1, Bob (p2) the other player. CR cites are from memory: unverified.
 *
 *   CR 406.1, 601.2, 118.9, 608.2c-d, 401.4   "Exile cards from the top of your library until you exile two nonland cards with mana value 4 or less. You may cast one of those two cards without
 *   paying its mana cost. Put one of them into your hand. Then put the other cards exiled this way on the bottom of your library in a random order." (Invasion of Alara; Scryfall rulings 2023-04-14)
 *   CR 604.3, 113.6                   "~ is all colors." on a sorcery (Awaken the Maelstrom): a characteristic-defining ability works on the stack
 *   CR 608.2d, 601.2d, 122.1          "Distribute three +1/+1 counters among one, two, or three creatures you control."
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { answer, card, cast, full, scenario } from '../r3-cost/support';
import { pass } from '../../m3/scenario';

const DIG = card('Test Dig Enchant', 'Enchantment', 'When ~ enters, exile cards from the top of your library until you exile two nonland cards with mana value 4 or less. You may cast one of those two cards without paying its mana cost. Put one of them into your hand. Then put the other cards exiled this way on the bottom of your library in a random order.');
const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 2 damage to each opponent.', '{0}');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const BIG = card('Test Big Drake', 'Creature — Drake', '', '{6}', ['6', '6']);
const SWAMP = card('Test Swamp', 'Basic Land — Swamp', '');
const defs = [DIG, ZAP, BEAR, BIG, SWAMP];
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
const names = (s: GameState, ids: string[]): string[] => ids.map((id) => s.defs[s.objects[id]!.defId]!.name);
const exiled = (s: GameState): string[] => names(s, s.zones.exile).sort();
const hand = (s: GameState): string[] => names(s, s.zones.hand.p1!).sort();
const library = (s: GameState): string[] => names(s, s.zones.library.p1!);

/** Cast the enchantment and resolve its trigger; `castName` is the card Alice casts free (null: none), `keep` the card she puts into her hand when she has the choice. */
function play(library: string[], castName: string | null, keep: string): GameState {
  const s0 = scenario([], { p1: { hand: ['Test Dig Enchant'], library }, p2: {}, defs } as never);
  let s = cast(s0, 'Test Dig Enchant', {});
  for (let i = 0; i < 40; i++) {
    const p = s.pending;
    if (p === undefined || p === null) break;
    if (p.kind === 'chooseObjects') {
      const pool = (p as unknown as { options: string[] }).options;
      const wanted = /cast/i.test(String((p as unknown as { prompt?: string }).prompt)) ? castName : keep;
      const pick = wanted === null ? [] : pool.filter((id) => s.defs[s.objects[id]!.defId]!.name === wanted).slice(0, 1);
      s = answer(s, { kind: 'chooseObjects', ids: pick });
    } else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: castName !== null });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
    else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return s;
}
const LIB = ['Test Swamp', 'Test Bear', 'Test Big Drake', 'Test Zap'];

describe('Invasion of Alara: "exile cards until you exile two nonland cards with mana value 4 or less ... cast one ... put one into your hand ... the other cards on the bottom" (CR 406.1, 601.2, 118.9, 608.2c)', () => {
  it('is automated', () => expect(full(DIG)).toBe(true));
  it('cast one free (it resolves), the other goes to the hand, the land and the too-big card go to the bottom of the library', () => {
    const s = play(LIB, 'Test Zap', 'Test Bear');
    expect(life(s, 'p2')).toBe(18);
    expect(hand(s)).toEqual(['Test Bear']);
    expect(exiled(s)).toEqual([]);
    expect(library(s).slice(-2).sort()).toEqual(['Test Big Drake', 'Test Swamp']);
  });
  it('not casting either: the one chosen goes to the hand, the other stays in exile (it is not put on the bottom)', () => {
    const s = play(LIB, null, 'Test Bear');
    expect(life(s, 'p2')).toBe(20);
    expect(hand(s)).toEqual(['Test Bear']);
    expect(exiled(s)).toEqual(['Test Zap']);
    expect(library(s).slice(-2).sort()).toEqual(['Test Big Drake', 'Test Swamp']);
    expect(library(s)).not.toContain('Test Zap');
  });
  it('negative: the card of mana value 6 is not one of the two (it is exiled on the way and goes to the bottom, never to the hand)', () => {
    const s = play(['Test Big Drake', ...LIB], null, 'Test Zap');
    expect(hand(s)).toEqual(['Test Zap']);
    expect(exiled(s)).toEqual(['Test Bear']);
    expect(library(s).slice(-3).sort()).toEqual(['Test Big Drake', 'Test Big Drake', 'Test Swamp']);
  });
  it('only one nonland card in the library: it may be cast, or else it goes to the hand', () => {
    const s = play(['Test Swamp', 'Test Bear'], null, 'Test Bear');
    expect(hand(s)).toEqual(['Test Bear']);
    expect(exiled(s)).toEqual([]);
  });
});

const MAELSTROM = card('Test Maelstrom', 'Sorcery', 'Test Maelstrom is all colors.\nDistribute three +1/+1 counters among one, two, or three creatures you control.');
const defs2 = [MAELSTROM, BEAR, BIG];
describe('Awaken the Maelstrom: "~ is all colors" on the stack and "distribute three +1/+1 counters among one, two, or three creatures" (CR 604.3, 608.2d, 601.2d)', () => {
  it('is automated', () => expect(full(MAELSTROM)).toBe(true));
  it('the spell on the stack is all five colors', () => {
    const s0 = scenario([], { p1: { hand: ['Test Maelstrom'], battlefield: ['Test Bear'] }, p2: {}, defs: defs2 } as never);
    const s = cast(s0, 'Test Maelstrom', {});
    const id = s.zones.stack[0]!;
    expect([...getChars(s, id).colors].sort()).toEqual(['B', 'G', 'R', 'U', 'W']);
  });
  it('three counters on one creature of yours, or divided between two, never more than three creatures', () => {
    const s0 = scenario([], { p1: { hand: ['Test Maelstrom'], battlefield: ['Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Bear'] }, defs: defs2 } as never);
    let s = cast(s0, 'Test Maelstrom', {});
    for (let i = 0; i < 20 && s.pending !== null && s.pending !== undefined; i++) {
      const p = s.pending as unknown as { kind: string; options?: string[]; items?: { id: string }[]; targets?: { id: string }[]; total?: number };
      if (p.kind === 'chooseObjects') { const mine = p.options!.filter((id) => s.objects[id]!.controller === 'p1'); s = answer(s, { kind: 'chooseObjects', ids: mine.slice(0, 2) }); }
      else if (p.kind === 'chooseDivision') s = answer(s, { kind: 'chooseDivision', amounts: [2, 1] } as never);
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
      else break;
    }
    const counters = s.zones.battlefield.map((id) => ({ c: s.objects[id]!.controller, n: s.objects[id]!.counters['+1/+1'] ?? 0 }));
    expect(counters.filter((x) => x.c === 'p1').map((x) => x.n).sort()).toEqual([1, 2]);
    expect(counters.filter((x) => x.c === 'p2').map((x) => x.n)).toEqual([0]);
  });
});
