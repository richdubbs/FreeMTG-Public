/**
 * The computer and counterspells (CR 701.6; cites from memory, unverified):
 *  - it keeps mana open for a counterspell only when its lands can pay for it, colors included (CR 601.2g-h): with no blue source, Counterspell in hand
 *    does not hold back its creature;
 *  - it lets a land-search spell through and counters a big threat;
 *  - it pays a Mana Leak's {3} when it can (CR 118.12a);
 *  - it never counters its own spell, and answers a counter of its spell with its own.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** p2 (Bob) is the computer. */
function sc(cards: string[], opts: Parameters<typeof scenario>[1]): S { const s = scenario(cards, opts); s.players[1]!.stops = { ...AI_STOPS }; return s as S; }
/** Alice casts, paying automatically, aiming at the target `tgt` gives. */
function cast(s: S, name: string, tgt?: (s: S) => unknown): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') s = ans(s, s.pending.kind === 'chooseTargets' && tgt ? tgt(s) : { kind: 'payCost', auto: true });
  return s;
}
function bot(s: S, n: number): S { for (let i = 0; i < n && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); } return s; }
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds. */
function run(s: S, until: (s: S) => boolean): S {
  for (let g = 0; g < 300 && s.pending && !until(s); g++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s, 1) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const stack = (s: GameState): string[] => s.zones.stack.map((id) => `${s.defs[s.objects[id]!.defId]!.name} (${s.objects[id]!.controller})`);
const isl = (n: number): string[] => Array(n).fill('Island') as string[];
const zoneOf = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;

describe('the computer and counterspells', () => {
  for (const [lands, casts] of [[['Plains', 'Plains', 'Plains', 'Plains', 'Plains'], true], [['Island', 'Island', 'Plains', 'Plains', 'Plains'], false]] as [string[], boolean][]) {
    it(`${casts ? 'casts' : 'holds'} its Serra Angel with Counterspell in hand and ${lands.includes('Island') ? 'two Islands' : 'no blue source'}`, () => {
      // Alice holds three cards, so a counterspell the computer can cast is worth keeping mana open for (plays.ts#reserveForCounter)
      let s = sc(['Island', 'Plains', 'Counterspell', 'Serra Angel', 'Grizzly Bears', 'Lightning Bolt'], {
        p1: { battlefield: ['Plains'], hand: ['Lightning Bolt', 'Lightning Bolt', 'Lightning Bolt'] },
        p2: { hand: ['Counterspell', 'Serra Angel'], battlefield: [...lands, 'Grizzly Bears', 'Grizzly Bears'] },
      });
      s = run(s, (s) => s.turn.activePlayer === 'p2' && s.turn.step === 'end');
      expect(s.log.some((e) => e.text === 'Bob casts Serra Angel.')).toBe(casts);
    });
  }

  for (const [spell, lands, counters] of [['Path of the Animist', Array(4).fill('Forest'), false], ['Shivan Dragon', Array(6).fill('Mountain'), true]] as const) {
    it(`${counters ? 'counters' : 'lets through'} ${spell}`, () => {
      let s = sc(['Island', 'Forest', 'Mountain', 'Counterspell', spell, 'Grizzly Bears'], { p1: { hand: [spell], battlefield: [...lands] }, p2: { hand: ['Counterspell'], battlefield: [...isl(2), 'Grizzly Bears', 'Grizzly Bears'] } });
      s = bot(step(cast(s, spell), { type: 'pass', player: 'p1' }), 3);
      expect(stack(s).includes('Counterspell (p2)')).toBe(counters);
    });
  }

  it("pays Mana Leak's {3} to keep its Counterspell", () => {
    let s = sc(['Island', 'Mountain', 'Mana Leak', 'Counterspell', 'Shivan Dragon'], { p1: { battlefield: [...isl(2), ...Array(6).fill('Mountain')], hand: ['Mana Leak', 'Shivan Dragon'] }, p2: { hand: ['Counterspell'], battlefield: isl(5) } });
    s = bot(step(cast(s, 'Shivan Dragon'), { type: 'pass', player: 'p1' }), 3);
    expect(stack(s)).toEqual(['Shivan Dragon (p1)', 'Counterspell (p2)']);
    s = step(cast(s, 'Mana Leak', (s) => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id: s.zones.stack[1] }] })), { type: 'pass', player: 'p1' });
    s = run(s, (s) => s.zones.stack.length === 0);
    expect(s.log.some((e) => e.text === 'Mana Leak resolves: Bob pays {3} by tapping Island, Island and Island.')).toBe(true);
    expect(zoneOf(s, 'Shivan Dragon')).toBe('graveyard');
  });

  it('does not counter its own creature, and counters the counterspell aimed at it', () => {
    let s = sc(['Island', 'Counterspell', 'Air Elemental'], { p1: { battlefield: isl(2), hand: ['Counterspell'] }, p2: { hand: ['Air Elemental', 'Counterspell', 'Counterspell'], battlefield: [...isl(9), 'Air Elemental', 'Air Elemental'] } });
    s = run(s, (s) => s.turn.activePlayer === 'p2' && s.zones.stack.length > 0);
    s = bot(s, 5);
    expect(stack(s)).toEqual(['Air Elemental (p2)']);
    s = step(cast(s, 'Counterspell', (s) => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id: s.zones.stack[0] }] })), { type: 'pass', player: 'p1' });
    s = bot(s, 4);
    expect(stack(s)).toEqual(['Air Elemental (p2)', 'Counterspell (p1)', 'Counterspell (p2)']);
  });
});
