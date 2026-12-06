/**
 * Each player's life changes of this turn are written under their life total with the source (board/lifeChanges.ts, PlayerPanel), so a player can tell
 * why the number moved without the +/- flash (absent with animations off) and without opening the log (CR 119.3, 119.7, 120.3). Real engine games.
 */
import { render } from '@testing-library/react';
import { viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { lifeChangeSummary, lifeLineText } from '../../src/board/lifeChanges';
import { castAuto, passBoth, scenario } from '../../../engine/test/m3/scenario';

const P2 = { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never;
const P1 = { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] } as never;
const resolve = (s: GameState): GameState => {
  for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = passBoth(s);
  return s;
};
const texts = (s: GameState, viewer: 'p1' | 'p2', who: 0 | 1) => {
  const v = viewFor(s, viewer);
  const sum = lifeChangeSummary(v, v.players[who]!);
  return sum && { turn: sum.turn, net: sum.net, lines: sum.lines.map(lifeLineText), more: sum.more, ...(sum.before !== undefined ? { before: sum.before } : {}) };
};

describe('CR 119.3: life changes of this turn, with their source, under the life total', () => {
  it('damage, life paid for Phyrexian mana and a gain each name their card, newest first, with the net change', () => {
    let s = scenario(['Lightning Bolt', 'Gitaxian Probe', 'Healing Salve', 'Mountain', 'Plains'], { p1: { hand: ['Lightning Bolt', 'Gitaxian Probe', 'Healing Salve'], battlefield: ['Mountain', 'Plains'] } });
    s = resolve(castAuto(s, 'Lightning Bolt', { answers: [P2] }));
    expect(texts(s, 'p2', 1)).toEqual({ turn: 'this', net: -3, lines: ['−3 damage from Lightning Bolt'], more: 0 });
    // Phyrexian mana paid with life (CR 107.4f, 119.4)
    s = resolve(castAuto(s, 'Gitaxian Probe', { answers: [P2] }));
    s = resolve(castAuto(s, 'Healing Salve', { answers: [{ kind: 'chooseOption', ids: ['0'] } as never, P1] }));
    const alice = texts(s, 'p1', 0)!;
    expect(alice).toMatchObject({ turn: 'this', net: 1, more: 0 });
    expect(alice.lines[0]).toMatch(/^\+3 .*Healing Salve/);
    expect(alice.lines[1]).toMatch(/^−2 paying \{U\/P\} with life for Gitaxian Probe$/);
    // the same line for both players: life is public
    expect(texts(s, 'p2', 0)).toEqual(alice);
  });

  it('CR 119.7, 614.1: a gain Sulfuric Vortex stops is named, and changes nothing', () => {
    let s = scenario(['Healing Salve', 'Sulfuric Vortex', 'Plains'], { p1: { hand: ['Healing Salve'], battlefield: ['Plains'] }, p2: { battlefield: ['Sulfuric Vortex'] } });
    s = resolve(castAuto(s, 'Healing Salve', { answers: [{ kind: 'chooseOption', ids: ['0'] } as never, P1] }));
    const t = texts(s, 'p1', 0)!;
    expect(t.net).toBe(0);
    expect(t.lines).toEqual(['no gain of 3: Sulfuric Vortex']);
    expect(s.players[0]!.life).toBe(20);
  });

  it("the turn before is shown when this turn has no change yet, and it is drawn on the player's panel", () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
    s = resolve(castAuto(s, 'Lightning Bolt', { answers: [P2] }));
    for (let i = 0; i < 40 && s.turn.number === 1; i++) s = passBoth(s);
    expect(s.turn.number).toBe(2);
    expect(texts(s, 'p2', 1)).toMatchObject({ turn: 'last', net: -3 });
    expect(texts(s, 'p2', 0)).toBeNull();
    const { container } = render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(container.querySelector('section.player-panel[data-player-id="p2"] .player-life-changes')).toBeNull();
    expect(container.querySelector('section.player-panel[data-player-id="p1"] .player-life-changes')).toBeNull();
    // a change on the next turn too: the summary helper still tracks it, while the panel stays clean for the hand
    s = resolve(castAuto(s, 'Lightning Bolt', { player: 'p2', answers: [P2] }));
    expect(texts(s, 'p2', 1)).toMatchObject({ turn: 'this', net: -3, before: -3 });
    const again = render(<GameBoard view={viewFor(s, 'p2')} />).container;
    expect(again.querySelector('section.player-panel[data-player-id="p2"] .player-life-changes')).toBeNull();
  });
});
