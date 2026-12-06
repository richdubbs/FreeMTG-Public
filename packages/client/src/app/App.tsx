/**
 * The app shell: navigation state, the top navigation bar, the current screen, and the footer (branding slot 6) on every screen except the game, which has
 * its own bar.
 *
 * Home and About load with the page; every other screen is its own chunk, loaded when it is first opened (the rules engine and the card screens are most
 * of the code, and Home needs none of it).
 */
import { lazy, Suspense, useEffect, useRef, type RefObject } from 'react';
import { sanctumMusic } from '../audio/sanctumMusic';
import { useActiveProfile } from '../profiles/useProfiles';
import { AboutScreen } from '../screens/AboutScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { whileLoading } from '../screens/homeMotion';
import { Footer } from './Footer';
import { TopNav } from './TopNav';
import { NavProvider, useNav, type Route } from './nav';

/**
 * The lazily loaded screens' chunks (each one loaded by its screen's first use, or all at once by `preloadScreens`). The home picture pauses while
 * one loads (homeMotion.ts).
 */
const chunks = {
  decks: () => whileLoading(import('../decks/DecksScreen')),
  deckbuilder: () => whileLoading(import('../decks/DeckbuilderScreen')),
  newGame: () => whileLoading(import('../game/NewGameScreen')),
  game: () => whileLoading(import('../game/GameScreen')),
  host: () => whileLoading(import('../online/HostScreen')),
  join: () => whileLoading(import('../online/JoinScreen')),
  hosted: () => whileLoading(import('../hosted/room/HostedScreen')),
  settings: () => whileLoading(import('../settings/SettingsScreen')),
  replays: () => whileLoading(import('../replays/ReplaysScreen')),
};

const DecksScreen = lazy(() => chunks.decks().then((m) => ({ default: m.DecksScreen })));
const DeckbuilderScreen = lazy(() => chunks.deckbuilder().then((m) => ({ default: m.DeckbuilderScreen })));
const NewGameScreen = lazy(() => chunks.newGame().then((m) => ({ default: m.NewGameScreen })));
const GameScreen = lazy(() => chunks.game().then((m) => ({ default: m.GameScreen })));
const HostScreen = lazy(() => chunks.host().then((m) => ({ default: m.HostScreen })));
const JoinScreen = lazy(() => chunks.join().then((m) => ({ default: m.JoinScreen })));
const HostedScreen = lazy(() => chunks.hosted().then((m) => ({ default: m.HostedScreen })));
const SettingsScreen = lazy(() => chunks.settings().then((m) => ({ default: m.SettingsScreen })));
const ReplaysScreen = lazy(() => chunks.replays().then((m) => ({ default: m.ReplaysScreen })));

/**
 * Loads every lazily loaded screen's chunk now (the same modules the screens load on first use). Tests await it in a hook with its own timeout, so
 * loading and transforming the engine on a busy machine is not counted against a test's or a `findBy`'s timeout.
 */
export async function preloadScreens(): Promise<void> {
  await Promise.all(Object.values(chunks).map((load) => load()));
}

function CurrentScreen({ route }: { route: Route }) {
  switch (route.screen) {
    case 'home':
      return <HomeScreen />;
    case 'decks':
      return <DecksScreen />;
    case 'deckbuilder':
      return <DeckbuilderScreen {...(route.deckId !== undefined ? { deckId: route.deckId } : {})} />;
    case 'replays':
      return <ReplaysScreen />;
    case 'newGame':
      return <NewGameScreen {...(route.deckId !== undefined ? { deckId: route.deckId } : {})} {...(route.setup ? { setup: route.setup } : {})} />;
    case 'hostOnline':
      return <HostScreen />;
    case 'joinOnline':
      return <JoinScreen />;
    case 'hosted':
      return <HostedScreen />;
    case 'game':
      return (
        <GameScreen
          connection={route.connection}
          {...(route.rematch ? { rematch: route.rematch } : {})}
          {...(route.online ? { online: route.online } : {})}
          {...(route.hosted ? { hosted: route.hosted } : {})}
          {...(route.sleeves ? { sleeves: route.sleeves } : {})}
          {...(route.printings ? { printings: route.printings } : {})}
          {...(route.setup ? { setup: route.setup } : {})}
        />
      );
    case 'settings':
      return <SettingsScreen />;
    case 'about':
      return <AboutScreen />;
  }
}

