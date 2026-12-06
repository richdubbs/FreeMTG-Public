/**
 * The app opened again after its tab was closed during an online game: Home, the first screen, says the game is still going and leads back to it
 * (before, only the Play screen did).
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavProvider, useNav } from '../../src/app/nav';
import { HomeScreen } from '../../src/screens/HomeScreen';

function Route() {
  return <p data-testid="route">{useNav().route.screen}</p>;
}

function stubSession(open: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (String(url).includes('/api/online/session')) return new Response(JSON.stringify({ open }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      return new Response('{}', { status: 404 });
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('Home offers back an online game the local server still has open', () => {
  it('a guest whose game with Alice goes on sees it on Home and goes back through the Join screen', async () => {
    stubSession({ role: 'guest', phase: 'playing', others: ['Alice'] });
    render(
      <NavProvider initial={{ screen: 'home' }}>
        <Route />
        <HomeScreen />
      </NavProvider>,
    );
    expect(await screen.findByText(/Your online game with Alice is still going\./)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to that game' }));
    await waitFor(() => expect(screen.getByTestId('route').textContent).toBe('joinOnline'));
  });

  it('says nothing when no online game is open', async () => {
    stubSession(null);
    render(
      <NavProvider initial={{ screen: 'home' }}>
        <HomeScreen />
      </NavProvider>,
    );
    await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Back to that game' })).toBeNull();
  });
});
