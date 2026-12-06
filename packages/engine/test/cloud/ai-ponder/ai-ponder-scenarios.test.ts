/**
 * Cards a player looked at and put back on their library "in any order" stay known to that player (CR 401.4: they chose the order), and to nobody else,
 * until the library is shuffled (CR 701.24a).
 *
 *   CR 401.4     Ponder: the three cards put back stay seen by their owner, in the order chosen
 *   CR 400.2     the other player does not see them
 *   CR 701.24a   a shuffle forgets them
 */
import { describe, expect, it } from 'vitest';
import { canSee, compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';

const PONDER: CardDef = compileCard({
  name: 'Ponder', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', colors: [],
  oracle_text: 'Look at the top three cards of your library, then put them back in any order. You may shuffle.\nDraw a card.',
} as OracleCard);
const LIB = ['Island', 'Swamp', 'Plains', 'Forest', 'Mountain', 'Wastes'];

/** Casts Ponder and answers up to the order question; returns the state at the shuffle question after putting the cards back in `order` (top first). */
function ponder(order: (names: string[]) => string[]): GameState {
  let s = scenario(LIB, { p1: { hand: ['Ponder'], library: LIB }, defs: [PONDER] });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Ponder', 'hand', 'p1') });
  for (let i = 0; i < 60 && s.pending && s.pending.kind !== 'yesNo'; i++) {
    const p = s.pending as unknown as { kind: string; player: string; items?: { id: string; label: string }[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'priority') s = act(s, { type: 'pass', player: p.player as 'p1' });
    else if (p.kind === 'order') {
      const want = order(p.items!.map((it) => it.label));
      s = answer(s, { kind: 'order', ids: want.map((n) => p.items!.find((it) => it.label === n)!.id) } as never);
    } else throw new Error(`unexpected decision ${p.kind}`);
  }
  expect(s.pending?.kind).toBe('yesNo');
  return s;
}

const top = (s: GameState, n: number) => (s.zones.library.p1 ?? []).slice(0, n).map((id) => s.objects[id]!);
const name = (s: GameState, id: string) => s.defs[s.objects[id]!.defId]!.faces[0]!.name;

describe('CR 401.4: cards put back in any order stay known to the player who arranged them', () => {
  it('Ponder: the owner still sees the three cards on top, in the order chosen; the other player does not', () => {
    const s = ponder((names) => [...names].reverse());
    const three = top(s, 3);
    expect(three.map((o) => canSee(s, o, 'p1'))).toEqual([true, true, true]);
    expect(three.map((o) => canSee(s, o, 'p2'))).toEqual([false, false, false]);
    expect(three.map((o) => name(s, o.id))).toEqual(['Plains', 'Swamp', 'Island']);
    expect(canSee(s, top(s, 4)[3]!, 'p1')).toBe(false);
    // the views: named for the owner, blank (and with no word of who sees them) for the other player
    const mine = viewFor(s, 'p1');
    const theirs = viewFor(s, 'p2');
    expect(three.map((o) => mine.defs[mine.objects[o.id]!.defId]?.faces[0]?.name)).toEqual(['Plains', 'Swamp', 'Island']);
    expect(three.map((o) => theirs.objects[o.id]!.defId)).toEqual(['__hidden__', '__hidden__', '__hidden__']);
    expect(three.some((o) => theirs.objects[o.id]!.revealedTo !== undefined)).toBe(false);
  });

  it('the cards stay known after the draw: the next top card is the one put second', () => {
    const s = answer(ponder((names) => [...names].reverse()), { kind: 'yesNo', yes: false });
    const two = top(s, 2);
    expect(two.map((o) => canSee(s, o, 'p1'))).toEqual([true, true]);
    expect(two.map((o) => name(s, o.id))).toEqual(['Swamp', 'Island']);
    expect(two.map((o) => canSee(s, o, 'p2'))).toEqual([false, false]);
  });

  it('CR 701.24a: shuffling forgets them', () => {
    const s = answer(ponder((names) => names), { kind: 'yesNo', yes: true });
    expect((s.zones.library.p1 ?? []).some((id) => canSee(s, s.objects[id]!, 'p1'))).toBe(false);
  });
});
