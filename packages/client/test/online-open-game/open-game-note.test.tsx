/**
 * A page opened again while its local server still has an online game open (the tab was closed mid-game): the Play screen says so and leads back to it.
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { OnlineOpenGame } from '@openmtg/server/online';
import { describe, expect, it } from 'vitest';
import { NavProvider, useNav } from '../../src/app/nav';
import { OpenGameNote, openGameText } from '../../src/online/OpenGameNote';

function Probe({ load }: { load: () => Promise<OnlineOpenGame | null> }) {
  const nav = useNav();
  return (
    <>
      <p data-testid="route">{nav.route.screen}</p>
      <OpenGameNote load={load} />
    </>
  );
}

describe('the Play screen names an online game that is still open', () => {
  it('a guest whose game with Alice goes on sees it and goes back through the Join screen', async () => {
    render(
      <NavProvider initial={{ screen: 'newGame' }}>
        <Probe load={async () => ({ role: 'guest', phase: 'playing', others: ['Alice'] })} />
      </NavProvider>,
    );
    expect(await screen.findByText(/Your online game with Alice is still going\./)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to that game' }));
    await waitFor(() => expect(screen.getByTestId('route').textContent).toBe('joinOnline'));
  });

  it('a host goes back through the Host screen', async () => {
    render(
      <NavProvider initial={{ screen: 'newGame' }}>
        <Probe load={async () => ({ role: 'host', phase: 'playing', others: ['Bob'] })} />
      </NavProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Back to that game' }));
    await waitFor(() => expect(screen.getByTestId('route').textContent).toBe('hostOnline'));
  });

  it('shows nothing when no game is open', async () => {
    let asked = false;
    render(
      <NavProvider initial={{ screen: 'newGame' }}>
        <Probe
          load={async () => {
            asked = true;
            return null;
          }}
        />
      </NavProvider>,
    );
    await waitFor(() => expect(asked).toBe(true));
    expect(screen.queryByRole('button', { name: 'Back to that game' })).toBeNull();
  });

  it('words for the other phases', () => {
    expect(openGameText({ role: 'host', phase: 'waiting', others: [] })).toBe('You are still hosting an online game; it waits for the other players to join.');
    expect(openGameText({ role: 'guest', phase: 'reconnecting', others: ['Alice'] })).toBe('Your online game with Alice is still going (reconnecting to the host).');
    expect(openGameText({ role: 'host', phase: 'over', others: ['Bob', 'Cleo'] })).toBe('Your online game with Bob and Cleo has ended; its result is still open.');
  });
});
