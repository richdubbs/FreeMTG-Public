/**
 * Hot-seat "while you were away": when a player takes the screen back after the pass cover (game/PassCover.tsx), the board shows only where things
 * ended, not what the other players did meanwhile (the change that handed the screen over is animated for the player who acted, before the cover). This
 * notice above the prompt lists the actions of the log written since that player last had the screen: the other players' plays, casts, activations,
 * attacks and blocks (CR 117, 508.1, 509.1) and every life change (CR 119.3), at most `max`, oldest first, with a count of the earlier ones; the same
 * line repeated in a row is shown once with how many times it happened. Mana taps
 * and payments, plain passes and the viewer's own actions are left out. It reads only the view of the player on screen, so it names exactly what that player's log names (CR 400.2: nothing hidden), and it stays
 * until the player hides it or the screen is passed again.
 */
import { useEffect, useRef, useState } from 'react';
import type { GameView, LogEntry, PlayerId } from '@openmtg/engine';

/** The log span a player missed: entries with `from < seq <= to`. */
export interface AwaySpan {
  player: PlayerId;
  from: number;
  to: number;
}

const MANA_LINE = /^.+ (taps .+ for \{|pays (\{[^}]+\})+ with \{)/;
const LIFE_LINE = /^.+ (gains|loses) \d+ life\b/;

/** `own`: the name of the player on screen; their own actions (the one that handed the screen over) are not news to them, their life changes are. */
function worthTelling(e: LogEntry, own: string | undefined): boolean {
  if (MANA_LINE.test(e.text)) return false;
  if (LIFE_LINE.test(e.text)) return true;
  return e.level === 'action' && (own === undefined || !e.text.startsWith(`${own} `));
}

/** The lines of `span` to tell (oldest first, at most `max`) and how many earlier ones were left out. */
export function awayLines(view: GameView, span: AwaySpan, max = 6): { lines: string[]; more: number } {
  const own = view.players.find((p) => p.id === span.player)?.name;
  const all = view.log.filter((e) => e.seq > span.from && e.seq <= span.to && worthTelling(e, own)).map((e) => e.text);
  // the same line in a row (ten triggers of one card put on the stack together) is told once with its count, so it never fills the notice
  const runs: { text: string; n: number }[] = [];
  for (const t of all) {
    const last = runs.at(-1);
    if (last?.text === t) last.n++;
    else runs.push({ text: t, n: 1 });
  }
  const shown = runs.slice(-max);
  const more = runs.slice(0, runs.length - shown.length).reduce((sum, r) => sum + r.n, 0);
  return { lines: shown.map((r) => (r.n > 1 ? `${r.text} (${r.n} times)` : r.text)), more };
}

/**
 * The span the player now on screen missed, set when the pass cover is accepted (`handoff` goes back to null) and cleared at the next cover. Only for
 * hot-seat (`enabled`); a player's first time on screen has nothing to tell.
 */
export function useAwaySpan(view: GameView, handoff: PlayerId | null, enabled: boolean): [AwaySpan | null, () => void] {
  const seen = useRef(new Map<PlayerId, number>());
  const covered = useRef(false);
  const [span, setSpan] = useState<AwaySpan | null>(null);
  useEffect(() => {
    if (!enabled) return;
    if (handoff !== null) {
      covered.current = true;
      setSpan(null);
      return;
    }
    const p = view.viewer;
    if (p === null) return;
    const last = view.log.at(-1)?.seq ?? -1;
    if (covered.current) {
      covered.current = false;
      const from = seen.current.get(p);
      setSpan(from !== undefined && from < last ? { player: p, from, to: last } : null);
    }
    seen.current.set(p, last);
  }, [enabled, handoff, view]);
  return [span, () => setSpan(null)];
}

export function AwayNotice({ view, span, onHide }: { view: GameView; span: AwaySpan | null; onHide: () => void }) {
  if (span === null || view.result || view.viewer !== span.player) return null;
  const { lines, more } = awayLines(view, span);
  if (lines.length === 0) return null;
  return (
    <div className="game-reveal game-away" role="status" aria-label="While you were away">
      <p className="game-reveal-line">
        <strong>While you were away:</strong>
        {more > 0 && ` (${more} earlier in the log)`}
      </p>
      {lines.map((t, i) => (
        <p key={i} className="game-reveal-line">
          {t}
        </p>
      ))}
      <button type="button" className="button-link" onClick={onHide}>
        Hide
      </button>
    </div>
  );
}
