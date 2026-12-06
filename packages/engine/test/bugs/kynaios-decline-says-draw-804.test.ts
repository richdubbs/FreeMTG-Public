/**
 * CR 608.2d: Kynaios and Tiro of Meletis, "Each player may put a land card from their hand onto the battlefield, then each opponent who didn't draws a card", in a
 * four-player game: an opponent's question says that putting no land means drawing a card; the controller's own question (they draw nothing for it) does not.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, answer, mpScenario } from '../m12/rules/helpers';

function prompts(): { seen: Record<string, string>; s: GameState } {
  let s: GameState = mpScenario({
    players: 4, cards: ['Kynaios and Tiro of Meletis', 'Forest', 'Island'],
    zones: { p1: { battlefield: ['Kynaios and Tiro of Meletis'], hand: ['Forest'] }, p2: { hand: ['Island'] }, p3: { hand: ['Forest'] } },
  });
  const seen: Record<string, string> = {};
  for (let i = 0; i < 200 && s.turn.number === 1; i++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'chooseObjects') { seen[d.player] = d.prompt; s = answer(s, { kind: 'chooseObjects', ids: [] }); }
    else throw new Error(`unexpected question ${d.kind}`);
  }
  return { seen, s };
}

describe('Kynaios and Tiro of Meletis, four players', () => {
  const { seen, s } = prompts();
  it("an opponent is told that choosing no land draws them a card", () => {
    expect(seen.p2).toBe("Kynaios and Tiro of Meletis: choose 0 to 1 to put onto the battlefield (Bob; if you don't, you draw a card)");
    expect(seen.p3).toContain("if you don't, you draw a card");
  });
  it('an opponent who put no land drew a card; the one with no land in hand too', () => {
    expect(s.zones.hand.p2!.length).toBe(2);
    expect(s.zones.hand.p4!.length).toBe(1);
  });
  it('the controller is not', () => {
    expect(seen.p1).toBe('Kynaios and Tiro of Meletis: choose 0 to 1 to put onto the battlefield (Alice)');
  });
});
