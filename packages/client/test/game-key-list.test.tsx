/**
 * The game screen's list of keys (game/keyList.ts, opened from the game bar): ? and the menu's "Keys (?)" open it, Esc and Close shut it, typing a ? in
 * a text box does not, and each key the list names does what it says (the keys of the real game screen are pressed here; the camera's, the damage
 * split's and the replay's have their own tests, so for those the list is checked against the handler's own key names).
 */
import { act as reactAct, fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { LocalConnection } from '../src/connection/LocalConnection';
import { keyList, type KeyGroup } from '../src/game/keyList';
import type { BoardSlotProps } from '../src/game/slots';
import { hotSeatConfig, renderGameApp } from './game-fixtures';

function started(seed = 'key-list'): LocalConnection {
  return new LocalConnection({ ...hotSeatConfig(seed), options: { startingLife: 20, skipMulligans: true, startingPlayer: 'p1' } });
}

const acceptCover = () => fireEvent.click(screen.getByRole('button', { name: /^I am .*: continue$/ }));

const keysOf = (groups: KeyGroup[]) => groups.flatMap((g) => g.entries.map((e) => e.keys));
const titlesOf = (groups: KeyGroup[]) => groups.map((g) => g.title);

describe('the list of keys on the game screen', () => {
  it('? opens it with the focus on Close; Esc closes it and gives the focus to the Menu button', () => {
    render(renderGameApp(started()));
    acceptCover();
    expect(screen.queryByRole('dialog', { name: 'Keys' })).toBeNull();
    fireEvent.keyDown(document.body, { key: '?', shiftKey: true });
    const dialog = screen.getByRole('dialog', { name: 'Keys' });
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Close' }));
    for (const k of ['Space', 'Esc', 'H', 'Z', '?']) expect(within(dialog).getAllByText(k).length).toBeGreaterThan(0);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Keys' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Menu/ }));
  });

  it('the Menu has a visible "Keys (?)" button that opens it; Close shuts it', () => {
    render(renderGameApp(started()));
    acceptCover();
    fireEvent.click(screen.getByRole('button', { name: /Menu/ }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Game menu' })).getByRole('button', { name: 'Keys (?)' }));
    const dialog = screen.getByRole('dialog', { name: 'Keys' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Keys' })).toBeNull();
  });

  it('a ? typed in a text box, or pressed with Ctrl, does not open it', () => {
    const Board = ({ view }: BoardSlotProps) => <input aria-label="name" defaultValue={view.viewer ?? ''} />;
    render(renderGameApp(started(), { slots: { Board, Prompt: () => null } }));
    acceptCover();
    fireEvent.keyDown(screen.getByLabelText('name'), { key: '?', shiftKey: true });
    fireEvent.keyDown(document.body, { key: '?', ctrlKey: true });
    expect(screen.queryByRole('dialog', { name: 'Keys' })).toBeNull();
  });

  it('is not offered behind the pass cover (it would show nothing of the game, but the cover keeps only Concede and Leave)', () => {
    render(renderGameApp(started()));
    fireEvent.keyDown(document.body, { key: '?', shiftKey: true });
    expect(screen.queryByRole('dialog', { name: 'Keys' })).toBeNull();
  });

  it('Space presses the question\'s main button (Pass)', async () => {
    const conn = started('key-list-act');
    render(renderGameApp(conn));
    acceptCover();
    // Space: the question's main button (here Pass).
    const act = vi.spyOn(conn, 'act');
    await reactAct(() => new Promise((r) => setTimeout(r, 800))); // a new question takes no key for a moment (a key still held cannot answer it)
    await reactAct(async () => {
      fireEvent.keyDown(document.body, { key: ' ', code: 'Space' });
    });
    expect(act.mock.calls.map(([a]) => a.type)).toContain('pass');
  });

  it('H holds priority; Z undoes the last action', async () => {
    const conn = started('key-list-hold');
    render(renderGameApp(conn));
    acceptCover();
    await reactAct(() => new Promise((r) => setTimeout(r, 800)));
    await reactAct(async () => {
      fireEvent.keyDown(document.body, { key: 'h' });
    });
    expect(conn.view().players.find((p) => p.id === 'p1')!.stops.holdPriority).toBe(true);
    // Z: undo (a land played is taken back).
    const land = conn.legalActions().find((l) => l.kind === 'playLand')!;
    await reactAct(async () => {
      await conn.act(land.action);
    });
    const onField = conn.view().zones.battlefield.length;
    await reactAct(async () => {
      fireEvent.keyDown(document.body, { key: 'z' });
    });
    expect(conn.view().zones.battlefield.length).toBe(onField - 1);
  });
});

describe('what the list says in each kind of game (game/keyList.ts)', () => {
  it('a two-player game on this computer: the question keys and Z, no table camera, no replay keys', () => {
    const l = keyList({ replay: false, undo: true, sharedTable: false });
    expect(titlesOf(l)).toEqual(['Playing', 'Cards and buttons', 'This list']);
    expect(keysOf(l)).toContain('Z');
  });

  it('an online game: no Z (online games never undo)', () => {
    expect(keysOf(keyList({ replay: false, undo: false, sharedTable: false }))).not.toContain('Z');
  });

  it('a game of three or four on the shared table adds the camera keys', () => {
    expect(titlesOf(keyList({ replay: false, undo: false, sharedTable: true }))).toContain('Table view');
  });

  it('a replay lists the replay keys instead of the question keys, and leaves out the camera keys the replay takes for itself', () => {
    const l = keyList({ replay: true, undo: false, sharedTable: true });
    expect(titlesOf(l)).toEqual(['Replay', 'Cards and buttons', 'Table view', 'This list']);
    expect(keysOf(l)).not.toContain('H');
    const table = l.find((g) => g.title === 'Table view')!;
    expect(table.entries.map((e) => e.keys)).toEqual(['+ / -', 'F', '1 to 4']);
  });

  const src = (file: string) => readFileSync(path.resolve(__dirname, '../src', file), 'utf8');

  it('the camera keys the list names are the ones the table camera reads', () => {
    const cam = src('board/table/useTableCamera.ts');
    for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-', 'Home', 'f', '1', '2', '3', '4']) expect(cam).toContain(`case '${k}':`);
  });

  it('the replay keys the list names are the ones the replay reads', () => {
    const rk = src('replays/viewer/useReplayKeys.ts');
    for (const k of [' ', 'ArrowLeft', 'ArrowRight', '[', ']', 'Home', 'End', 'Escape']) expect(rk).toContain(`case '${k}':`);
    expect(rk).toContain('e.shiftKey) c.previousTurn()');
  });

  it('the damage split keys the list names are the ones the damage question reads', () => {
    const dp = src('prompts/DamagePrompts.tsx');
    expect(dp).toContain("e.key === '+' || e.key === '=' || e.key === 'ArrowUp') add(id)");
    expect(dp).toContain("e.key === '-' || e.key === 'ArrowDown') take(id)");
  });
});
