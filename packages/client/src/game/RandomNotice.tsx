/**
 * Results of chance (CR 705 coin flips, CR 706 die rolls, CR 608.2d choices and discards made at random, random targets CR 601.2c): the engine writes a public
 * log line for each, but the log is a closed drawer, so the latest of this turn's results are repeated above the prompt. Read only from the view's log: a line
 * the view redacted (a random card from a hidden hand, CR 400.2) arrives already in its public form.
 */
import type { GameView, LogEntry } from '@openmtg/engine';

/** A log line that reports a random result. */
export function isRandomResult(e: LogEntry): boolean {
  if ((e.rules ?? []).some((r) => /^CR 70[56]\.\d/.test(r))) return /\b(rolls|rerolls|flips|wins the flip|the result is|(ex)?changes a d\d+ result)\b/.test(e.text);
  return /\bat random\b/i.test(e.text) && !/\bcan't\b|\bno legal target\b/.test(e.text);
}

/** This turn's random results (newest first, at most `max`). */
export function randomResultLines(view: GameView, max = 3): string[] {
  return view.log
    .filter((e) => e.turn === view.turn.number && isRandomResult(e))
    .slice(-max)
    .reverse()
    .map((e) => e.text);
}

export function RandomNotice({ view }: { view: GameView }) {
  const lines = randomResultLines(view);
  if (lines.length === 0 || view.result) return null;
  return (
    <div className="game-reveal game-random" role="status" aria-label="Random results this turn">
      {lines.map((t, i) => (
        <p key={i} className="game-reveal-line">
          {t}
        </p>
      ))}
    </div>
  );
}
