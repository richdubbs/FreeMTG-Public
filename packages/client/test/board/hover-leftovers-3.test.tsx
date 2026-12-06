/**
 * The last explanations kept only in hover text, which the app removes (app/noHoverText.ts), now visible: why Undo is greyed out, why
 * the shared table's Follow is off, what the replay timeline's coloured marks are. The places whose explanation is already on screen carry no hover
 * text any more.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import type { ReplayController, ReplayControllerState } from '../../src/connection/ReplayConnection';
import { ReplayBar } from '../../src/replays/viewer/ReplayBar';
import { tableState, viewOf } from '../m12-board/fixtures';

describe('why Follow is off, as visible text', () => {
  it('with reduced motion or following off in Settings, a "Why?" chip opens a note saying so; Follow has no hover text', () => {
    const { container } = render(<GameBoard view={viewOf(tableState(4), 'p1')} tableLayout="shared" cameraFollow={false} />);
    const chips = within(container.querySelector('.table-chips') as HTMLElement);
    const follow = chips.getByRole('button', { name: /Follow off/ });
    expect(follow.hasAttribute('title')).toBe(false);
    expect(container.querySelector('.table-follow-note')).toBeNull();
    const why = chips.getByRole('button', { name: 'Why the camera does not follow' });
    fireEvent.click(why);
    expect(why.getAttribute('aria-expanded')).toBe('true');
    expect(chips.getByRole('note').textContent).toMatch(/The camera stays still: reduced motion is on, or Settings has "camera follows the mouse" off/);
    fireEvent.click(chips.getByRole('button', { name: 'Close' }));
    expect(chips.queryByRole('note')).toBeNull();
  });

  it('turned off by the player (F), Follow needs no "Why?"', () => {
    const { container } = render(<GameBoard view={viewOf(tableState(4), 'p1')} tableLayout="shared" />);
    const chips = within(container.querySelector('.table-chips') as HTMLElement);
    expect(chips.queryByRole('button', { name: 'Why the camera does not follow' })).toBeNull();
    act(() => void fireEvent.keyDown(window, { key: 'f' }));
    expect(chips.getByRole('button', { name: /Follow off/ })).toBeTruthy();
    expect(chips.queryByRole('button', { name: 'Why the camera does not follow' })).toBeNull();
  });
});

function fakeController(markers: ReplayControllerState['markers']): ReplayController {
  const state = {
    label: 'Turn 2 · Alice · Main phase · action 5 of 20',
    playable: true,
    playing: false,
    ticks: [{ position: 0, turn: 1, seat: 0 }],
    markers,
    last: 20,
    position: 5,
    valueText: 'action 5 of 20',
    speed: 1,
  } as unknown as ReplayControllerState;
  return { subscribe: () => () => {}, state: () => state } as unknown as ReplayController;
}

describe('the replay timeline names its marks', () => {
  it('a legend under the timeline names each kind of mark this replay has, in the drawing order; the marks have no hover text', () => {
    const { container } = render(
      <ReplayBar
        controller={fakeController([
          { position: 3, kinds: ['life'] },
          { position: 7, kinds: ['spell', 'life'] },
          { position: 12, kinds: ['combat'] },
        ] as ReplayControllerState['markers'])}
      />,
    );
    const legend = container.querySelector('.replay-legend')!;
    expect([...legend.querySelectorAll('.replay-legend-item')].map((e) => e.textContent)).toEqual(['Combat damage', 'Spell cast', 'Life change']);
    expect(container.querySelectorAll('.replay-mark[title]')).toHaveLength(0);
    expect(screen.getByRole('group', { name: 'Replay controls' })).toBeTruthy();
  });

  it('no marks, no legend', () => {
    const { container } = render(<ReplayBar controller={fakeController([])} />);
    expect(container.querySelector('.replay-legend')).toBeNull();
  });
});

describe('places already explained on screen carry no hover text', () => {
  it('the reminders panel, the stack heading and a mana pool have no title', () => {
    const { container } = render(<GameBoard view={viewOf(tableState(2), 'p1')} />);
    for (const sel of ['.reminder', '.panel-title', '.mana-pool', '.pool-unit', '.companion-slot', '.commander-tax']) {
      for (const el of container.querySelectorAll(sel)) expect(el.hasAttribute('title'), sel).toBe(false);
    }
  });
});

describe('the reason Undo is off reaches the game screen', () => {
  it('the sealed connection the screen holds passes on why Undo is greyed out', async () => {
    const { LocalConnection } = await import('../../src/connection/LocalConnection');
    const { sealConnection } = await import('../../src/game/sealed');
    const { smallConfig } = await import('../helpers');
    const conn = new LocalConnection(smallConfig('hl867-seal', { options: { skipMulligans: true, startingPlayer: 'p1' } }));
    conn.acceptHandoff();
    const sealed = sealConnection(conn);
    expect(sealed.canUndo()).toBe(false);
    expect(sealed.undoBlocked?.()).toBe('Nothing to take back yet.');
  });
});