/** What the screen's first open is loading, for the message shown until its code is ready ("Loading your decks…"). */
const LOADING: Partial<Record<Route['screen'], string>> = {
  decks: 'your decks',
  deckbuilder: 'the deck builder',
  newGame: 'the Play screen',
  game: 'the game',
  hostOnline: 'online play',
  joinOnline: 'online play',
  hosted: 'online play',
  settings: 'settings',
  replays: 'replays',
};

/** The message shown while a screen's code loads. */
export const loadingMessage = (screen: Route['screen']): string => (LOADING[screen] === undefined ? 'Loading…' : `Loading ${LOADING[screen]}…`);

/**
 * When another screen opens (not the first one, not a game: the game has its own focus), the keyboard focus goes to the new screen's title, so a screen
 * reader says which screen opened and the next Tab starts in it. Left alone when the new screen already put the focus somewhere in it. A screen that is
 * still loading gets the focus when its title appears.
 */
function useFocusNewScreen(route: Route): RefObject<HTMLElement> {
  const main = useRef<HTMLElement>(null);
  const shown = useRef(route);
  useEffect(() => {
    if (shown.current === route) return;
    shown.current = route;
    const root = main.current;
    if (!root || route.screen === 'game') return;
    /** The title given the focus; a screen that swaps its loading view for the real one replaces it, and the new one gets it. */
    let placed: HTMLElement | null = null;
    // The control that opened the screen can still have the focus for a moment (the old screen is hidden, not yet gone): that is not the new screen's.
    const opener = root.contains(document.activeElement) ? document.activeElement : null;
    const settled = (): boolean => {
      const now = document.activeElement;
      const lost = now === null || now === document.body || now === opener || !!now.closest('[style*="display: none"]');
      if (placed && (placed.isConnected || !lost)) return now !== placed;
      if (!lost && root.contains(now)) return true;
      // The screen that is closing can still be in the page, hidden, while the new one loads: only a title that is shown counts.
      const title = [...root.querySelectorAll<HTMLElement>('h1')].find((h) => !h.closest('[hidden], [style*="display: none"]'));
      if (!title) return false;
      if (!title.hasAttribute('tabindex')) title.setAttribute('tabindex', '-1');
      title.focus({ preventScroll: true });
      if (document.activeElement === title) placed = title;
      return false;
    };
    if (settled()) return;
    // Watched until the player moves on (the focus leaves the title) or for a few seconds.
    const watch = new MutationObserver(() => {
      if (settled()) watch.disconnect();
    });
    watch.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden'] });
    const stop = setTimeout(() => watch.disconnect(), 10_000);
    const moved = () => {
      if (placed && document.activeElement !== placed && document.activeElement !== document.body) watch.disconnect();
    };
    document.addEventListener('focusin', moved);
    return () => {
      watch.disconnect();
      clearTimeout(stop);
      document.removeEventListener('focusin', moved);
    };
  }, [route]);
  return main;
}

function Shell() {
  const { route } = useNav();
  const { look } = useActiveProfile();
  const main = useFocusNewScreen(route);
  const sanctumMenu = look.template === 'sanctum' && route.screen !== 'game';

  useEffect(() => {
    if (!sanctumMenu) return;
    return sanctumMusic().hold();
  }, [sanctumMenu]);

  useEffect(() => {
    if (!sanctumMenu) return;
    // On non-Home Sanctum screens, settle into a warm, balanced contemplative intensity.
    if (route.screen !== 'home') sanctumMusic().setIntensity(0.32, 0.08, 0);
  }, [sanctumMenu, route.screen]);

  return (
    <div className="app" data-screen={route.screen}>
      {route.screen !== 'game' && <TopNav />}
      <main className="app-main" ref={main}>
        <Suspense
          fallback={
            <p className="screen" role="status">
              {loadingMessage(route.screen)}
            </p>
          }
        >
          <CurrentScreen route={route} />
        </Suspense>
      </main>
      {route.screen !== 'game' && <Footer />}
    </div>
  );
}

export function App({ initial }: { initial?: Route }) {
  return (
    <NavProvider {...(initial ? { initial } : {})}>
      <Shell />
    </NavProvider>
  );
}
