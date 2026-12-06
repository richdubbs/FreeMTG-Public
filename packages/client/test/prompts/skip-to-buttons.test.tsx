/**
 * A decision drawn on the board's stage puts the prompt's action buttons under the stage, far from the prompt's choices in the Tab order. "Go to the
 * buttons", the next Tab stop after the choices, moves the keyboard focus to the prompt's main button (CR 510.1c-d: the damage screen's "Assign damage").
 * Off the stage the buttons sit in the prompt itself, next in the Tab order, and the stop is not shown.
 */
import { act as reactAct, fireEvent, render, screen, within } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import {
  act, declareAttackers, declareBlockers, find, findAll, passUntil, renderPrompt, scenario, StateConnection, tabTo, toDeclareAttackers, toDeclareBlockers,
} from './harness';

const bolt = () => {
  const s = scenario(['Mountain', 'Lightning Bolt', 'Grizzly Bears'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Grizzly Bears'] } });
  return act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand') });
};

/** Craw Wurm blocked by two Grizzly Bears: its controller assigns its combat damage on the stage. */
function damage(): GameState {
  let s = scenario(['Craw Wurm', 'Grizzly Bears'], { p1: { battlefield: ['Craw Wurm'] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } });
  s = declareAttackers(toDeclareAttackers(s), [[find(s, 'Craw Wurm', 'battlefield', 'p1')]]);
  s = toDeclareBlockers(s);
  const a = find(s, 'Craw Wurm', 'battlefield', 'p1');
  s = declareBlockers(s, findAll(s, 'Grizzly Bears', 'battlefield', 'p2').map((b) => [b, a] as [string, string]));
  return passUntil(s, (x) => x.pending?.kind === 'assignDamage', 'the damage assignment');
}

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

const renderOnBoard = () => {
  const conn = new StateConnection(damage());
  render(
    <PromptSelectionProvider store={new SelectionStore()}>
      <Board conn={conn} />
    </PromptSelectionProvider>,
  );
  return conn;
};

/** Enter on a focused button, as a browser does it: the keydown, then the button's click. */
const enter = async (el: HTMLElement) => {
  await reactAct(async () => {
    fireEvent.keyDown(el, { key: 'Enter', code: 'Enter' });
    fireEvent.click(el);
  });
};

describe('"Go to the buttons" after the prompt choices', () => {
  it('comes right after the choices in the page (and so the Tab) order', () => {
    renderOnBoard();
    const skip = screen.getByRole('button', { name: 'Go to the buttons' });
    const bar = document.querySelector('.prompt-bar')!;
    const before = [...bar.querySelectorAll('button, [tabindex="0"]')].filter((el) => el !== skip && !el.closest('.prompt-stage'));
    for (const el of before) expect(el.compareDocumentPosition(skip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('moves the focus to the main button under the stage, and Enter there confirms the choice', async () => {
    const conn = renderOnBoard();
    const skip = screen.getByRole('button', { name: 'Go to the buttons' });
    await tabTo(skip);
    await enter(skip);
    const ok = document.activeElement as HTMLElement;
    const stage = document.querySelector<HTMLElement>('.prompt-stage')!;
    expect(stage.contains(ok)).toBe(true);
    expect(ok).toBe(within(stage).getByRole('button', { name: 'Assign damage' }));
    await enter(ok);
    expect(conn.lastAnswer()).toMatchObject({ kind: 'assignDamage' });
  });

  it('is not shown off the stage (the buttons are in the prompt itself, next in the Tab order)', () => {
    renderPrompt(bolt());
    expect(screen.queryByRole('button', { name: 'Go to the buttons' })).toBeNull();
  });
});
