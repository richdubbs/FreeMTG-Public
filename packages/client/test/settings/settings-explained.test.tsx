/** The settings screen and the phase bar say what each option does and when it takes effect. */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NavProvider } from '../../src/app/nav';
import { GameBoard } from '../../src/board';
import { FULL_CONTROL_HINT, SPELL_STOPS_LINE, stopCaption, stopRowHint } from '../../src/board/PhaseBar';
import { resetSettingsStoreForTests, SettingsStore } from '../../src/settings/settings';
import {
  ANIMATION_HINT, FULL_CONTROL_ON_HINT, PLAYER_NAMES_HINT, RESTORE_DEFAULTS_HINT, STOPS_HINT, SettingsScreen, TABLE_LAYOUT_HINTS,
} from '../../src/settings/SettingsScreen';
import { ALICE, editable, playGame } from '../board/fixtures';
import { memoryStorage } from '../game-fixtures';


/** Restore defaults asks first: press it, then confirm in the box. */
function restoreDefaults() {
  fireEvent.click(screen.getByRole('button', { name: 'Restore defaults' }));
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Restore defaults' }));
}

afterEach(() => resetSettingsStoreForTests());

function show() {
  const store = new SettingsStore(memoryStorage());
  render(
    <NavProvider initial={{ screen: 'settings' }}>
      <SettingsScreen store={store} />
    </NavProvider>,
  );
  return store;
}

describe('settings say what they do', () => {
  it('animation speed explains what it changes and when', () => {
    show();
    expect(screen.getByText(ANIMATION_HINT)).toBeTruthy();
    expect(ANIMATION_HINT).toMatch(/computer opponent/);
    expect(ANIMATION_HINT).toMatch(/at once/);
    // The computer's pause follows a change made during a game (ComputerGame.setSpeed), so the hint must not say it keeps the starting pace.
    expect(ANIMATION_HINT).not.toMatch(/keeps the pace/);
    expect(ANIMATION_HINT).toMatch(/computer both follow a change at once/);
  });

  it('Full control explains why the step boxes are greyed, only while it is on', () => {
    show();
    expect(screen.queryByText(FULL_CONTROL_ON_HINT)).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Full control: never pass priority automatically' }));
    expect(screen.getByText(FULL_CONTROL_ON_HINT)).toBeTruthy();
  });

  // The page strips every hover text (app/noHoverText.ts), so each explanation must be on screen.
  it('Restore defaults says, on screen, that changes save at once and what it resets and keeps', () => {
    show();
    expect(screen.getByText(RESTORE_DEFAULTS_HINT)).toBeTruthy();
    expect(RESTORE_DEFAULTS_HINT).toMatch(/saved at once/);
    expect(RESTORE_DEFAULTS_HINT).toMatch(/player names/);
    expect(RESTORE_DEFAULTS_HINT).toMatch(/profiles stay/);
  });

  it('Restore defaults names every group of settings it resets', () => {
    const store = show();
    store.update({ gameInBackground: false, railWidth: 400, railPromptShare: 0.3 });
    restoreDefaults();
    expect(store.get().gameInBackground).toBe(true);
    expect(store.get().railWidth).toBeNull();
    expect(RESTORE_DEFAULTS_HINT).toMatch(/smooth play/);
    expect(RESTORE_DEFAULTS_HINT).toMatch(/side panel/);
  });

  it('Player names says, on screen, that player 1 is also the online name and that a name typed online is not kept', () => {
    show();
    expect(screen.getByText(PLAYER_NAMES_HINT)).toBeTruthy();
    expect(PLAYER_NAMES_HINT).toMatch(/Player 1 is also your name on the online screens/);
    expect(PLAYER_NAMES_HINT).toMatch(/for that game only/);
  });

  it('the phase bar says on screen what the lights are and that changes are for this game, in plain words', () => {
    const game = playGame(2);
    const c = game.captured.find((x) => x.view.viewer === ALICE && x.view.turn.number === 1)!;
    const v = editable(c.view);
    const me = v.players.find((p) => p.id === ALICE)!;
    me.stops = { ...me.stops, fullControl: false };
    const { container, rerender } = render(<GameBoard view={v} />);
    expect(container.querySelector('.stop-caption')).toBeNull();
    expect(stopCaption(false)).toMatch(/where the game stops for you.*this game only/);
    const v2 = editable(c.view);
    const me2 = v2.players.find((p) => p.id === ALICE)!;
    me2.stops = { ...me2.stops, fullControl: true };
    rerender(<GameBoard view={v2} />);
    expect(container.querySelector('.stop-caption')).toBeNull();
    expect(stopCaption(true)).toMatch(/every step/);
    const full = container.querySelector('.full-control')!;
    expect(full.getAttribute('title')).toBe(FULL_CONTROL_HINT);
    expect(FULL_CONTROL_HINT).not.toMatch(/priority|CR /);
    expect(FULL_CONTROL_HINT).toMatch(/For this game/);
    expect(stopRowHint('My turn')).toMatch(/for this game; Settings sets the stops for new games/);
  });

  it("says in Settings that other players' spells stop you whatever the lights", () => {
    const game = playGame(2);
    const c = game.captured.find((x) => x.view.viewer === ALICE && x.view.turn.number === 1)!;
    const v = editable(c.view);
    const me = v.players.find((p) => p.id === ALICE)!;
    me.stops = { ...me.stops, fullControl: false };
    const { container, unmount } = render(<GameBoard view={v} />);
    expect(container.querySelector('.stop-caption')).toBeNull();
    expect(SPELL_STOPS_LINE).toMatch(/spells and abilities stop you whenever you could answer them, lit or not/);
    unmount();
    show();
    expect(document.querySelector('[aria-labelledby="settings-stops"] .settings-hint')!.textContent).toContain(SPELL_STOPS_LINE);
  });

  it('every table layout shows its own line, not only the chosen one and not only on hover', () => {
    show();
    for (const line of Object.values(TABLE_LAYOUT_HINTS)) expect(screen.getByText(line)).toBeTruthy();
    expect(document.querySelector('section[aria-labelledby="settings-table"] [title]')).toBeNull();
  });

  it('a player name is kept on Enter, not only when leaving the box', () => {
    const store = show();
    const field = screen.getByRole('textbox', { name: 'Player 1' });
    fireEvent.change(field, { target: { value: 'Alice' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(store.get().playerNames[0]).toBe('Alice');
  });

  it('the stops and smooth play lines use plain words and say what is ticked at first', () => {
    show();
    expect(screen.getByText(STOPS_HINT)).toBeTruthy();
    expect(STOPS_HINT).toMatch(/waits for you when you could play a land/);
    expect(STOPS_HINT).toMatch(/Ticked at first/);
    expect(screen.queryByText('Smooth play')).toBeNull(); // always on: no setting
    expect(screen.queryByRole('checkbox', { name: 'Run the rules apart from the drawing' })).toBeNull();
    expect(screen.queryByText(/background thread/)).toBeNull();
  });
});
