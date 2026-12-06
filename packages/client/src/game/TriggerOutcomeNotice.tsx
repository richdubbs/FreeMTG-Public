/**
 * A triggered ability (or a spell) that ends up doing nothing: its intervening "if" was false as the event happened (CR 603.4) or as it resolved (CR 608.2a),
 * it had no legal target or mode as it was put on the stack (CR 603.3c-d), or all its targets became illegal (CR 608.2b), or some of them did and it did nothing to those. The engine writes a public log
 * line for each; this notice above the prompt repeats this turn's latest ones, so a player who expected something to happen sees why it did not without
 * opening the log. A destruction that did not happen (indestructible, a shield counter, regeneration) is shown the same way. Read only from the view.
 */
import type { GameView, LogEntry } from '@openmtg/engine';

/** The engine's log lines for an ability or spell that does nothing (triggers/collect.ts, triggers/stack.ts, effects/run.ts, core/resolve.ts). */
const NOTHING_HAPPENED: readonly RegExp[] = [
  /'s ability doesn't trigger: /,
  /'s triggered ability is removed from the stack: /,
  / does nothing: its "if" condition is no longer true\.$/,
  / fizzles: all of its targets are illegal[.:]/,
  / does nothing to (?:one|\d+) of its targets, which (?:is|are) no longer legal: /,
];

/**
 * The engine's log lines for a destruction that did not happen (rules/destroy.ts, effects/rule-replacements/shield.ts): the permanent is indestructible
 * (CR 702.12b), a shield counter was removed instead (CR 122.1c), or it regenerated (CR 701.19a). Whatever the line's level.
 */
const NOT_DESTROYED: readonly RegExp[] = [
  / is indestructible and is not destroyed\.$/,
  / is not destroyed: a shield counter is removed from it instead\.$/,
  / regenerates(?: instead of being destroyed \(.*\))?: damage is removed, it becomes tapped and is removed from combat\.$/,
];

const isNothingHappened = (e: LogEntry): boolean => ((e.level ?? 'info') === 'info' && NOTHING_HAPPENED.some((re) => re.test(e.text)))
  || NOT_DESTROYED.some((re) => re.test(e.text));

/** This turn's lines for an ability or spell that did nothing (newest first, at most `max`). */
export function triggerOutcomeLines(view: GameView, max = 3): string[] {
  return view.log
    .filter((e) => e.turn === view.turn.number && isNothingHappened(e))
    .slice(-max)
    .reverse()
    .map((e) => e.text);
}

export function TriggerOutcomeNotice({ view }: { view: GameView }) {
  if (view.result) return null;
  const lines = triggerOutcomeLines(view);
  if (lines.length === 0) return null;
  return (
    <div className="game-reveal" role="status" aria-label="Abilities that did nothing">
      {lines.map((t, i) => (
        <p key={i} className="game-reveal-line">
          {t}
        </p>
      ))}
    </div>
  );
}
