/**
 * CR 400.3, 101.4: "each other player may put a creature card from their hand onto the battlefield" (Hunted Wumpus) in a game of three players: the log line of each
 * card put names whose hand it came from, so the table can tell who put what; a card the controller of the effect puts from their own hand keeps the plain line.
 */
import { describe, expect, it } from 'vitest';
import { act, drive, mpScenario } from '../m12/rules/helpers';
import { castAuto } from '../m3/scenario';
import type { GameState } from '../../src/index';

function play(): GameState {
  let s = mpScenario({
    players: 3,
    cards: ['Hunted Wumpus', 'Grizzly Bears', 'Forest'],
    zones: { p1: { hand: ['Hunted Wumpus'], battlefield: ['Forest', 'Forest', 'Forest', 'Forest'] }, p2: { hand: ['Grizzly Bears'] }, p3: { hand: ['Grizzly Bears'] } },
  });
  s = castAuto(s, 'Hunted Wumpus');
  for (let i = 0; i < 60 && (s.zones.stack.length > 0 || (s.pending != null && s.pending.kind !== 'priority')); i++) {
    const d = s.pending!;
    if (d.kind === 'priority') { s = act(s, { type: 'pass', player: d.player }); continue; }
    if (d.kind !== 'chooseObjects') throw new Error(`unexpected question ${d.kind}`);
    s = drive(s, [{ kind: 'chooseObjects', ids: d.options.slice(0, 1) }]);
  }
  return s;
}

describe('Hunted Wumpus in a three-player game', () => {
  it("names the hand each creature came from", () => {
    const lines = play().log.map((l) => l.text);
    expect(lines).toContain("Grizzly Bears is put onto the battlefield from Bob's hand.");
    expect(lines).toContain("Grizzly Bears is put onto the battlefield from Carol's hand.");
    expect(lines.some((l) => l === 'Grizzly Bears is put onto the battlefield.')).toBe(false);
  });
});
