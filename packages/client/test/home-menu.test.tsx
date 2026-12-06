// Home's own menu names every place a returning player goes, in words: on a phone the top bar shows only pictures, so the menu is where the names are.
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NavProvider, useNav } from '../src/app/nav';
import { HomeScreen } from '../src/screens/HomeScreen';

function Where() {
  return <span data-testid="screen">{useNav().route.screen}</span>;
}

describe('Home menu', () => {
  it('lists Play, Decks, Replays, Settings and About as visible words, in the top bar order', () => {
    render(
      <NavProvider>
        <HomeScreen />
      </NavProvider>,
    );
    const menu = screen.getByRole('navigation', { name: 'Main menu' });
    const labels = within(menu)
      .getAllByRole('button')
      .map((b) => b.textContent?.trim());
    expect(labels).toEqual(['Play', 'Decks', 'Replays', 'Settings', 'About']);
  });

  it('Replays opens the Replays screen', () => {
    render(
      <NavProvider>
        <HomeScreen />
        <Where />
      </NavProvider>,
    );
    const menu = screen.getByRole('navigation', { name: 'Main menu' });
    fireEvent.click(within(menu).getByRole('button', { name: 'Replays' }));
    expect(screen.getByTestId('screen').textContent).toBe('replays');
  });
});
