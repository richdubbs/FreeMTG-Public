/**
 * The stop rows of the phase bar (CR 117.3, the engine's StopSettings): the row label explains that the lit steps are where the game stops for the
 * player and that it passes for them in the other steps, and how to change it.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { stopRowHint } from '../../src/board/PhaseBar';
import { ALICE, editable, playGame } from './fixtures';

const game = playGame(2);

describe('phase bar stop rows say what they do', () => {
  it('each row label explains the stops and how to turn automatic passing off', () => {
    const c = game.captured.find((x) => x.view.viewer === ALICE && x.view.turn.number === 1)!;
    const v = editable(c.view);
    v.players.find((p) => p.id === ALICE)!.stops = { ownTurn: ['main1'], opponentTurn: ['end'], fullControl: false };
    const { container } = render(<GameBoard view={v} />);
    const labels = [...container.querySelectorAll('.stop-row .stop-label')].map((e) => e.getAttribute('title'));
    expect(labels).toEqual([stopRowHint('My turn'), stopRowHint("Opponent's turn")]);
    expect(labels[0]).toMatch(/stops for you in the lit steps/);
    expect(labels[0]).toMatch(/passes for you/);
    expect(labels[0]).toMatch(/Full control/);
  });
});
