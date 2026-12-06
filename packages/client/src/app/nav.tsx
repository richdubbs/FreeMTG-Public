/**
 * State-based navigation (no router, docs/design/m8-client.md "Dependencies"): the current route lives in React state with a back stack. Screens call
 * `useNav().go(...)`. Routes carry their own parameters; a game route carries its connection. A change of screen plays ui.navigate.
 *
 * RPL-1 (replays design 7.1): a game whose route leaves the back stack (Home, New game, another tab, a rematch) has left the game screen for good, and
 * its replay is saved then (replays/live.ts; Settings, About and the other screens the game's Menu opens keep it on the stack, so they do not). Soon after the page opens, the games
 * a closed tab or a crash left unfinished become abandoned replays (replays/record.ts), where the browser has IndexedDB to keep them in. A replay being
 * watched whose route leaves the back stack is disposed then: its clock, its background indexing and its check stop (replays/viewer/controllerOf.ts,
 * which brings no replay code into this chunk). A game running in the game worker is stopped then too and its worker closed
 * (connection/closeGame.ts, a leaf module).
 *
 * The address follows the screen (`#/settings`, `#/decks/<id>`, ...; `hashOf`): the browser's Back and Forward move between screens (popstate), and a
 * reload opens the same screen (a game cannot be reopened: its address opens Home). While a game is in progress on the screen, Back stays on it and asks
 * through the game's own Leave question (`guardBrowserBack`).
 *
 * The page title follows the screen too (`screenTitle`: "Decks - FreeMTG by DigiDice"): the browser tab and the desktop app's window and taskbar
 * button say where the player is. A "Your move" mark at its start (game/tabTitle.ts) is kept.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { sfx } from '../audio/sfx';
import { closeGame } from '../connection/closeGame';
import type { GameConnection } from '../connection/GameConnection';
import type { PlayerSleeves } from '../board/sleeves';
import type { GamePrintings } from '../game/printings';
import type { HostedLink } from '../hosted/HostedLink';
import type { OnlineLink } from '../online/OnlineLink';
import type { GameSetup } from '../game/NewGameScreen';
import { YOUR_MOVE_PREFIX } from '../game/tabTitle';
import { leftGameScreen } from '../replays/live';
import { replayControllerOf } from '../replays/viewer/controllerOf';
import { whileLoading } from '../screens/homeMotion';

export type Route =
  | { screen: 'home' }
  | { screen: 'decks' }
  | { screen: 'deckbuilder'; deckId?: string }
  /** RPL-1 (replays design 10): the replay library. Watching a replay opens the game route with a replay connection. */
  | { screen: 'replays' }
  /** M11-2: `deckId` opens New game with that deck for player 1 (the deckbuilder's "Play this deck"). */
  | { screen: 'newGame'; deckId?: string; setup?: GameSetup }
  /** Milestone 9: host or join an online game (online/HostScreen.tsx, online/JoinScreen.tsx). */
  | { screen: 'hostOnline' }
  | { screen: 'joinOnline' }
  /** Milestone 13 (hosted design 12): play on the DigiDice server: a private table by invite code, its waiting room and ready check (hosted/room/HostedScreen.tsx). */
  | { screen: 'hosted' }
  /**
   * `rematch`, when the screen that opened the game can start the same game again, makes a fresh connection (the game screen never builds one).
   * `online`: the link of an online game (milestone 9), for what the game screen adds online: Leave ends the game for both sides, the host's consent to
   * the guest's adjustments by hand, chat. It holds only what the local server sends this player (its own view, CR 400.2).
   * `sleeves`: each player's deck sleeve for their card backs (board/sleeves.tsx); absent, everyone has the classic back.
   * `setup`: what New game started the game with, for a rematch with other decks (the end screen's "Change decks" opens New game with it).
   * `hosted` (milestone 13): the link of a game on the DigiDice server, for what the game screen adds there: the clocks and the rope, the server's notices,
   * chat, the approval of other players' adjustments by hand, the result with its placements; Leave concedes the game and leaves the table.
   */
  | { screen: 'game'; connection: GameConnection; rematch?: () => GameConnection; online?: OnlineLink; hosted?: HostedLink; sleeves?: PlayerSleeves; printings?: GamePrintings; setup?: GameSetup }
  | { screen: 'settings' }
  | { screen: 'about' };

export type ScreenName = Route['screen'];

