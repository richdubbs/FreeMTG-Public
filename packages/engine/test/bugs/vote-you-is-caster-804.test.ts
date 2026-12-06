/**
 * CR 109.5, 701.38a: the card's words in a vote question are the caster's ("Starting with you, each player votes for a nonland permanent you don't control."); a voter
 * who is another player is shown them with the caster named, so "you" is not read as themselves. The caster's own question keeps the card's words.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, answer, mpScenario } from '../m12/rules/helpers';
import { castAuto } from '../m3/scenario';

function votePrompts(): Record<string, string> {
  let s: GameState = mpScenario({
    players: 4, cards: ["Council's Judgment", 'Grizzly Bears'],
    zones: { p1: { hand: ["Council's Judgment"], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Grizzly Bears'] } },
  });
  s = castAuto(s, "Council's Judgment");
  const seen: Record<string, string> = {};
  for (let i = 0; i < 60 && s.zones.stack.length > 0; i++) {
    const d = s.pending!;
    if (d.kind === 'priority') { s = act(s, { type: 'pass', player: d.player }); continue; }
    if (d.kind !== 'chooseObjects') throw new Error(`unexpected ${d.kind}`);
    seen[d.player] = d.prompt;
    s = answer(s, { kind: 'chooseObjects', ids: [d.options[0]!] });
  }
  return seen;
}

describe("Council's Judgment cast by Alice in a four-player game", () => {
  const seen = votePrompts();
  it('Bob reads the card with Alice named', () => {
    expect(seen.p2).toBe("Council's Judgment: vote for one of these. Starting with Alice, each player votes for a nonland permanent Alice doesn't control. Exile each permanent with the most votes or tied for most votes.");
  });
  it('Alice reads the card as printed', () => {
    expect(seen.p1).toContain('Starting with you, each player votes for a nonland permanent you don\'t control.');
  });
});
