/**
 * Settings (docs/design/m8-client.md screen 9): the look and feel (UI profiles: ProfilesSection.tsx; Restore defaults leaves them alone), Scryfall
 * images (on by default), default stops, full control, animation speed, the table of a game
 * with three or four players (M12-4b, m12 design 5.1-5.2: its layout and whether its camera follows the mouse), sound (on or off, the volumes with a test
 * each, and the list of every sound to play: SoundSection.tsx, docs/design/sound.md), four player names. Every change is applied and
 * stored at once (localStorage, settings.ts); stops and full control apply to games started afterwards (a game in progress keeps the stops it started
 * with; the board's phase bar changes them for that game), the volumes at once. Restore defaults resets the sound too.
 */
import { everyKey } from '../game/keyList';
import type { Step } from '@openmtg/engine';
import { useEffect, useRef, useState } from 'react';
import { ScreenHeader } from '../app/ScreenHeader';
import { Modal } from '../decks/chrome';
import '../decks/decks.css';
import { STEP_LABELS } from '../game/labels';
import { SPELL_STOPS_LINE } from '../board/PhaseBar';
import {
  ANIMATION_SPEEDS, MAX_NAME_LENGTH, STOP_STEPS, TABLE_LAYOUTS, settingsStore, type AnimationSpeed, type HomePictureMode, type PlayerNames, type SettingsStore, type TableLayout, type Settings,
} from './settings';
import { ProfilesSection } from './ProfilesSection';
import { SoundSection } from './SoundSection';
import { useSettings } from './useSettings';
import './settings.css';

const SPEED_LABELS: Record<AnimationSpeed, string> = { off: 'Off', fast: 'Fast', normal: 'Normal', slow: 'Slow' };

/** What the animation speed changes and when. */
export const ANIMATION_HINT =
  'How fast cards move and effects play on the table, and how long the computer opponent pauses between its plays. Off: cards jump straight to ' +
  'their place. The table and the computer both follow a change at once, even during a game. Movement is also off when your system asks for ' +
  'reduced motion.';

/** Under "Moving home picture", by the setting's state. */
export const HOME_PICTURE_HINT: Record<HomePictureMode, string> = {
  auto: 'The picture behind the Home screen moves. It stops while another screen is open or loading, and stays still if this computer draws it too slowly.',
  on: 'The picture behind the Home screen moves. It stops while another screen is open or loading.',
  off: 'The picture behind the Home screen stays still.',
  slow: 'The picture was made still because this computer drew it too slowly. Tick the box to make it move again.',
};

/** Shown under the header: changes are saved at once, and what Restore defaults resets and keeps. */
export const RESTORE_DEFAULTS_HINT =
  'Every change is saved at once. Restore defaults puts stops, animation, smooth play, table, sound, player names and the width of the ' +
  "game's side panel back as they were at first; your look and feel profiles stay. It asks first, and an Undo button brings your settings back for a " +
  'little while after.';

/** The question Restore defaults asks before it changes anything. */
export const RESTORE_DEFAULTS_QUESTION = 'Put every setting back to how it started? Your decks and replays are not touched.';

/** The note shown (and read out) after Restore defaults, next to its Undo button. */
export const RESTORED_NOTE = 'Settings put back to the start.';

/** The note after Undo. */
export const UNDONE_NOTE = 'Your settings are back as they were.';

/** How long the Undo button stays after Restore defaults. */
export const RESTORE_UNDO_MS = 15_000;

/** How long the note after Undo stays. */
const UNDONE_NOTE_MS = 6_000;

/** The Player names section: where each name is used, and which names are kept. */
export const PLAYER_NAMES_HINT =
  'The names the New game screen starts with (players 3 and 4 in games with more players). Starting a game keeps the names of the people who played ' +
  "it here; a computer's name is never kept. Player 1 is also your name on the online screens (Host and Join); a name you type " +
  'there is for that game only, so change it here to keep it.';

/** The Stops section: what a stop is, in plain words, which boxes are ticked at first, and when the game passes anyway. */
export const STOPS_HINT =
  'A stop is a step where the game waits for you when you could play a land, cast a spell or activate an ability. In unticked steps it passes ' +
  'for you: it goes on without asking (Magic calls this passing priority). Ticked at first: your two main steps and declare blockers, and on ' +
  "the opponent's turn declare attackers, declare blockers and the end step; Restore defaults ticks these again. If you can do nothing, it " +
  'always passes for you, stop or not, and also while your own spell or ability is waiting to happen, so the opponent can respond. ' +
  SPELL_STOPS_LINE +
  ' Full control stops at every step. In a game, Hold priority (next to Pass, key H) stops at every chance to act until the end of that turn, also ' +
  'right after your own spells. The phase bar changes the stops for the game you are in.';

/** Shown while Full control is on: why the step boxes are greyed. */
export const FULL_CONTROL_ON_HINT = 'Full control is on: the game stops at every step, so the boxes below are not used until you turn it off.';

