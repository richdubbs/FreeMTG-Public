/**
 * The opening-hand screen: why a player goes first when the game's setup drew the starting player at random (CR 103.1), what a free mulligan put on the
 * bottom (CR 103.5c, 800.6), and an opponent's mulligans after they kept (CR 103.5).
 */
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createGame, viewFor, type GameConfig, type GameState } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { opponentsMulliganStatus, randomFirstLine } from '../../src/prompts/SimplePrompts';
import { smallConfig } from '../helpers';
import { drive, StateConnection } from './harness';

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

function renderOnBoard(state: GameState) {
  render(
    <PromptSelectionProvider store={new SelectionStore()}>
      <Board conn={new StateConnection(state)} />
    </PromptSelectionProvider>,
  );
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('CR 103.1: a starting player drawn at random by the setup', () => {
  it('the log and the opening-hand screen say it was picked at random', () => {
    const s = createGame(smallConfig('audit-random-first', { options: { startingPlayer: 'p2', startingPlayerAtRandom: true } } as Partial<GameConfig>));
    expect(s.pending).toMatchObject({ kind: 'mulligan', player: 'p2' });
    expect(randomFirstLine(viewFor(s, 'p2'))).toBe('Bob is picked at random to take the first turn.');
    const t = drive(s, [{ kind: 'mulligan', keep: true }]);
    expect(t.pending).toMatchObject({ kind: 'mulligan', player: 'p1' });
    renderOnBoard(t);
    expect(document.querySelector('.prompt-detail')!.textContent).toContain('Who goes first was picked at random: Bob goes first.');
    expect(document.querySelector('.prompt-stage-sub')!.textContent).toBe('Picked at random. Bob kept a hand of 7 cards.');
  });

  it('a starting player set by name is not called random', () => {
    const s = createGame(smallConfig('audit-set-first', { options: { startingPlayer: 'p1' } } as Partial<GameConfig>));
    expect(randomFirstLine(viewFor(s, 'p1'))).toBeNull();
    expect(s.log.some((e) => e.text === 'Alice will take the first turn.')).toBe(true);
    renderOnBoard(s);
    expect(document.querySelector('.prompt-detail')!.textContent).not.toContain('random');
    expect(document.querySelector('.prompt-stage-sub')!.textContent).not.toContain('random');
  });
});

describe('CR 103.5, 103.5c: mulligans told on the opening-hand screen', () => {
  function threePlayers(seed: string): GameState {
    const base = smallConfig(seed);
    return createGame({
      ...base,
      players: [...base.players, { ...base.players[0]!, name: 'Cara' }],
      options: { startingPlayer: 'p1', multiplayer: { variant: 'freeForAll', attack: 'multiple' } },
    } as GameConfig);
  }

  it('after a free mulligan the hand says no card went on the bottom', () => {
    let s = threePlayers('audit-free-mull');
    expect(s.pending).toMatchObject({ kind: 'mulligan', player: 'p1' });
    s = drive(s, [{ kind: 'mulligan', keep: false }]);
    while (s.pending?.kind === 'mulligan' && s.pending.player !== 'p1') s = drive(s, [{ kind: 'mulligan', keep: true }]);
    expect(s.pending).toMatchObject({ kind: 'mulligan', player: 'p1' });
    expect(s.zones.hand.p1).toHaveLength(7);
    renderOnBoard(s);
    const detail = document.querySelector('.prompt-detail')!.textContent!;
    expect(detail).toContain('You took 1 free mulligan; no card went on the bottom of your library.');
    expect(detail).not.toContain('0 cards');
  });

  it('an opponent before you in turn order who declared a mulligan is not said to decide after you', () => {
    let s = createGame(smallConfig('audit-declared', { options: { startingPlayer: 'p2' } } as Partial<GameConfig>));
    expect(s.pending).toMatchObject({ kind: 'mulligan', player: 'p2' });
    s = drive(s, [{ kind: 'mulligan', keep: false }]); // Bob declares a mulligan; it is taken once Alice has declared too
    expect(s.pending).toMatchObject({ kind: 'mulligan', player: 'p1' });
    expect(opponentsMulliganStatus(viewFor(s, 'p1'), 'p1')).toBe('Bob is taking a mulligan.');
    s = drive(s, [{ kind: 'mulligan', keep: false }]); // Alice too: both take it together, then put a card on the bottom
    while (s.pending?.kind === 'chooseObjects') s = drive(s, [{ kind: 'chooseObjects', ids: [s.zones.hand[s.pending.player]![0]!] }]);
    expect(s.pending).toMatchObject({ kind: 'mulligan', player: 'p2' });
    s = drive(s, [{ kind: 'mulligan', keep: false }]);
    expect(opponentsMulliganStatus(viewFor(s, 'p1'), 'p1')).toBe('Bob is taking another mulligan.');
  });

  it('an opponent after you in turn order decides after you', () => {
    const s = createGame(smallConfig('audit-after', { options: { startingPlayer: 'p1' } } as Partial<GameConfig>));
    expect(opponentsMulliganStatus(viewFor(s, 'p1'), 'p1')).toBe('Bob decides after you.');
  });

  it("an opponent who took a mulligan and then kept: both are said", () => {
    let s = threePlayers('audit-opp-mull');
    s = drive(s, [{ kind: 'mulligan', keep: true }]); // Alice keeps
    s = drive(s, [{ kind: 'mulligan', keep: false }]); // Bob takes his free mulligan
    while (s.pending?.kind === 'mulligan' && s.pending.player === 'p3') s = drive(s, [{ kind: 'mulligan', keep: true }]);
    expect(s.pending).toMatchObject({ kind: 'mulligan', player: 'p2' });
    s = drive(s, [{ kind: 'mulligan', keep: true }]);
    const line = opponentsMulliganStatus(viewFor(s, 'p1'), 'p1');
    expect(line).toContain('Bob took 1 mulligan and kept a hand of 7 cards.');
    expect(line).toContain('Cara kept a hand of 7 cards.');
  });
});
