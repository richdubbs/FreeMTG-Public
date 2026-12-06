/**
 * Start of the game as the player sees it: who won the coin flip and chose the play order (CR 103.1), the order of the cards a London mulligan puts on the
 * bottom (CR 103.5), and a card revealed from an opening hand (CR 103.6b), which stays hidden in the hand and was only in the log once the first turn began.
 */
import { act as reactAct, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createGame, viewFor, type GameConfig, type GameState } from '@openmtg/engine';
import { compiledDefs } from '../../../engine/test/fixtures';
import { settle } from '../../../engine/test/cloud/cmd3/helpers';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { RevealNotice, cardRevealLines } from '../../src/game/RevealNotice';
import { coinFlipLine } from '../../src/prompts/SimplePrompts';
import { smallConfig } from '../helpers';
import { answer, drive, pass, renderPrompt, StateConnection } from './harness';

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

function renderOnBoard(state: GameState) {
  const conn = new StateConnection(state);
  render(
    <PromptSelectionProvider store={new SelectionStore()}>
      <Board conn={conn} />
    </PromptSelectionProvider>,
  );
  return { conn };
}

async function clickEl(el: HTMLElement) {
  await reactAct(async () => {
    fireEvent.click(el);
  });
}

/** Pass priority, answering anything else with the engine's default, until `stop` holds. */
function playUntil(s0: GameState, stop: (s: GameState) => boolean): GameState {
  let s = s0;
  for (let guard = 0; !stop(s) && guard < 200; guard++) s = s.pending?.kind === 'priority' ? pass(s) : settle(s);
  return s;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('CR 103.1: the coin flip that decides who chooses the play order', () => {
  it('the chooser sees that they won the flip; the other player sees who chose, on the mulligan prompt', () => {
    let s = createGame(smallConfig('audit-flip'));
    expect(s.pending?.kind).toBe('playFirst');
    const chooser = s.pending!.player;
    const name = s.players.find((p) => p.id === chooser)!.name;
    expect(coinFlipLine(viewFor(s, chooser))).toBe(`${name} wins the coin flip and chooses who plays first.`);
    renderPrompt(s);
    expect(screen.getByText(`${name} wins the coin flip and chooses who plays first.`)).toBeTruthy();
    document.body.innerHTML = '';
    s = drive(s, [{ kind: 'playFirst', player: chooser }]);
    expect(s.pending?.kind).toBe('mulligan');
    const other = s.players.find((p) => p.id !== chooser)!;
    while (s.pending?.kind === 'mulligan' && s.pending.player !== other.id) s = drive(s, [{ kind: 'mulligan', keep: true }]);
    renderPrompt(s);
    expect(document.querySelector('.prompt-detail')!.textContent).toContain(`${name} wins the coin flip and chooses who plays first: ${name} goes first.`);
  });

  it('no line when the starting player is set (nobody flipped)', () => {
    const s = createGame(smallConfig('audit-flip-set', { options: { startingPlayer: 'p1' } } as Partial<GameConfig>));
    expect(coinFlipLine(viewFor(s, 'p1'))).toBeNull();
  });
});

describe('CR 103.5: the order of the cards a London mulligan puts on the bottom', () => {
  it('two cards: the hint says the last one picked ends up at the very bottom, and the engine puts it there', async () => {
    let s = createGame(smallConfig('audit-bottom-2'));
    const me = s.pending!.player;
    s = drive(s, [{ kind: 'playFirst', player: me }]);
    // Two mulligans; the other player keeps.
    for (let round = 0; round < 2; round++) {
      while (s.pending?.kind === 'mulligan') s = drive(s, [{ kind: 'mulligan', keep: s.pending.player !== me }]);
      if (round === 0) {
        expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: me, min: 1 });
        s = drive(s, [{ kind: 'chooseObjects', ids: [s.zones.hand[me]![0]!] }]);
      }
    }
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: me, min: 2, max: 2 });
    const { conn } = renderOnBoard(s);
    const sub = document.querySelector('.prompt-stage-sub')!.textContent!;
    expect(sub).toContain('the last one you pick ends up at the very bottom');
    expect(sub).not.toContain('The first one you pick goes to the very bottom');
    const slots = [...document.querySelectorAll<HTMLElement>('.prompt-fan-pick')];
    const idOf = (el: HTMLElement) => el.querySelector('[data-stage-id]')!.getAttribute('data-stage-id')!;
    const [a, b] = [idOf(slots[0]!), idOf(slots[1]!)];
    const cardA = conn.state.objects[a]!.cardId;
    const cardB = conn.state.objects[b]!.cardId;
    await clickEl(slots[0]!);
    await clickEl(slots[1]!);
    await clickEl(screen.getByRole('button', { name: 'Put on the bottom' }));
    expect(conn.errors).toEqual([]);
    const lib = conn.state.zones.library[me]!;
    expect(conn.state.objects[lib.at(-1)!]!.cardId).toBe(cardB); // the last pick is the very bottom card
    expect(conn.state.objects[lib.at(-2)!]!.cardId).toBe(cardA);
  });
});

describe('CR 103.6b: a card revealed from an opening hand is shown to every player through the first turn', () => {
  function opening(): GameState {
    const a = 'Chancellor of the Forge';
    const config: GameConfig = {
      seed: 'audit-chancellor',
      players: [
        { name: 'Alice', deck: Array(40).fill(a) as string[], stops: { fullControl: true } },
        { name: 'Bob', deck: Array(40).fill('Plains') as string[], stops: { fullControl: true } },
      ],
      defs: compiledDefs([a, 'Plains']),
      options: { startingPlayer: 'p1', skipMulligans: true },
    };
    return createGame(config);
  }

  it('Chancellor of the Forge: named above the prompt for the opponent on turn 1, gone on turn 2', () => {
    let s = opening();
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1' });
    s = answer(s, { kind: 'chooseObjects', ids: [s.zones.hand.p1![0]!] });
    s = playUntil(s, (x) => x.turn.number >= 1);
    expect(s.turn.number).toBe(1);
    const line = 'Alice reveals Chancellor of the Forge from their opening hand.';
    expect(cardRevealLines(viewFor(s, 'p2'))).toContain(line);
    render(<RevealNotice view={viewFor(s, 'p2')} />);
    expect(screen.getByRole('status', { name: 'Revealed cards' }).textContent).toContain(line);
    // Not repeated once the first turn is over.
    const later = viewFor(s, 'p2');
    expect(cardRevealLines({ ...later, turn: { ...later.turn, number: 2 } })).not.toContain(line);
  });
});
