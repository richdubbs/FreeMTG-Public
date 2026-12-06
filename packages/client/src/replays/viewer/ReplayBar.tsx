/**
 * RPL-2 (replays design 9, "Transport"): the replay bar, drawn on the table at the bottom right in place of the prompt's action buttons (the right
 * rail never moves or resizes). The label ("Turn 7 · Bob · Declare blockers · action 83 of 214"), the timeline (a slider with a
 * tick at every turn's start, colored by the active player's seat, and markers for spells cast, combat damage, life changes and players leaving, named in a
 * small legend under it), and
 * the transport: previous turn, step back, play or pause, step forward, next turn, and the speed. Every button shows its name under its symbol.
 */
import { useSyncExternalStore, type CSSProperties } from 'react';
import type { ReplayController, ReplayControllerState } from '../../connection/ReplayConnection';
import type { MarkKind } from './timeline';
import { REPLAY_SPEEDS, speedLabel, type ReplaySpeed } from './pacing';

/** Media symbols in their text form (U+FE0E), so no platform draws them as emoji. */
const TEXT = '︎';
const GLYPH = {
  previousTurn: `⏮${TEXT}`,
  back: `⏴${TEXT}`,
  play: `▶${TEXT}`,
  pause: `⏸${TEXT}`,
  forward: `⏵${TEXT}`,
  nextTurn: `⏭${TEXT}`,
};

const MARK_NAMES: Record<MarkKind, string> = { spell: 'Spell cast', combat: 'Combat damage', life: 'Life change', left: 'A player left' };

/** The order a position's marker is drawn by (the first wins): a player leaving, combat damage, a spell, a life change. */
const MARK_ORDER: readonly MarkKind[] = ['left', 'combat', 'spell', 'life'];

function at(position: number, last: number): CSSProperties {
  return { left: `${last <= 0 ? 0 : (position / last) * 100}%` };
}

function Timeline({ s, controller }: { s: ReplayControllerState; controller: ReplayController }) {
  return (
    <div className="replay-timeline">
      <div className="replay-track" aria-hidden="true">
        {s.ticks.map((t) => (
          <span key={`t${t.position}`} className="replay-tick" data-seat={t.seat} style={at(t.position, s.last)} title={`Turn ${t.turn}`} />
        ))}
        {s.markers.map((m) => {
          const kind = MARK_ORDER.find((k) => m.kinds.includes(k)) ?? m.kinds[0]!;
          return <span key={`m${m.position}`} className="replay-mark" data-mark={kind} style={at(m.position, s.last)} />;
        })}
        <span className="replay-head" style={at(s.position, s.last)} />
      </div>
      <input
        type="range"
        className="replay-scrubber"
        aria-label="Timeline"
        min={0}
        max={Math.max(0, s.last)}
        step={1}
        value={s.position}
        aria-valuetext={s.valueText}
        disabled={!s.playable}
        onChange={(e) => controller.seek(Number(e.target.value))}
      />
    </div>
  );
}

/** What the coloured marks on the timeline are, as visible text: one dot and name for each kind this replay has. */
function MarkLegend({ s }: { s: ReplayControllerState }) {
  const kinds = MARK_ORDER.filter((k) => s.markers.some((m) => m.kinds.includes(k)));
  if (kinds.length === 0) return null;
  return (
    <p className="replay-legend" aria-hidden="true">
      {kinds.map((k) => (
        <span key={k} className="replay-legend-item" data-mark={k}>
          <span className="replay-legend-dot" />
          {MARK_NAMES[k]}
        </span>
      ))}
    </p>
  );
}

/** A transport button's symbol with its name written under it (touch players see no hover text). */
function ReplayWord({ glyph, word }: { glyph: string; word: string }) {
  return (
    <>
      <span className="replay-glyph" aria-hidden="true">
        {glyph}
      </span>
      <span className="replay-word">{word}</span>
    </>
  );
}

export function ReplayBar({ controller }: { controller: ReplayController }) {
  const s = useSyncExternalStore(controller.subscribe, controller.state);
  const off = !s.playable;
  return (
    <div className="replay-bar" role="group" aria-label="Replay controls" data-playing={s.playing || undefined}>
      <p className="replay-label">{s.label}</p>
      <Timeline s={s} controller={controller} />
      <MarkLegend s={s} />
      <div className="replay-transport">
        <button type="button" aria-label="Previous turn" aria-keyshortcuts="Shift+ArrowLeft" disabled={off || s.position === 0} onClick={() => controller.previousTurn()}>
          <ReplayWord glyph={GLYPH.previousTurn} word="Previous turn" />
        </button>
        <button type="button" aria-label="Step back" aria-keyshortcuts="ArrowLeft" disabled={off || s.position === 0} onClick={() => controller.step(-1)}>
          <ReplayWord glyph={GLYPH.back} word="Step back" />
        </button>
        <button
          type="button"
          className="button-primary replay-play"
          aria-label={s.playing ? 'Pause' : 'Play'}
                   aria-keyshortcuts="Space"
          disabled={off}
          onClick={() => controller.toggle()}
        >
          {s.playing ? <ReplayWord glyph={GLYPH.pause} word="Pause" /> : <ReplayWord glyph={GLYPH.play} word="Play" />}
        </button>
        <button type="button" aria-label="Step forward" aria-keyshortcuts="ArrowRight" disabled={off || s.position >= s.last} onClick={() => controller.step(1)}>
          <ReplayWord glyph={GLYPH.forward} word="Step forward" />
        </button>
        <button type="button" aria-label="Next turn" aria-keyshortcuts="Shift+ArrowRight" disabled={off || s.position >= s.last} onClick={() => controller.nextTurn()}>
          <ReplayWord glyph={GLYPH.nextTurn} word="Next turn" />
        </button>
        <select
          className="replay-speed"
          aria-label="Speed"
          title="Speed ([ slower, ] faster)"
          value={String(s.speed)}
          onChange={(e) => {
            const v = e.target.value;
            controller.setSpeed((v === 'real' ? 'real' : Number(v)) as ReplaySpeed);
          }}
        >
          {REPLAY_SPEEDS.map((x) => (
            <option key={String(x)} value={String(x)}>
              {speedLabel(x)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
