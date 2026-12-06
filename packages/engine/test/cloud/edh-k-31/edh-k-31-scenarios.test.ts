/**
 * Commander group E, worker K=1, round edh-k-31: "At the beginning of your upkeep, secretly choose a number between 1 and 5 that hasn't been chosen. If you do, an opponent guesses which
 * number you chose, then you reveal the number you chose. If they guessed wrong, they lose life equal to the number they guessed and you draw a card. If they guessed right, sacrifice ~."
 * (The Toymaker's Trap), played through the engine with a synthetic card (invented name, design 6.10). Alice (p1) owns the enchantment; Bob (p2) guesses.
 * CR cites from memory, unverified: 119.3, 121.1, 607.2d, 608.2d, 701.21a.
 */
import { describe, expect, it } from 'vitest';
import { type GameState } from '../../../src/index';
import { advanceTo, answer, pass, scenario } from '../../m3/scenario';
import { card, full } from '../r3-cost/support';

const TRAP = card('Test Gambit', 'Enchantment',
  "At the beginning of your upkeep, secretly choose a number between 1 and 5 that hasn't been chosen. If you do, an opponent guesses which number you chose, then you reveal the number you chose. If they guessed wrong, they lose life equal to the number they guessed and you draw a card. If they guessed right, sacrifice Test Gambit.", '{0}');
const defs = [TRAP];

