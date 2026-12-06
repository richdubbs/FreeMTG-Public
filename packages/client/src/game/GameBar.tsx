/**
 * The game's top bar (branding slot 3, docs/design/branding.md): the Menu button with the DigiDice logo mark (Home, Decks, Replays, Images, Settings, About, a quick mute, Keys, Report a bug and a quiet
 * Donate only when brand.json has a URL), the turn, active player and step, Undo (hot-seat), Concede and Leave. Concede and Leave ask first.
 *
 * While the hot-seat pass cover is up (`covered`) the bar sits inside the cover and shows only Concede (CR 104.3a: at any time) and Leave: nothing of
 * the game, not even the turn.
 *
 * A confirm or the menu takes the keyboard focus when it opens; Esc closes it (and nothing else: the prompt's Esc = Cancel does not also fire) and
 * gives the focus back to the button that opened it. A panel opening or folding away is heard (ui.open, ui.close). While one is open the bar says which
 * (`data-open`), and stacks over the whole board, the decision stage included (game.css).
 */
import type { GameView, PlayerId } from '@openmtg/engine';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { BRAND, type Brand } from '../branding/brand';
import { DonateLink } from '../branding/Branding';
import { Logo3D } from '../branding/Logo3D';
import type { KeyGroup } from './keyList';
import { STEP_LABELS, playerName } from './labels';
import { gameSfx } from './sound';
import { ShortcutAnnouncer } from './shortcutNote';
import { usePlayingStep } from '../board/fx/playingStep';
import type { PlayingStep } from '../board/model';

/** The step as the bar names it; with first strike or double strike in the combat, the two combat damage steps are named apart (CR 510.4). */
function gameBarStep(view: GameView): string {
  const c = view.combat;
  if (view.turn.step === 'combatDamage' && c && c.firstStrikers.length > 0) return c.extraDamageStep ? 'First-strike combat damage' : 'Regular combat damage';
  return STEP_LABELS[view.turn.step];
}

/** The step the bar names: the one a change is playing on the board (combat damage before the new view is shown), else the view's. */
function shownGameBarStep(view: GameView, playing: PlayingStep | null): string {
  if (!playing) return gameBarStep(view);
  if (playing.step === 'combatDamage' && playing.damage) return playing.damage === 'first' ? 'First-strike combat damage' : 'Regular combat damage';
  return STEP_LABELS[playing.step];
}

export interface GameBarProps {
  view: GameView;
  /** Undo is offered only in hot-seat games (online games never undo, docs/design/online.md). */
  undo: { available: boolean; can: boolean; run: () => void; /** Why it is greyed out (GameConnection.undoBlocked), shown as its hint. */ blocked?: string | null };
  /** Players who may concede from this screen (CR 104.3a: at any time). */
  concedable: readonly PlayerId[];
  onConcede: (player: PlayerId) => void;
  onLeave: () => void;
  /**
   * Optional: leaving a running game concedes it (online: the other player is told they won, CR 104.3a), and the Leave dialog says so. Absent
   * or false: the dialog says the game ends and is kept as a replay.
   */
  leaveConcedes?: boolean;
  /** Changes each time the Leave question should open by itself (the browser's Back during the game); 0 or absent: never. */
  askLeave?: number;
  /**
   * M12-5b (optional): the Leave dialog's own words and button, when leaving means something else (the host of a 3-4 player online game concedes and
   * keeps serving the game; a second Leave stops it for everyone). Overrides `leaveConcedes`'s text.
   */
  leaveConfirm?: { text: string; button: string };
  /** Open Settings or About; the game stays where it is (the route keeps its connection). */
  onSettings: () => void;
  onAbout: () => void;
  /**
   * Optional: open Home, Decks, Replays or Images the same way, the game staying where it is (every menu but Play stays usable during
   * a game). Absent: the menu has only Settings and About.
   */
  onOpen?: (screen: MenuScreen) => void;
  /** Inside the hot-seat pass cover: only Concede and Leave. */
  covered?: boolean;
  /** RPL-2 (optional): Leave goes at once, without asking (a replay: nothing is lost by leaving it). Absent or false: Leave asks while the game runs. */
  leaveAtOnce?: boolean;
  /** RPL-4 (optional, replays design 11): the menu's "Report a bug" opens the bug report dialog. Absent: the menu has no such item. */
  onReportBug?: () => void;
  /** Optional: the game screen's keyboard keys (game/keyList.ts). The menu then has "Keys", and ? opens the list. Absent: no such item. */
  keys?: KeyGroup[];
  /** Optional: the menu's quick mute (Settings, Sound effects), with the current state. Absent: no such item. */
  sound?: { on: boolean; set: (on: boolean) => void };
  brand?: Brand;
}

type Panel = 'concede' | 'leave' | 'menu' | 'keys';

