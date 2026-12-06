/**
 * A keyboard shortcut that can't act right now says why, in one visible line announced to screen readers (game/shortcutNote.tsx),
 * instead of doing nothing. A shortcut that acts leaves no note.
 */
import { act as reactAct, fireEvent, render, screen } from '@testing-library/react';
import { viewFor, type GameView } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { put } from '../../../engine/test/m3/scenario';
import type { GameConnection } from '../../src/connection/GameConnection';
import { LocalConnection } from '../../src/connection/LocalConnection';
import { clearShortcutNote, ShortcutAnnouncer, ShortcutNote } from '../../src/game/shortcutNote';
import { PromptBar } from '../../src/prompts/PromptBar';
import { hotSeatConfig, renderGameApp } from '../game-fixtures';
import { click, declareAttackers, find, press, renderPrompt, scenario, toDeclareAttackers, toDeclareBlockers } from '../prompts/harness';

/** What a screen reader hears (the live region in the game bar); the same words are shown at the top of the question panel (`shown`). */
const note = () => document.querySelector('.shortcut-announcer') as HTMLElement | null;
const shown = () => document.querySelector('.shortcut-note')?.textContent ?? null;
const wait = (ms: number) => reactAct(() => new Promise((r) => setTimeout(r, ms)));

afterEach(() => reactAct(() => clearShortcutNote()));

function started(seed: string): LocalConnection {
  return new LocalConnection({ ...hotSeatConfig(seed), options: { startingLife: 20, skipMulligans: true, startingPlayer: 'p1' } });
}
const acceptCover = () => fireEvent.click(screen.getByRole('button', { name: /^I am .*: continue$/ }));

/** A connection that only shows one view (another player's question, as an online seat sees it). */
function viewOnly(view: GameView): GameConnection {
  const none: never[] = [];
  return {
    kind: 'remote', view: () => view, legalActions: () => none, act: async () => ({ ok: true }),
    subscribe: () => () => {}, canUndo: () => false, undo: () => false, handoff: () => null, acceptHandoff: () => {},
  };
}

describe('a shortcut that cannot act says why', () => {
  it('Z with nothing to take back: a visible note in a live region under the game bar; Z that undoes clears it', async () => {
    const conn = started('sf-z');
    render(renderGameApp(conn));
    acceptCover();
    await wait(800);
    const live = note()!;
    expect(live.getAttribute('role')).toBe('status');
    expect(live.getAttribute('aria-live')).toBe('polite');
    expect(live.textContent).toBe('');
    expect(conn.canUndo()).toBe(false);
    await reactAct(async () => void fireEvent.keyDown(document.body, { key: 'z' }));
    expect(note()!.textContent).toMatch(/^Z does nothing now:/);
    expect(note()!.textContent).toMatch(/nothing to take back/i);
    // Shown as text in the question panel, not over the board.
    expect(shown()).toBe(note()!.textContent);
    expect(document.querySelector('.game-prompt-slot > .shortcut-note')).not.toBeNull();
    // After a land is played, Z takes it back and the note goes.
    const land = conn.legalActions().find((l) => l.kind === 'playLand')!;
    await reactAct(async () => void (await conn.act(land.action)));
    const onField = conn.view().zones.battlefield.length;
    await reactAct(async () => void fireEvent.keyDown(document.body, { key: 'z' }));
    expect(conn.view().zones.battlefield.length).toBe(onField - 1);
    expect(note()!.textContent).toBe('');
    expect(shown()).toBeNull();
  });

  it('Z and H behind the open keys list: close the window first', async () => {
    const conn = started('sf-window');
    render(renderGameApp(conn));
    acceptCover();
    await wait(800);
    fireEvent.keyDown(document.body, { key: '?', shiftKey: true });
    expect(screen.getByRole('dialog', { name: 'Keys' })).toBeTruthy();
    await reactAct(async () => void fireEvent.keyDown(document.body, { key: 'z' }));
    expect(note()!.textContent).toContain('close the open window first');
    await reactAct(async () => void fireEvent.keyDown(document.body, { key: 'h' }));
    expect(note()!.textContent).toMatch(/^H does nothing now: close the open window first/);
    expect(conn.view().players.find((p) => p.id === 'p1')!.stops.holdPriority).not.toBe(true);
  });

  it('H when no question of yours is up says when it works; H at your priority still holds and leaves no note', async () => {
    const quiet = started('sf-h-none');
    const r = render(renderGameApp(quiet, { slots: { Board: () => null, Prompt: () => null } }));
    acceptCover();
    await reactAct(async () => void fireEvent.keyDown(document.body, { key: 'h' }));
    await wait(10);
    expect(note()!.textContent).toBe('H does nothing now: it works only when the game is waiting for you to act or pass.');
    r.unmount();
    await reactAct(() => clearShortcutNote());
    const conn = started('sf-h');
    render(renderGameApp(conn));
    acceptCover();
    await wait(800);
    await reactAct(async () => void fireEvent.keyDown(document.body, { key: 'h' }));
    await wait(10);
    expect(conn.view().players.find((p) => p.id === 'p1')!.stops.holdPriority).toBe(true);
    expect(note()!.textContent).toBe('');
  });

  it("Space while another player's question is up names who is answering", async () => {
    const s0 = scenario([]);
    render(
      <>
        <ShortcutAnnouncer />
        <ShortcutNote />
        <PromptBar connection={viewOnly(viewFor(s0, 'p2'))} armDelayMs={0} />
      </>,
    );
    await press(' ', document.body);
    expect(note()!.textContent).toMatch(/^Space does nothing now: it is .+'s turn to answer, not yours\.$/);
    expect(shown()).toBe(note()!.textContent);
  });

  it('Space while the main button is greyed out says what is missing (a Lure block not made yet)', async () => {
    let s = scenario(['Grizzly Bears', 'Lure'], { p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const attacker = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s.objects[put(s, 'p1', 'battlefield', 'Lure')]!.attachedTo = attacker;
    s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[attacker]]));
    const { conn } = renderPrompt(s);
    render(<ShortcutAnnouncer />);
    await click('Clear');
    expect((screen.getByRole('button', { name: 'No blocks' }) as HTMLButtonElement).disabled).toBe(true);
    (document.activeElement as HTMLElement | null)?.blur();
    await press(' ', document.body);
    expect(conn.state.pending?.kind).toBe('declareBlockers');
    expect(note()!.textContent).toMatch(/^Space does nothing now: .+/);
    expect(note()!.textContent).not.toContain('finish your choice first'); // the prompt's own reason, not the plain one
  });
});