const start = (): GameState => scenario([], { defs, p1: { battlefield: ['Test Gambit'] } } as never);
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
const onBf = (s: GameState): boolean => s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Gambit');
const handSize = (s: GameState): number => s.zones.hand.p1!.length;
const links = (s: GameState): string[] => s.objects[s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Gambit')!]?.links?.['toymakerNumber']?.values ?? [];

/** Runs p1's upkeep of `turn`: p1 chooses `pick` (the offered numbers are returned), p2 guesses `guess`. */
function upkeep(s0: GameState, turn: number, pick: number, guess: number): { s: GameState; offered: string[]; asked: string[] } {
  let s = advanceTo(s0, turn - 1, 'main2');
  const offered: string[] = [];
  const asked: string[] = [];
  for (let guard = 0; guard < 80 && !(s.turn.number === turn && s.turn.step === 'draw'); guard++) {
    const p = s.pending as { kind: string; player?: string; options?: { id: string }[]; min?: number; max?: number } | null;
    if (!p) break;
    if (p.kind === 'chooseOption' && p.player === 'p1') { offered.push(...p.options!.map((o) => o.id)); asked.push('p1'); s = answer(s, { kind: 'chooseOption', ids: [String(pick)] }); }
    else if (p.kind === 'chooseNumber' && p.player === 'p2') { asked.push('p2'); s = answer(s, { kind: 'chooseNumber', n: guess }); }
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((i) => i.id) });
    else if (p.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return { s, offered, asked };
}

describe('"Secretly choose a number between 1 and 5 that hasn\'t been chosen. If you do, an opponent guesses ... " (CR 607.2d, 608.2d, 119.3, 701.21a; The Toymaker\'s Trap)', () => {
  it('is fully automated', () => expect(full(TRAP)).toBe(true));
  it('a wrong guess: the guesser loses life equal to the number they guessed, you draw a card, the enchantment stays', () => {
    const s0 = start();
    const { s, offered, asked } = upkeep(s0, 3, 3, 2);
    expect(offered.sort()).toEqual(['1', '2', '3', '4', '5']);
    expect(asked).toEqual(['p1', 'p2']);
    expect(life(s, 'p2')).toBe(life(s0, 'p2') - 2);
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
    expect(handSize(s)).toBe(handSize(s0) + 2 /* the draw of the ability and the draw step's own (the loop stops as the draw step begins) */);
    expect(onBf(s)).toBe(true);
    expect(links(s)).toEqual(['3']);
  });
  it('a right guess: the enchantment is sacrificed, nobody loses life, no card is drawn', () => {
    const s0 = start();
    const { s } = upkeep(s0, 3, 4, 4);
    expect(onBf(s)).toBe(false);
    expect(life(s, 'p2')).toBe(life(s0, 'p2'));
    expect(handSize(s)).toBe(handSize(s0) + 1); // (the draw step's own draw only)
  });
  it('the next upkeep does not offer a number chosen before (3 was chosen; the guess was wrong, so the enchantment stayed)', () => {
    const first = upkeep(start(), 3, 3, 2);
    const second = upkeep(first.s, 5, 1, 5);
    expect(second.offered.sort()).toEqual(['1', '2', '4', '5']);
    expect(links(second.s).sort()).toEqual(['1', '3']);
    expect(life(second.s, 'p2')).toBe(life(first.s, 'p2') - 5);
  });
  it('with all five numbers chosen already nothing is chosen: no guess, no draw, no life lost, the enchantment stays', () => {
    const s0 = start();
    const id = s0.zones.battlefield.find((x) => s0.objects[x]!.defId === 'Test Gambit')!;
    const seeded = { ...s0, objects: { ...s0.objects, [id]: { ...s0.objects[id]!, links: { toymakerNumber: { values: ['1', '2', '3', '4', '5'] } } } } } as GameState;
    const { s, asked } = upkeep(seeded, 3, 1, 1);
    expect(asked).toEqual([]);
    expect(onBf(s)).toBe(true);
    expect(life(s, 'p2')).toBe(life(s0, 'p2'));
    expect(handSize(s)).toBe(handSize(s0) + 1);
  });
  it('the opponent is not shown the secret number before it is revealed (the prompt to p2 never contains it)', () => {
    const s0 = start();
    let s = advanceTo(s0, 2, 'main2');
    let seenByP2 = '';
    for (let guard = 0; guard < 80 && !(s.turn.number === 3 && s.turn.step === 'draw'); guard++) {
      const p = s.pending as { kind: string; player?: string; options?: unknown[]; prompt?: string } | null;
      if (!p) break;
      if (p.kind === 'chooseOption' && p.player === 'p1') s = answer(s, { kind: 'chooseOption', ids: ['4'] });
      else if (p.kind === 'chooseNumber' && p.player === 'p2') { seenByP2 = JSON.stringify(p) + JSON.stringify(s.log.slice(-6).map((l) => l.text)); s = answer(s, { kind: 'chooseNumber', n: 1 }); }
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    expect(seenByP2).not.toMatch(/chooses 4|chose 4/);
  });
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
import { act, find } from '../r3-cost/support';

describe('"Each player hides at least one item, then all players reveal them simultaneously. Each player loses life equal to the number of items they revealed. The player who revealed the fewest items then loses half their life, rounded up. If two or more players are tied for fewest, each loses half their life, rounded up." (CR 608.2d, 101.4, 119.1, 119.3; Goblin Game)', () => {
  const GAME = card('Test Hide Game', 'Sorcery', 'Each player hides at least one item, then all players reveal them simultaneously. Each player loses life equal to the number of items they revealed. The player who revealed the fewest items then loses half their life, rounded up. If two or more players are tied for fewest, each loses half their life, rounded up.', '{0}');
  function play(p1: number, p2: number): { s: GameState; mins: number[] } {
    const s0 = scenario([], { defs: [GAME], p1: { hand: ['Test Hide Game'] } } as never);
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Hide Game', 'hand', 'p1') });
    const mins: number[] = [];
    for (let guard = 0; guard < 30 && s.pending; guard++) {
      const p = s.pending as { kind: string; player?: string; min?: number };
      if (p.kind === 'chooseNumber') { mins.push(p.min!); s = answer(s, { kind: 'chooseNumber', n: p.player === 'p1' ? p1 : p2 }); }
      else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else break;
    }
    return { s, mins };
  }
  it('is fully automated', () => expect(full(GAME)).toBe(true));
  it('everyone chooses at least 1; each loses life equal to their number; then the one with the fewest loses half of what is left, rounded up', () => {
    const { s, mins } = play(3, 1);
    expect(mins).toEqual([1, 1]);
    expect(life(s, 'p1')).toBe(20 - 3);
    expect(life(s, 'p2')).toBe(19 - 10); // 20 - 1 = 19, then half rounded up = 10
  });
  it('a tie for fewest: both lose half their life, rounded up', () => {
    const { s } = play(2, 2);
    expect(life(s, 'p1')).toBe(9);
    expect(life(s, 'p2')).toBe(9);
  });
  it('the player with more items than the other is not the fewest: only the lower number loses the half', () => {
    const { s } = play(1, 5);
    expect(life(s, 'p1')).toBe(19 - 10);
    expect(life(s, 'p2')).toBe(15);
  });
});