/** M12-4b (m12 design 5.2): the three table layouts of a game with three or four players, as Settings names them. */
export const TABLE_LAYOUT_LABELS: Record<TableLayout, string> = {
  shared: 'Shared table',
  acrossTop: 'Opponents across the top',
  focused: 'One focused opponent',
};

export const TABLE_LAYOUT_HINTS: Record<TableLayout, string> = {
  shared: 'Every board on one table, seen from your seat; the camera can look across it.',
  acrossTop: 'Your board at the bottom, every opponent side by side at the top in turn order.',
  focused: 'One opponent large at the top, the others as strips; it follows whose turn it is and who attacks or targets you.',
};

function toggle(list: Step[], step: Step, on: boolean): Step[] {
  return on ? [...list, step] : list.filter((s) => s !== step);
}

/** A name field that stores on blur or Enter (not on every key), so clearing it to retype does not snap back to the default at once. */
function NameField({ index, value, store }: { index: 0 | 1 | 2 | 3; value: string; store: SettingsStore }) {
  const [draft, setDraft] = useState(value);
  const commit = () => {
    store.update((s) => {
      const names: PlayerNames = [...s.playerNames];
      names[index] = draft;
      return { playerNames: names };
    });
    setDraft(store.get().playerNames[index]);
  };
  return (
    <label className="settings-field">
      <span>Player {index + 1}</span>
      <input
        type="text"
        value={draft}
        maxLength={MAX_NAME_LENGTH}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
        }}
      />
    </label>
  );
}

/**
 * Restore defaults: asks first, then shows (and has read out) a note with an Undo button that puts the settings from before back, for a little
 * while. The note sits in a status region that is always there, so a screen reader hears each new note.
 */
function useRestoreDefaults(store: SettingsStore) {
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState<{ text: string; before: Settings | null } | null>(null);
  const resetButton = useRef<HTMLButtonElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  // The safe answer has the focus, as in Delete deck: after the box's own focus, which runs first (and, in a development build, twice).
  useEffect(() => {
    if (!asking) return;
    keepButton.current?.focus();
    const t = setTimeout(() => keepButton.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [asking]);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), note.before ? RESTORE_UNDO_MS : UNDONE_NOTE_MS);
    // A setting changed after Restore defaults: Undo would throw that change away, so it goes.
    const unsubscribe = note.before ? store.subscribe(() => setNote(null)) : () => {};
    return () => {
      clearTimeout(t);
      unsubscribe();
    };
  }, [note, store]);
  const confirm = () => {
    const before = structuredClone(store.get());
    setAsking(false);
    store.reset();
    setNote({ text: RESTORED_NOTE, before });
  };
  const undo = () => {
    if (!note?.before) return;
    store.update(note.before);
    setNote({ text: UNDONE_NOTE, before: null });
    // The Undo button goes away: the focus goes back to Restore defaults instead of being lost.
    resetButton.current?.focus();
  };
  return { asking, setAsking, note, confirm, undo, resetButton, keepButton };
}

