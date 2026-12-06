/**
 * edh-j-391: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings), in four-player games. Each test is named after the rule it
 * checks, with its negative case. CR cites are from memory (unverified).
 *
 *   CR 107.3, 601.2b, 601.2i, 102.2  "X is the number of artifact and/or creature cards in an opponent's graveyard as you cast this spell." (Spoils of War; ruling 2008-08-01)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { card, counters, full, resolveAll } from '../cmd3/helpers';

const SPOILS = card('Test Booty', 'Sorcery', "X is the number of artifact and/or creature cards in an opponent's graveyard as you cast this spell.\nDistribute X +1/+1 counters among any number of target creatures.", undefined, '{X}');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}');
const TRINKET = card('Test Trinket', 'Artifact', '', undefined, '{1}');
const SPARE = card('Test Spell', 'Sorcery', '', undefined, '{1}');

const board = (p2: string[], p3: string[], p4: string[] = []): GameState => mpScenario({
  defs: [SPOILS, BEAR, TRINKET, SPARE],
  zones: {
    p1: { battlefield: ['Test Bear', 'Plains', 'Plains', 'Plains', 'Plains'], hand: ['Test Booty'] },
    p2: { graveyard: p2 }, p3: { graveyard: p3 }, p4: { graveyard: p4 },
  },
});
const cards = (n: number, name = 'Test Bear'): string[] => Array.from({ length: n }, () => name);

/** Cast the spell and answer the decisions in front of it; `x` answers the announcement of X. */
function play(s: GameState, x: number): GameState {
  let t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Booty', 'hand', 'p1') });
  for (let i = 0; i < 12 && t.pending && t.pending.kind !== 'priority'; i++) {
    const d = t.pending as { kind: string };
    if (d.kind === 'chooseNumber') t = answer(t, { kind: 'chooseNumber', n: x } as never);
    else if (d.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(t, 'Test Bear', 'battlefield', 'p1') as ObjectId }] } as never);
    else if (d.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
    else throw new Error(`unexpected decision ${d.kind}: ${JSON.stringify(d)}`);
  }
  return resolveAll(t);
}
const plus = (s: GameState): number => counters(s, find(s, 'Test Bear', 'battlefield', 'p1'), '+1/+1');

describe("CR 107.3, 601.2b, 102.2 (Spoils of War, ruling 2008-08-01): X is the number in ONE opponent's graveyard", () => {
  it('is automated', () => expect(full(SPOILS)).toBe(true));

  it("an opponent's count is X: 2 cards (an artifact and a creature) in one graveyard put two counters", () => {
    expect(plus(play(board(['Test Bear', 'Test Trinket'], []), 2))).toBe(2);
  });

  it("the caster picks WHICH opponent's count X is: 1 (p2) or 3 (p3) both work", () => {
    expect(plus(play(board(cards(1), cards(3)), 3))).toBe(3);
    expect(plus(play(board(cards(1), cards(3)), 1))).toBe(1);
  });

  it("an opponent with an empty graveyard lets X be 0 (an opponent's count) while another holds cards", () => {
    expect(plus(play(board(cards(2), []), 0))).toBe(0);
  });

  it("negative: an X that no single opponent's graveyard holds is refused (the sum 4 of 1 + 3, or 2 between them)", () => {
    const s = board(cards(1), cards(3));
    expect(() => play(s, 4)).toThrow();
    expect(() => play(s, 2)).toThrow();
  });

  it("negative: only artifact and creature cards count (a sorcery in the graveyard is not one) and your own graveyard is not an opponent's", () => {
    const s = mpScenario({
      defs: [SPOILS, BEAR, TRINKET, SPARE],
      zones: { p1: { battlefield: ['Test Bear', 'Plains', 'Plains', 'Plains'], hand: ['Test Booty'], graveyard: cards(2) }, p2: { graveyard: ['Test Spell', 'Test Spell'] } },
    });
    expect(plus(play(s, 2))).toBe(0); // every opponent's count is 0: X is 0 and nothing is asked
  });

  it("negative: an opponent who has lost the game no longer counts", () => {
    const s = board(cards(3), cards(1));
    s.players.find((p) => p.id === 'p2')!.hasLost = true;
    expect(() => play(s, 3)).toThrow();
    expect(plus(play(s, 1))).toBe(1);
  });
});
