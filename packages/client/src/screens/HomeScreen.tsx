/**
 * Title screen (branding slot 1, docs/design/m8-client.md screen 1): the big 3D DigiDice logo, "FreeMTG by DigiDice", a big Play slab and the other menu
 * entries; the disclaimer is in the footer below. Behind it the room comes alive (HomeBackdrop): light cycles on the grid, pulses, flares and motes; sparks
 * orbit the logo's rings and a glint sweeps the Play slab. A UI profile on the LCARS template shows its space battle instead (profiles/SpaceBattle.tsx),
 * one on Reality Fracture its broken mirror (profiles/FractureScene.tsx).
 * Under the menu, the Recent area (HomeRecent): the last decks played and the last games, with Play again, Replay and Continue.
 * In the upper left, how many cards the rules engine plays fully (HomeProgress).
 */
import type { ReactNode } from 'react';
import { AboutIcon, DecksIcon, PlayIcon, ReplaysIcon, SettingsIcon } from '../app/icons';
import { useNav, type Route } from '../app/nav';
import { sanctumMusic, useSanctumMusicState } from '../audio/sanctumMusic';
import { AppTitle, DonateLink } from '../branding/Branding';
import { Logo3D } from '../branding/Logo3D';
import { HomeBackdrop } from './HomeBackdrop';
import { HomePlaneScene } from './HomePlaneScene';
import { HomeProgress } from './HomeProgress';
import { FractureScene } from '../profiles/FractureScene';
import { SpaceBattle } from '../profiles/SpaceBattle';
import { useActiveProfile } from '../profiles/useProfiles';
import { homePlaneStore, useHomePlane } from './planes/types';
import { dismissUnfinished, useUnfinishedGames } from '../replays/unfinishedNotice';
import { useSettings } from '../settings/useSettings';
import { homePictureStill } from './homeMotion';
import { OpenGameNote } from '../online/OpenGameNote';
import './screens.css';
import { SanctumHallScene } from './SanctumHallScene';

const SECONDARY: { label: string; route: Route; icon: ReactNode }[] = [
  { label: 'Decks', route: { screen: 'decks' }, icon: <DecksIcon /> },
  { label: 'Replays', route: { screen: 'replays' }, icon: <ReplaysIcon /> },
  { label: 'Settings', route: { screen: 'settings' }, icon: <SettingsIcon /> },
  { label: 'About', route: { screen: 'about' }, icon: <AboutIcon /> },
];

export function HomeScreen() {
  const nav = useNav();
  const { look } = useActiveProfile();
  const planeState = useHomePlane();
  const unfinished = useUnfinishedGames();
  const showPlanes = look.scene && (look.template === 'sanctum' || planeState.overrideTemplate);
  const { homePicture } = useSettings();
  const still = !look.motion || homePictureStill(homePicture);
  const watch = homePicture === 'auto';

  return (
    <div className="screen home">
      {showPlanes && look.template === 'sanctum' ? (
        <SanctumHallScene plane={planeState.plane} cycle={planeState.cycle} still={still} watch={watch} onCyclePlane={() => homePlaneStore().advancePlane()} />
      ) : showPlanes ? (
        <HomePlaneScene
          plane={planeState.plane}
          cycle={planeState.cycle}
          still={still}
          watch={watch}
          onCyclePlane={() => homePlaneStore().advancePlane()}
        />
      ) : look.template === 'lcars' ? (
        look.scene && <SpaceBattle still={still} watch={watch} />
      ) : look.template === 'fracture' ? (
        look.scene && <FractureScene colors={{ mind: look.colors.mind!, echo: look.colors.echo!, memory: look.colors.memory!, void: look.colors.void! }} still={still} watch={watch} />
      ) : (
        <HomeBackdrop still={still} watch={watch} />
      )}
      <div className="home-hero">
        <div className="home-emblem">
          <Logo3D size={232} track="window" shadow className="home-logo" />
          <span className="home-orbit home-orbit-inner" aria-hidden="true" />
          <span className="home-orbit home-orbit-outer" aria-hidden="true" />
        </div>
        <AppTitle as="h1" className="home-title neon-title" />
      </div>
      <nav className="home-menu" aria-label="Main menu">
        {/* Over a game (its Menu opened Home): the game goes on, so Play returns to it instead of starting another. */}
        <button type="button" className="button-primary home-play" onClick={() => (nav.inGame ? nav.toGame() : nav.go({ screen: 'newGame' }))}>
          <PlayIcon size={26} />
          {nav.inGame ? 'Back to game' : 'Play'}
        </button>
        <div className="home-secondary">
          {SECONDARY.map((m) => (
            <button key={m.label} type="button" onClick={() => nav.go(m.route)}>
              {m.icon}
              {m.label}
            </button>
          ))}
          <DonateLink />
        </div>
      </nav>
      <UnfinishedGamesNote />
      {/* A closed or reloaded tab: an online game the local server still runs is offered back here too, not only on the Play screen. */}
      {!nav.inGame && <OpenGameNote className="home-unfinished home-open-online hud-panel" />}
      <HomeProgress />
      {look.template === 'sanctum' && <SanctumMusicToggle />}
    </div>
  );
}

/** Compact music checkbox on the Arcane Sanctum Home screen (synced with Settings -> Sound). */
function SanctumMusicToggle() {
  const music = useSanctumMusicState();
  return (
    <label className={`home-music-toggle hud-panel${music.playing ? ' is-playing' : ''}`}>
      <input
        type="checkbox"
        checked={music.enabled}
        onChange={(e) => sanctumMusic().setEnabled(e.target.checked)}
      />
      <svg viewBox="0 0 24 24" className="home-music-icon" aria-hidden="true">
        <path
          d="M9 18V6.2l10-2.2V16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="6.5" cy="18" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
        <circle cx="16.5" cy="16" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
      </svg>
      <span>Music</span>
    </label>
  );
}

/**
 * After a reload or a closed tab or window: the games left unfinished cannot be continued (a game runs only in the page that started it); they were
 * kept as replays. Says so once, with the way to them.
 */
export function UnfinishedGamesNote() {
  const nav = useNav();
  const titles = useUnfinishedGames();
  if (titles.length === 0) return null;
  const which = titles.length === 1 ? `Your game “${titles[0]}” was` : `${titles.length} games (${titles.map((t) => `“${t}”`).join(', ')}) were`;
  return (
    <section className="home-unfinished hud-panel" role="status" aria-label="Unfinished game">
      <p>
        {which} closed before {titles.length === 1 ? 'it' : 'they'} ended: the page was reloaded or closed, or the app was closed. A game cannot be
        continued after that. {titles.length === 1 ? 'It is' : 'They are'} kept as {titles.length === 1 ? 'a replay' : 'replays'} on the Replays screen
        (marked Abandoned).
      </p>
      <div className="home-unfinished-actions">
        <button
          type="button"
          onClick={() => {
            dismissUnfinished();
            nav.go({ screen: 'replays' });
          }}
        >
          Open Replays
        </button>
        <button type="button" className="button-link" onClick={dismissUnfinished}>
          OK
        </button>
      </div>
    </section>
  );
}
