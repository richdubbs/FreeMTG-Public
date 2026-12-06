/**
 * RPL-2 (replays design 9): what a replay shows in the prompt's place. In the rail, read-only: what is being decided, as the perspective's view shows it
 * (another player's decision stays "Waiting for Bob", as the engine's view redacts it, CR 400.2), the caption of the change just shown ("Bob blocks:
 * ..."), the perspective picker (the seats, Public and All cards that the reveal policy allows; absent on a recording), the status ("Exact", "Checked on
 * this version", "Recording from turn 9", "Watching up to turn 9") with its explanation, and the sound toggle of the fast speeds. On the table, in the
 * board's slot for the prompt's action buttons, the replay bar (ReplayBar.tsx). The replay's keys (useReplayKeys.ts) work while it is on screen.
 *
 * RPL-4 (replays design 5.2: a difference under the same build is an engine bug and offers a bug report): "Report this bug" under the notice, when the
 * game screen offers it (`onReportBug`).
 */
import { useContext, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { ActionError, GameView } from '@openmtg/engine';
import { PromptSlotsContext } from '../../board/context';
import type { GameConnection } from '../../connection/GameConnection';
import type { ReplayController } from '../../connection/ReplayConnection';
import { useGameView } from '../../connection/useGame';
import { playerName, resultHeadline } from '../../game/labels';
import { perspectiveKey, perspectiveLabel, samePerspective, type ReplayPerspective } from './policy';
import { ReplayBar } from './ReplayBar';
import { useReplayKeys } from './useReplayKeys';
import './replay.css';

/** The decision on screen, read-only: the deciding player's own prompt when the perspective sees it, else who is deciding (design 9, "The prompt"). */
export function readOnlyPrompt(view: GameView): string | null {
  if (view.result) return `The game is over. ${resultHeadline(view, view.result)}: ${view.result.reason}`;
  const d = view.pending;
  if (!d) return null;
  const sees = view.open === true || (view.viewer !== null && d.player === view.viewer);
  const name = playerName(view, d.player);
  if (!sees) return `Waiting for ${name}.`;
  // Some prompts already start with the player's name ("Bob: Precombat main phase. ..."): it is not said twice.
  return d.prompt.startsWith(`${name}:`) ? d.prompt : `${name}: ${d.prompt}`;
}

/** What the chosen view shows, under the picker: a seat is what that player saw then; All cards shows more than anyone saw during the game (CR 400.2). */
export function perspectiveHint(p: ReplayPerspective, players: Parameters<typeof perspectiveLabel>[1]): string {
  if (p.kind === 'public') return 'What someone watching the table saw: no hands, libraries or face-down cards.';
  if (p.kind === 'open') return 'Every card, also what nobody saw during the game: every hand, every library in order, every face-down card.';
  return `What ${perspectiveLabel(p, players)} saw at each moment of the game: their own hand, and other cards only once they were shown.`;
}

function PerspectivePicker({ controller }: { controller: ReplayController }) {
  const s = useSyncExternalStore(controller.subscribe, controller.state);
  const [error, setError] = useState<ActionError | null>(null);
  if (s.perspectives.length === 0) return null;
  const current = perspectiveKey(s.perspective);
  const listed = s.perspectives.some((p) => samePerspective(p, s.perspective));
  return (
    <div className="replay-perspective">
      <label>
        <span>Whose view</span>
        <select
          value={current}
          disabled={s.perspectiveFixed || !s.playable}
          title={s.perspectiveFixed ? 'The recording shows only its own view.' : 'Whose cards the replay shows'}
          onChange={(e) => {
            const p = s.perspectives.find((x) => perspectiveKey(x) === e.target.value);
            if (!p) return;
            const r = controller.setPerspective(p);
            setError(r.ok ? null : r.error);
          }}
        >
          {!listed && <option value={current}>{perspectiveLabel(s.perspective, s.players)}</option>}
          {s.perspectives.map((p) => (
            <option key={perspectiveKey(p)} value={perspectiveKey(p)}>
              {perspectiveLabel(p, s.players)}
            </option>
          ))}
        </select>
      </label>
      <p className="replay-perspective-hint">{perspectiveHint(s.perspective, s.players)}</p>
      {error && (
        <p className="replay-error" role="alert">
          {error.message}
        </p>
      )}
    </div>
  );
}

/** "Go to turn": every turn the timeline knows so far, with whose turn it is; picking one shows that turn's start. */
function TurnPicker({ controller }: { controller: ReplayController }) {
  const s = useSyncExternalStore(controller.subscribe, controller.state);
  if (s.ticks.length === 0) return null;
  const name = (id: string) => s.players.find((p) => p.id === id)?.name ?? id;
  const known = s.ticks.some((t) => t.turn === s.turn);
  return (
    <label className="replay-goto">
      <span>Go to turn</span>
      <select
        value={known ? String(s.turn) : ''}
        disabled={!s.playable}
        onChange={(e) => {
          const turn = Number(e.target.value);
          if (turn > 0) controller.seekTurn(turn);
        }}
      >
        {!known && <option value="">{s.turn <= 0 ? 'Start of the game' : `Turn ${s.turn}`}</option>}
        {s.ticks.map((t) => (
          <option key={t.position} value={String(t.turn)}>
            {`Turn ${t.turn} · ${name(t.player)}`}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Whose turn each colour of the timeline's turn lines is, on screen (the dots are named in the legend under the timeline, ReplayBar.tsx). */
function TimelineKey({ controller }: { controller: ReplayController }) {
  const s = useSyncExternalStore(controller.subscribe, controller.state);
  return (
    <div className="replay-key" aria-label="Timeline key">
      <p className="replay-key-title">Timeline: a coloured line starts each turn</p>
      <ul>
        {s.players.map((p, seat) => (
          <li key={p.id}>
            <span className="replay-key-line" data-seat={seat} aria-hidden="true" />
            {`${p.name}'s turn`}
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface ReplayPromptProps {
  /** The game screen's paced connection: the view on screen. */
  connection: GameConnection;
  controller: ReplayController;
  /** Esc: leave the replay. */
  onLeave: () => void;
  /** RPL-4 (optional): the replay plays differently on the build it was made on, an engine bug: "Report this bug" opens the bug report dialog. */
  onReportBug?: () => void;
}

export function ReplayPrompt({ connection, controller, onLeave, onReportBug }: ReplayPromptProps) {
  const view = useGameView(connection);
  const s = useSyncExternalStore(controller.subscribe, controller.state);
  const slots = useContext(PromptSlotsContext);
  useReplayKeys(controller, onLeave);
  const text = readOnlyPrompt(view);
  const bar = <ReplayBar controller={controller} />;
  return (
    <section className="replay-prompt" aria-label="Replay" data-badge={s.badge}>
      <div className="replay-live" aria-live="polite" aria-atomic="true">
        {text !== null && <p className="replay-text">{text}</p>}
      </div>
      {s.caption !== null && <p className="replay-caption">{s.caption}</p>}
      <PerspectivePicker controller={controller} />
      <TurnPicker controller={controller} />
      <TimelineKey controller={controller} />
      <div className="replay-state">
        <p className="replay-status" data-badge={s.badge}>
          {s.statusText}
        </p>
        {s.notice !== null && (
          <p className="replay-notice" role="note">
            {s.notice}
          </p>
        )}
        {onReportBug && (
          <button type="button" className="button-link" onClick={onReportBug}>
            Report this bug
          </button>
        )}
        <label className="replay-mute">
          <input type="checkbox" checked={s.muteFast} onChange={(e) => controller.setMuteFast(e.target.checked)} />
          <span>Mute sound above 4×</span>
        </label>
      </div>
      {slots?.actions ? createPortal(bar, slots.actions) : bar}
    </section>
  );
}

/** Instead of the table while a replay of another build is checked (design 5.3, with its progress), or when it cannot be watched here at all. */
export function ReplayCover({ controller, onLeave }: { controller: ReplayController; onLeave: () => void }) {
  const s = useSyncExternalStore(controller.subscribe, controller.state);
  useReplayKeys(controller, onLeave);
  const checking = s.badge === 'checking';
  return (
    <div className="replay-cover">
      <div className="replay-cover-panel" role="status" aria-live="polite">
        <h2>{checking ? 'Checking this replay' : 'This replay cannot be watched here'}</h2>
        {s.notice !== null && <p>{s.notice}</p>}
        {checking && <progress max={100} value={Math.round((s.progress ?? 0) * 100)} aria-label="Checking the replay" />}
        <button type="button" onClick={onLeave}>
          Leave the replay
        </button>
      </div>
    </div>
  );
}