export function SettingsScreen({ store = settingsStore() }: { store?: SettingsStore }) {
  const s = useSettings(store);
  const restore = useRestoreDefaults(store);
  return (
    <div className="screen settings">
      <ScreenHeader title="Settings">
        <button type="button" ref={restore.resetButton} className="button-link settings-reset" onClick={() => restore.setAsking(true)}>
          Restore defaults
        </button>
      </ScreenHeader>
      <p className="settings-hint">{RESTORE_DEFAULTS_HINT}</p>
      <div className="settings-restored" role="status" aria-label="Restore defaults status">
        {restore.note && (
          <p className="settings-restored-note">
            <span>{restore.note.text}</span>
            {restore.note.before && (
              <button type="button" className="button-primary" onClick={restore.undo}>
                Undo
              </button>
            )}
          </p>
        )}
      </div>
      {restore.asking && (
        <Modal label="Restore defaults" role="alertdialog" onClose={() => restore.setAsking(false)}>
          <div className="deck-panel-form">
            <h2>Restore defaults?</h2>
            <p>{RESTORE_DEFAULTS_QUESTION}</p>
            <div className="panel-row">
              <button type="button" className="button-danger" onClick={restore.confirm}>
                Restore defaults
              </button>
              <button type="button" className="button-link" onClick={() => restore.setAsking(false)} ref={restore.keepButton}>
                Keep my settings
              </button>
            </div>
          </div>
        </Modal>
      )}
      {!store.persisted && (
        <p className="settings-warning" role="alert">
          This browser does not let FreeMTG store settings; they apply until the page is closed.
        </p>
      )}

      <ProfilesSection />

      <section className="hud-panel" aria-labelledby="settings-stops">
        <h2 id="settings-stops">Stops for new games</h2>
        <p className="settings-hint">{STOPS_HINT}</p>
        <label className="settings-check">
          <input type="checkbox" checked={s.fullControl} onChange={(e) => store.update({ fullControl: e.target.checked })} />
          <span>Full control: never pass priority automatically</span>
        </label>
        {s.fullControl && <p className="settings-hint">{FULL_CONTROL_ON_HINT}</p>}
        <table className="settings-stops" aria-label="Stops">
          <thead>
            <tr>
              <th scope="col">Step</th>
              <th scope="col">My turn</th>
              <th scope="col">Opponent's turn</th>
            </tr>
          </thead>
          <tbody>
            {STOP_STEPS.map((step) => (
              <tr key={step}>
                <th scope="row">{STEP_LABELS[step]}</th>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Stop in ${STEP_LABELS[step]} on my turn`}
                    checked={s.stops.ownTurn.includes(step)}
                    disabled={s.fullControl}
                    onChange={(e) => store.update((cur) => ({ stops: { ...cur.stops, ownTurn: toggle(cur.stops.ownTurn, step, e.target.checked) } }))}
                  />
                </td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Stop in ${STEP_LABELS[step]} on the opponent's turn`}
                    checked={s.stops.opponentTurn.includes(step)}
                    disabled={s.fullControl}
                    onChange={(e) =>
                      store.update((cur) => ({ stops: { ...cur.stops, opponentTurn: toggle(cur.stops.opponentTurn, step, e.target.checked) } }))
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="hud-panel" aria-labelledby="settings-animation">
        <h2 id="settings-animation">Animation speed</h2>
        <div role="radiogroup" aria-labelledby="settings-animation" className="settings-radios">
          {ANIMATION_SPEEDS.map((speed) => (
            <label key={speed} className="settings-check">
              <input type="radio" name="animationSpeed" checked={s.animationSpeed === speed} onChange={() => store.update({ animationSpeed: speed })} />
              <span>{SPEED_LABELS[speed]}</span>
            </label>
          ))}
        </div>
        <p className="settings-hint">{ANIMATION_HINT}</p>
      </section>

      <section className="hud-panel" aria-labelledby="settings-home-picture">
        <h2 id="settings-home-picture">Home screen</h2>
        <label className="settings-check">
          <input
            type="checkbox"
            checked={s.homePicture === 'auto' || s.homePicture === 'on'}
            onChange={(e) => store.update({ homePicture: e.target.checked ? 'on' : 'off' })}
          />
          <span>Moving home picture</span>
        </label>
        <p className="settings-hint">{HOME_PICTURE_HINT[s.homePicture]}</p>
      </section>

      {import.meta.env.DEV && (
        <section className="hud-panel" aria-labelledby="settings-thread">
          <h2 id="settings-thread">Development</h2>
          <label className="settings-check">
            <input type="checkbox" checked={s.gameInServer} onChange={(e) => store.update({ gameInServer: e.target.checked })} />
            <span>Run the game in the server</span>
          </label>
          <p className="settings-hint">
            Development only: hot-seat games and games against the computer run in the local FreeMTG server, over its table channel. These
            games are not kept for the replays. Takes effect with the next game.
          </p>
        </section>
      )}

      <section className="hud-panel" aria-labelledby="settings-table">
        <h2 id="settings-table">Table (three or four players)</h2>
        <p className="settings-hint">
          How a game with three or four players is drawn; a two-player game looks the same in every layout. The table has the same switch during a game.
        </p>
        <div role="radiogroup" aria-labelledby="settings-table" className="settings-radios">
          {/* Each layout's line is shown under its name, so the three can be compared before choosing one. */}
          {TABLE_LAYOUTS.map((layout) => (
            <label key={layout} className="settings-check settings-option">
              <input type="radio" name="tableLayout" checked={s.tableLayout === layout} onChange={() => store.update({ tableLayout: layout })} />
              <span>
                {TABLE_LAYOUT_LABELS[layout]}
                <small className="settings-option-note">{TABLE_LAYOUT_HINTS[layout]}</small>
              </span>
            </label>
          ))}
        </div>
        <label className="settings-check">
          <input type="checkbox" checked={s.cameraFollow} onChange={(e) => store.update({ cameraFollow: e.target.checked })} />
          <span>Camera follows the mouse</span>
        </label>
        <p className="settings-hint">
          On the shared table the camera looks where the mouse points. Off: the camera stays still and shows the whole table (zoom with + and -, pan with the
          arrow keys, Home to recentre). It is also still when your system asks for reduced motion.
        </p>
      </section>

      <SoundSection sound={s.sound} store={store} />

      <section className="hud-panel" aria-labelledby="settings-names">
        <h2 id="settings-names">Player names</h2>
        <p className="settings-hint">{PLAYER_NAMES_HINT}</p>
        {/* Keyed by the stored name, so "Restore defaults" refreshes the drafts. */}
        {([0, 1, 2, 3] as const).map((i) => (
          <NameField key={`${i}:${s.playerNames[i]}`} index={i} value={s.playerNames[i]} store={store} />
        ))}
      </section>

      <section className="hud-panel" aria-labelledby="settings-keys">
        <h2 id="settings-keys">Keyboard</h2>
        {everyKey().map((g) => (
          <div key={g.title} className="settings-keys-group">
            <h3>{g.title}</h3>
            <dl className="settings-keys">
              {g.entries.map((k) => (
                <div key={`${k.keys}:${k.does}`}>
                  <dt>{k.keys}</dt>
                  <dd>{k.does}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </section>
    </div>
  );
}