export type MenuScreen = 'home' | 'decks' | 'replays';
const MENU_SCREENS: { screen: MenuScreen; label: string }[] = [
  { screen: 'home', label: 'Home' },
  { screen: 'decks', label: 'Decks' },
  { screen: 'replays', label: 'Replays' },
];

export function GameBar({
  view, undo, concedable, onConcede, onLeave, leaveConcedes = false, leaveConfirm, onSettings, onAbout, onOpen, covered = false, leaveAtOnce = false, onReportBug, keys, sound, brand = BRAND, askLeave = 0,
}: GameBarProps) {
  const [open, setOpen] = useState<Panel | null>(null);
  const [undoWhyOpen, setUndoWhyOpen] = useState(false);
  const playing = usePlayingStep(view);
  const concedeButton = useRef<HTMLButtonElement>(null);
  const leaveButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const openers: Record<Panel, RefObject<HTMLButtonElement | null>> = { concede: concedeButton, leave: leaveButton, menu: menuButton, keys: menuButton };
  const first = useRef<HTMLButtonElement>(null);
  const over = view.result !== null;

  const close = (refocus = true) => {
    if (open && refocus) openers[open].current?.focus();
    setOpen(null);
  };

  useEffect(() => {
    if (open === null) return;
    first.current?.focus();
    const opener = openers[open];
    // Capture phase on window: runs before the prompt's own Esc handler, which then never sees this key.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      gameSfx('ui.close');
      opener.current?.focus();
      setOpen(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  // ? opens the list of keys: not while typing (the deck search, a name, the chat), not with Ctrl, Alt or Cmd, not behind the pass cover.
  const hasKeys = keys !== undefined && !covered;
  useEffect(() => {
    if (!hasKeys) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      e.preventDefault();
      setOpen((cur) => {
        if (cur !== 'keys') gameSfx('ui.open');
        return 'keys';
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hasKeys]);

  // Only a new request opens it: the bar is mounted again at each pass cover, with the count it already answered.
  const answeredAsk = useRef(askLeave);
  useEffect(() => {
    if (askLeave === answeredAsk.current) return;
    answeredAsk.current = askLeave;
    gameSfx('ui.open');
    setOpen('leave');
  }, [askLeave]);

  const toggle = (which: Panel) => {
    gameSfx(open === which ? 'ui.close' : 'ui.open');
    if (open === which) close();
    else setOpen(which);
  };
  const keepPlaying = () => {
    gameSfx('ui.close');
    close();
  };
  const turn =
    view.turn.number === 0 ? 'Start of the game' : `Turn ${view.turn.number}: ${playerName(view, view.turn.activePlayer)}, ${shownGameBarStep(view, playing)}${view.designations.dayNight === undefined ? '' : view.designations.dayNight === 'day' ? ' · Day' : ' · Night'}`;
  // M12-4b (m12 design D8, 5.3 item 6; CR 104.3a, 800.4a): in a multiplayer game with more than two players still in it, one player conceding or leaving
  // does not end the game: it goes on for the others.
  // Why Undo is greyed out, as visible text: while there is a reason, Undo looks greyed out but stays clickable, and a click (tap) opens the note.
  const undoWhyText = !covered && undo.available && !undo.can && undo.blocked ? undo.blocked : null;
  // The note closes once Undo is usable again, so a later reason does not open by itself.
  useEffect(() => {
    if (undoWhyText === null) setUndoWhyOpen(false);
  }, [undoWhyText]);
  const goesOn = view.options.multiplayer !== undefined && view.players.filter((p) => !p.hasLost).length > 2;
  /** Only the player at this screen can concede (against the computer, online): the question is asked to them, not "Who concedes?" with one answer. */
  const onlyYou = concedable.length === 1 && concedable[0] === view.viewer;

  return (
    <header className={covered ? 'game-bar game-bar-covered' : 'game-bar'} data-open={open ?? undefined}>
      {!covered && (
        <>
          <button ref={menuButton} type="button" className="game-bar-menu" aria-expanded={open === 'menu'} aria-controls="game-menu" onClick={() => toggle('menu')}>
            <Logo3D size={30} track="parent" />
            <span>Menu</span>
          </button>
          <h1 className="game-bar-title">Game</h1>
          <span className="game-bar-turn" aria-live="polite">
            {turn}
          </span>
        </>
      )}
      <div className="game-bar-actions">
        {!covered && undo.available && (
          <button
            type="button"
            className={undoWhyText !== null ? 'game-bar-undo is-off' : 'game-bar-undo'}
            onClick={undoWhyText !== null ? () => setUndoWhyOpen((o) => !o) : undo.run}
            disabled={!undo.can && undoWhyText === null}
            aria-disabled={undoWhyText !== null ? true : undefined}
            aria-expanded={undoWhyText !== null ? undoWhyOpen : undefined}
            aria-controls={undoWhyText !== null ? 'game-undo-why' : undefined}
            aria-description={undoWhyText ?? undefined}
            aria-keyshortcuts="Z"
          >
            Undo
          </button>
        )}
        {!over && concedable.length > 0 && (
          <button ref={concedeButton} type="button" className="game-bar-concede" onClick={() => toggle('concede')}>
            Concede
          </button>
        )}
        <button ref={leaveButton} type="button" onClick={() => (over || leaveAtOnce ? onLeave() : toggle('leave'))}>
          Leave
        </button>
      </div>
      {undoWhyText !== null && undoWhyOpen && (
        <div id="game-undo-why" className="mark-note game-undo-why" role="note">
          <strong className="mark-note-name">Undo is off:</strong> <span className="mark-note-text">{undoWhyText}</span>
          <button type="button" className="mark-note-close" onClick={() => setUndoWhyOpen(false)}>
            Close
          </button>
        </div>
      )}
      {!covered && <ShortcutAnnouncer />}
      {open === 'menu' && (
        <div id="game-menu" className="game-menu" role="group" aria-label="Game menu">
          {onOpen &&
            MENU_SCREENS.map((m, i) => (
              <button key={m.screen} {...(i === 0 ? { ref: first } : {})} type="button" onClick={() => onOpen(m.screen)}>
                {m.label}
              </button>
            ))}
          <button {...(onOpen ? { 'data-menu-divider': 'true' } : { ref: first })} type="button" onClick={onSettings}>
            Settings
          </button>
          <button type="button" onClick={onAbout}>
            About
          </button>
          {sound && (
            <button
              type="button"
              className="game-menu-sound"
              aria-pressed={!sound.on}
              aria-describedby="game-menu-sound-state"
              onClick={() => {
                if (sound.on) gameSfx('ui.close');
                sound.set(!sound.on);
                if (!sound.on) gameSfx('ui.open');
              }}
            >
              Mute sound
              <small id="game-menu-sound-state">{sound.on ? 'Sound is on' : 'Muted: nothing plays. Press again to hear the game.'}</small>
            </button>
          )}
          {hasKeys && (
            <button type="button" aria-keyshortcuts="?" onClick={() => setOpen('keys')}>
              Keys (?)
            </button>
          )}
          {onReportBug && (
            <button
              type="button"
              data-menu-divider="true"
              onClick={() => {
                // The dialog takes the focus, and gives it back to the Menu button when it closes.
                menuButton.current?.focus();
                setOpen(null);
                onReportBug();
              }}
            >
              Report a bug
            </button>
          )}
          <DonateLink quiet brand={brand} />
        </div>
      )}
      {open === 'keys' && keys && (
        <div className="game-confirm game-keys" role="dialog" aria-labelledby="game-keys-title">
          <div className="game-keys-head">
            <h2 id="game-keys-title">Keys</h2>
            <button ref={first} type="button" className="button-link" onClick={keepPlaying}>
              Close
            </button>
          </div>
          {keys.map((g) => (
            <div key={g.title} className="game-keys-group">
              <h3>{g.title}</h3>
              <dl>
                {g.entries.map((k) => (
                  <div key={`${k.keys}:${k.does}`}>
                    <dt>{k.keys}</dt>
                    <dd>{k.does}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      )}
      {open === 'concede' && (
        <div className="game-confirm" role="dialog" aria-label="Concede">
          <p>
            {onlyYou
              ? goesOn
                ? 'Concede? You lose and leave the game at once; the game goes on for the others.'
                : 'Concede this game? You lose at once.'
              : goesOn
                ? 'Who concedes? That player loses and leaves the game at once; the game goes on for the others.'
                : 'Who concedes? That player loses the game at once.'}
          </p>
          {concedable.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                close(false);
                onConcede(p);
              }}
            >
              {onlyYou ? 'Yes, concede' : `${playerName(view, p)} concedes`}
            </button>
          ))}
          <button ref={first} type="button" className="button-link" onClick={keepPlaying}>
            Keep playing
          </button>
        </div>
      )}
      {open === 'leave' && (
        <div className="game-confirm" role="dialog" aria-label="Leave the game">
          <p>
            {leaveConfirm
              ? leaveConfirm.text
              : leaveConcedes
              ? goesOn
                ? 'Leave this game? Leaving concedes it: you lose and leave the game, and it goes on for the others.'
                : 'Leave this game? Leaving concedes it: you lose, and the other player is told they won.'
              : 'Leave this game? It ends here and cannot be resumed. A local game that has started is kept as a replay on the Replays screen.'}
          </p>
          <button
            type="button"
            onClick={() => {
              // M12-5b: a Leave that keeps this screen (the host of a 3-4 player online game keeps serving it) closes the dialog.
              close(false);
              onLeave();
            }}
          >
            {leaveConfirm?.button ?? 'Leave the game'}
          </button>
          <button ref={first} type="button" className="button-link" onClick={keepPlaying}>
            Keep playing
          </button>
        </div>
      )}
    </header>
  );
}
