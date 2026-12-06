/**
 * An accepted answer whose new state has not reached the screen yet: the question still on screen is inert, so a second click does not answer it again
 * (or land on the next question by accident); it comes back to life when the new view arrives, or after a short time if none comes.
 */
import { act as reactAct, fireEvent, render, screen } from '@testing-library/react';
import { viewFor, type Action, type GameView } from '@openmtg/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameConnection } from '../../src/connection/GameConnection';
import { PromptBar } from '../../src/prompts/PromptBar';
import { pass, scenario } from '../prompts/harness';

/** A remote-like connection whose `act` is accepted at once while the new view is delivered later, by `deliver`. */
function slowConnection(first: GameView) {
  let view = first;
  const listeners = new Set<() => void>();
  const sent: Action[] = [];
  const none: never[] = [];
  const conn: GameConnection = {
    kind: 'remote', view: () => view, legalActions: () => none, act: async (a) => { sent.push(a); return { ok: true }; },
    subscribe: (l) => { listeners.add(l); return () => listeners.delete(l); }, canUndo: () => false, undo: () => false, handoff: () => null, acceptHandoff: () => {},
  };
  const deliver = (v: GameView) => { view = v; for (const l of listeners) l(); };
  return { conn, sent, deliver };
}

afterEach(() => vi.useRealTimers());

describe('the question on screen after an accepted answer', () => {
  const s0 = scenario([]);
  const v0 = viewFor(s0, 'p1'); // Alice has priority
  const v1 = viewFor(pass(pass(s0)), 'p1'); // the next priority of Alice, in a later step

  it('a second click before the new view arrives sends nothing; the new view is answered normally', async () => {
    const { conn, sent, deliver } = slowConnection(v0);
    render(<PromptBar connection={conn} armDelayMs={0} />);
    await reactAct(async () => { fireEvent.click(screen.getByRole('button', { name: 'Pass priority' })); });
    expect(sent).toHaveLength(1);
    expect((screen.getByRole('button', { name: 'Pass priority' }) as HTMLButtonElement).disabled).toBe(true);
    await reactAct(async () => { fireEvent.click(screen.getByRole('button', { name: 'Pass priority' })); });
    expect(sent).toHaveLength(1);
    await reactAct(async () => deliver(v1));
    expect((screen.getByRole('button', { name: 'Pass priority' }) as HTMLButtonElement).disabled).toBe(false);
    await reactAct(async () => { fireEvent.click(screen.getByRole('button', { name: 'Pass priority' })); });
    expect(sent).toHaveLength(2);
  });

  it('with no new view at all, the question comes back after a few seconds', async () => {
    vi.useFakeTimers();
    const { conn, sent } = slowConnection(v0);
    render(<PromptBar connection={conn} armDelayMs={0} />);
    await reactAct(async () => { fireEvent.click(screen.getByRole('button', { name: 'Pass priority' })); });
    expect(sent).toHaveLength(1);
    await reactAct(async () => { vi.advanceTimersByTime(3100); });
    expect((screen.getByRole('button', { name: 'Pass priority' }) as HTMLButtonElement).disabled).toBe(false);
    await reactAct(async () => { fireEvent.click(screen.getByRole('button', { name: 'Pass priority' })); });
    expect(sent).toHaveLength(2);
  });
});
