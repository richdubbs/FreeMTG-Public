/** Each screen has its own address: Back and Forward move between screens, a reload opens the same screen, a game in progress asks before Back leaves it. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fitNav } from '../src/app/TopNav';
import { APP_TITLE, guardBrowserBack, hashOf, NavProvider, routeOfHash, screenTitle, useNav } from '../src/app/nav';

function Where() {
  const nav = useNav();
  return (
    <div>
      <p data-testid="screen">{nav.route.screen + (nav.route.screen === 'deckbuilder' ? `:${nav.route.deckId ?? ''}` : '')}</p>
      <button type="button" onClick={() => nav.open({ screen: 'settings' })}>settings</button>
      <button type="button" onClick={() => nav.open({ screen: 'about' })}>about</button>
      <button type="button" onClick={() => nav.go({ screen: 'deckbuilder', deckId: 'd 1' })}>deck</button>
    </div>
  );
}

const shown = () => screen.getByTestId('screen').textContent;

/** The browser's Back: jsdom moves the history and fires popstate asynchronously. */
async function browserBack(): Promise<void> {
  await act(async () => {
    const popped = new Promise((r) => window.addEventListener('popstate', r, { once: true }));
    window.history.back();
    await popped;
  });
}

describe('the page title names the screen (the browser tab, and the desktop app window and taskbar)', () => {
  it('names each screen before the app name; Home is the app name alone', () => {
    expect(screenTitle({ screen: 'home' })).toBe(APP_TITLE);
    expect(screenTitle({ screen: 'decks' })).toBe('Decks - FreeMTG by DigiDice');
    expect(screenTitle({ screen: 'deckbuilder', deckId: 'x' })).toBe('Deck builder - FreeMTG by DigiDice');
    expect(screenTitle({ screen: 'newGame' })).toBe('New game - FreeMTG by DigiDice');
    expect(screenTitle({ screen: 'settings' })).toBe('Settings - FreeMTG by DigiDice');
  });

  it('follows the screen as the player moves, and keeps a "Your move" mark', () => {
    document.title = APP_TITLE;
    window.history.replaceState(null, '', '#/');
    render(
      <NavProvider>
        <Where />
      </NavProvider>,
    );
    expect(document.title).toBe(APP_TITLE);
    fireEvent.click(screen.getByText('settings'));
    expect(document.title).toBe('Settings - FreeMTG by DigiDice');
    document.title = `Your move - ${document.title}`;
    fireEvent.click(screen.getByText('about'));
    expect(document.title).toBe('Your move - About - FreeMTG by DigiDice');
    document.title = APP_TITLE;
  });
});

describe('screen addresses', () => {
  it('every screen without parameters reads back from its own address; a game and unknown addresses are not reopened', () => {
    for (const screenName of ['home', 'decks', 'replays', 'newGame', 'hostOnline', 'joinOnline', 'hosted', 'settings', 'about'] as const) {
      const route = { screen: screenName } as const;
      expect(routeOfHash(hashOf(route))).toEqual(route);
    }
    expect(routeOfHash(hashOf({ screen: 'deckbuilder', deckId: 'a/b c' }))).toEqual({ screen: 'deckbuilder', deckId: 'a/b c' });
    expect(routeOfHash('#/decks/new')).toEqual({ screen: 'decks' });
    expect(routeOfHash('#/game')).toBeNull();
    expect(routeOfHash('#/nowhere')).toBeNull();
    expect(routeOfHash('')).toEqual({ screen: 'home' });
  });

  it('the address follows the screen, Back returns to the previous screen, and a reload opens the screen in the address', async () => {
    const first = render(
      <NavProvider>
        <Where />
      </NavProvider>,
    );
    expect(window.location.hash).toBe('#/');
    fireEvent.click(screen.getByText('settings'));
    expect(window.location.hash).toBe('#/settings');
    fireEvent.click(screen.getByText('about'));
    expect(window.location.hash).toBe('#/about');
    await browserBack();
    expect(shown()).toBe('settings');
    expect(window.location.hash).toBe('#/settings');
    fireEvent.click(screen.getByText('deck'));
    expect(window.location.hash).toBe('#/decks/d%201');
    first.unmount();
    // a reload: a new page on the same address
    render(
      <NavProvider>
        <Where />
      </NavProvider>,
    );
    expect(shown()).toBe('deckbuilder:d 1');
  });

  it('a guard does not hold Back on a screen that is not a game', async () => {
    render(
      <NavProvider>
        <Where />
      </NavProvider>,
    );
    fireEvent.click(screen.getByText('settings'));
    fireEvent.click(screen.getByText('about'));
    // stands in for the game screen, whose route cannot be built without a connection: the guard only acts when the game is on the screen
    let asked = 0;
    const unguard = guardBrowserBack(() => asked++);
    await browserBack();
    expect(asked).toBe(0); // not a game screen: Back moves as usual
    expect(shown()).toBe('settings');
    unguard();
  });
});

describe('the top bar always fits the window', () => {
  it('picks the first compact level at which the bar no longer runs past its edge', () => {
    const bar = document.createElement('header');
    // jsdom does no layout: a bar 906 px wide in full, 700 px at level 1, in a 768 px window
    Object.defineProperty(bar, 'clientWidth', { value: 768 });
    Object.defineProperty(bar, 'scrollWidth', { get: () => (bar.dataset.fit === '0' ? 906 : 700) });
    fitNav(bar);
    expect(bar.dataset.fit).toBe('1');
    const wide = document.createElement('header');
    Object.defineProperty(wide, 'clientWidth', { value: 1280 });
    Object.defineProperty(wide, 'scrollWidth', { value: 1280 });
    fitNav(wide);
    expect(wide.dataset.fit).toBe('0');
    const tiny = document.createElement('header');
    Object.defineProperty(tiny, 'clientWidth', { value: 200 });
    Object.defineProperty(tiny, 'scrollWidth', { value: 400 });
    fitNav(tiny);
    expect(tiny.dataset.fit).toBe('3');
  });
});