/** The address of each screen that has no parameters (the part after `#/`). */
const PATHS: Partial<Record<ScreenName, string>> = {
  home: '',
  decks: 'decks',
  replays: 'replays',
  newGame: 'play',
  hostOnline: 'play/host',
  joinOnline: 'play/join',
  hosted: 'play/table',
  settings: 'settings',
  about: 'about',
  game: 'game',
};

/** The address (hash) of a screen. */
export function hashOf(route: Route): string {
  if (route.screen === 'deckbuilder') return route.deckId !== undefined ? `#/decks/${encodeURIComponent(route.deckId)}` : '#/decks/new';
  return `#/${PATHS[route.screen] ?? ''}`;
}

/** The screen an address opens: null for a game (it cannot be reopened from its address) or an address that is not a screen. */
export function routeOfHash(hash: string): Route | null {
  const path = hash.replace(/^#\/?/, '').replace(/\/+$/, '');
  if (path === 'decks/new') return { screen: 'decks' };
  const deck = /^decks\/(.+)$/.exec(path);
  if (deck) {
    try {
      return { screen: 'deckbuilder', deckId: decodeURIComponent(deck[1]!) };
    } catch {
      return null;
    }
  }
  for (const [screen, p] of Object.entries(PATHS) as [ScreenName, string][]) {
    if (p === path && screen !== 'game') return { screen } as Route;
  }
  return null;
}

export const APP_TITLE = 'FreeMTG by DigiDice';

/** Each screen's name in the page title; Home has none (the title is just the app's name). */
const SCREEN_TITLES: Record<ScreenName, string> = {
  home: '',
  decks: 'Decks',
  deckbuilder: 'Deck builder',
  replays: 'Replays',
  newGame: 'New game',
  hostOnline: 'Host an online game',
  joinOnline: 'Join an online game',
  hosted: 'Play on the DigiDice server',
  game: 'Game',
  settings: 'Settings',
  about: 'About',
};

/** The page title of a screen: its name, then the app's name. A game says whether it is a replay or an online game. */
export function screenTitle(route: Route): string {
  let name = SCREEN_TITLES[route.screen];
  if (route.screen === 'game') name = replayControllerOf(route.connection) ? 'Replay' : route.online || route.hosted ? 'Online game' : 'Game';
  return name ? `${name} - ${APP_TITLE}` : APP_TITLE;
}

/** What the browser's Back does while a game in progress is on the screen (GameScreen sets it); null: Back leaves the screen. */
let backGuard: (() => void) | null = null;

/** While set, the browser's Back (or Forward, or a typed address) does not leave the game screen and calls `ask` instead. Returns the undo. */
export function guardBrowserBack(ask: () => void): () => void {
  backGuard = ask;
  return () => {
    if (backGuard === ask) backGuard = null;
  };
}

export interface Nav {
  route: Route;
  /** Open a screen; the current one goes on the back stack. */
  go(route: Route): void;
  /** Return to the previous screen (Home when there is none). */
  back(): void;
  /** Open a screen and forget the back stack (e.g. leaving a finished game). */
  reset(route?: Route): void;
  /**
   * Switch to a section (the top bar's tabs, the game menu): the same as `reset`, except that a game on the back stack stays there, under the new screen,
   * so the game keeps going and "Back to game" returns to it (every menu stays usable in a game without leaving it).
   */
  open(route: Route): void;
  /** The game on the back stack under the current screen, if any. */
  inGame: boolean;
  /** Return to that game (the screens above it close). */
  toGame(): void;
}

const NavContext = createContext<Nav | null>(null);

/** The connections of the game routes on a back stack. */
const gamesOn = (stack: readonly Route[]): GameConnection[] => stack.flatMap((r) => (r.screen === 'game' ? [r.connection] : []));

/** Where the topmost game route is on a back stack (-1: none). */
const gameIndex = (stack: readonly Route[]): number => stack.map((r) => r.screen).lastIndexOf('game');

/**
 * Once per page, after it has opened: the start-up sweep of unfinished games (replays/record.ts, loaded only then and only with IndexedDB). The home
 * picture pauses while it loads and runs.
 */
let sweepScheduled = false;
function scheduleReplaySweep(): void {
  if (sweepScheduled || typeof indexedDB === 'undefined') return;
  sweepScheduled = true;
  setTimeout(() => {
    void whileLoading(import('../replays/record').then((m) => m.sweepOnStart())).catch((e: unknown) => console.error('[Replays] start-up sweep', e));
  }, 2000);
}

export function NavProvider({ initial, children }: { initial?: Route; children: ReactNode }) {
  const [stack, setStack] = useState<Route[]>(() => [initial ?? routeOfHash(window.location.hash) ?? { screen: 'home' }]);
  // The stack as the last change left it: each change is worked out here, not in a state updater, so its sound (ui.navigate when the screen changes)
  // plays once and within the click that asked for it (audio/uiSounds.ts then leaves out the generic click).
  const current = useRef(stack);
  // Back plays the sweep mirrored (right to left), the way the screen goes.
  const change = useCallback((next: (s: Route[]) => Route[], backwards = false) => {
    const before = current.current;
    const after = next(before);
    current.current = after;
    if (before[before.length - 1]!.screen !== after[after.length - 1]!.screen) sfx('ui.navigate', backwards ? { mirror: true } : undefined);
    setStack(after);
    const still = new Set(gamesOn(after));
    for (const c of gamesOn(before)) {
      if (still.has(c)) continue;
      leftGameScreen(c);
      replayControllerOf(c)?.dispose();
      closeGame(c);
    }
  }, []);
  useEffect(scheduleReplaySweep, []);
  const go = useCallback((route: Route) => change((s) => [...s, route]), [change]);
  const back = useCallback(() => change((s) => (s.length > 1 ? s.slice(0, -1) : [{ screen: 'home' }]), true), [change]);
  const reset = useCallback((route: Route = { screen: 'home' }) => change(() => [route]), [change]);
  const open = useCallback(
    (route: Route) =>
      change((s) => {
        const game = gameIndex(s);
        return game < 0 ? [route] : [...s.slice(0, game + 1), route];
      }),
    [change],
  );
  const toGame = useCallback(
    () =>
      change((s) => {
        const game = gameIndex(s);
        return game < 0 ? s : s.slice(0, game + 1);
      }, true),
    [change],
  );
  const route = stack[stack.length - 1]!;
  // The address follows the screen: the first screen replaces the page's entry, every later change of address adds one (Back returns to it).
  const addressed = useRef(false);
  useEffect(() => {
    const hash = hashOf(route);
    if (window.location.hash === hash) {
      addressed.current = true;
      return;
    }
    if (addressed.current) window.history.pushState(null, '', hash);
    else window.history.replaceState(window.history.state, '', hash);
    addressed.current = true;
  }, [route]);
  useEffect(() => {
    document.title = (document.title.startsWith(YOUR_MOVE_PREFIX) ? YOUR_MOVE_PREFIX : '') + screenTitle(route);
  }, [route]);
  // Back, Forward or a typed address: open that screen (a game on the back stack stays under it, as with the tabs).
  useEffect(() => {
    const onPop = () => {
      const s = current.current;
      const top = s[s.length - 1]!;
      const hash = window.location.hash;
      if (hash === hashOf(top)) return;
      if (top.screen === 'game' && backGuard) {
        window.history.pushState(null, '', hashOf(top));
        backGuard();
        return;
      }
      if (hash === '#/game') {
        if (gameIndex(s) >= 0) change((st) => st.slice(0, gameIndex(st) + 1), true);
        else window.history.replaceState(null, '', hashOf(top));
        return;
      }
      const target = routeOfHash(hash) ?? { screen: 'home' };
      // A replay or a finished game on the screen is left, as its own Leave does.
      if (top.screen === 'game') {
        change(() => [target], true);
        return;
      }
      change((st) => {
        const game = gameIndex(st);
        return game < 0 ? [target] : [...st.slice(0, game + 1), target];
      }, true);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [change]);
  const inGame = route.screen !== 'game' && gameIndex(stack) >= 0;
  const nav = useMemo(() => ({ route, go, back, reset, open, inGame, toGame }), [route, go, back, reset, open, inGame, toGame]);
  return <NavContext.Provider value={nav}>{children}</NavContext.Provider>;
}

/** The navigation, or null outside a NavProvider (a component also rendered on its own, as the end screen is in tests). */
export function useOptionalNav(): Nav | null {
  return useContext(NavContext);
}

export function useNav(): Nav {
  const nav = useContext(NavContext);
  if (!nav) throw new Error('useNav must be used inside <NavProvider>');
  return nav;
}
