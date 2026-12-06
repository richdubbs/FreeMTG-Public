/**
 * The top navigation bar of every screen except the game (which has its own bar): the 3D DigiDice logo (goes Home) and the tabs Play, Decks, Replays,
 * Images, Settings and About, Arena-style (RPL-1, replays design 10: Replays next to Decks). The current screen's tab is raised and lit (aria-current="page"). Tabs are real buttons, so Tab / Enter / Space work;
 * choosing one replaces the screen (Back from it goes Home).
 *
 * Over a game (opened from the game's Menu), every tab but Play still works and the game stays where it is, under the screen (nav.open); Play becomes
 * "Back to game".
 *
 * The bar always fits the window: when the full bar is wider than it (a narrow window, or a larger text size), `data-fit` picks the first compact
 * level that fits (app.css), measured again whenever the bar or its tabs change size.
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Logo3D } from '../branding/Logo3D';
import { AboutIcon, DecksIcon, PlayIcon, ReplaysIcon, SettingsIcon } from './icons';
import { useNav, type Route, type ScreenName } from './nav';
import './app.css';

interface Tab {
  label: string;
  route: Route;
  icon: ReactNode;
  /** Screens this tab stays lit for. */
  screens: ScreenName[];
}

const TABS: Tab[] = [
  { label: 'Play', route: { screen: 'newGame' }, icon: <PlayIcon />, screens: ['newGame', 'hostOnline', 'joinOnline', 'hosted'] },
  { label: 'Decks', route: { screen: 'decks' }, icon: <DecksIcon />, screens: ['decks', 'deckbuilder'] },
  { label: 'Replays', route: { screen: 'replays' }, icon: <ReplaysIcon />, screens: ['replays'] },
  { label: 'Settings', route: { screen: 'settings' }, icon: <SettingsIcon />, screens: ['settings'] },
  { label: 'About', route: { screen: 'about' }, icon: <AboutIcon />, screens: ['about'] },
];

const FIT_LEVELS = 3;

/** Sets the bar's `data-fit` to the first level (0 = full bar) at which nothing runs past its right edge. */
export function fitNav(el: HTMLElement): void {
  for (let level = 0; level <= FIT_LEVELS; level++) {
    el.dataset.fit = String(level);
    if (level === FIT_LEVELS || el.scrollWidth <= el.clientWidth) return;
  }
}

export function TopNav() {
  const nav = useNav();
  const current = nav.route.screen;
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    fitNav(el);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => fitNav(el));
    observer.observe(el);
    const tabs = el.querySelector('.app-nav-tabs');
    if (tabs) observer.observe(tabs);
    return () => observer.disconnect();
  }, [current, nav.inGame]);
  return (
    <header className="app-nav" ref={bar}>
      <button type="button" className="app-nav-home" aria-label="Home" onClick={() => current !== 'home' && nav.open({ screen: 'home' })}>
        <Logo3D size={36} decorative track="parent" />
        <span className="app-nav-name" aria-hidden="true">
          Free<b>MTG</b>
        </span>
      </button>
      <nav className="app-nav-tabs" aria-label="Sections">
        {nav.inGame && (
          <button type="button" className="app-nav-tab app-nav-tab-game" onClick={nav.toGame}>
            <PlayIcon />
            <span>Back to game</span>
          </button>
        )}
        {TABS.filter((t) => !(nav.inGame && t.label === 'Play')).map((t) => {
          const active = t.screens.includes(current);
          return (
            <button
              key={t.label}
              type="button"
              className={active ? 'app-nav-tab app-nav-tab-active' : 'app-nav-tab'}
              {...(active ? { 'aria-current': 'page' as const } : {})}
              onClick={() => current !== t.route.screen && nav.open(t.route)}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
