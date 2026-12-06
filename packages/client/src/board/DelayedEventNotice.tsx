/**
 * Delayed triggered abilities that wait for an event and name no object ("When you next cast an instant or sorcery spell this turn, copy that spell", CR 603.7),
 * or wait for a step and name no object ("At the beginning of that turn's end step, you lose the game."), named above the prompt until they trigger or end. A delayed ability that names an object is shown on that object instead (board/lasting.ts). The record is
 * public (it was made by a spell or ability every player saw resolve), so every player's are listed: the viewer's own first, another player's quoted, since
 * "you" in its text is that player. Read only from the view (`delayedTriggers`).
 */
import { renderAbility, type DelayedTriggerRec, type GameView } from '@openmtg/engine';
import { useContext, useMemo } from 'react';
import { BoardContext } from './context';
import { namesEventObject } from './lasting';
import { objectName, playerName } from './model';

/** Whether a delayed triggered ability waits for an event and names no object (an object it names carries its own marker). */
export function isUnboundEventDelay(d: DelayedTriggerRec): boolean {
  if (d.when.at !== 'event' || d.thisResolution === true) return false;
  if (namesEventObject(d)) return false;
  return Object.values(d.captured).every((hs) => hs.length === 0);
}

/**
 * Whether a delayed triggered ability waits for a step (or the end of combat) and names no object: "At the beginning of that turn's end step, you lose the
 * game." (Final Fortune), "At the beginning of your next upkeep, pay {3}{U}{U}. If you don't, you lose the game." (Pact of Negation). An object it names carries
 * its own marker (board/lasting.ts).
 */
export function isUnboundStepDelay(d: DelayedTriggerRec): boolean {
  if (d.when.at === 'event' || d.thisResolution === true) return false;
  return Object.values(d.captured).every((hs) => hs.length === 0);
}

/** The text of the delayed ability, its trigger condition included ("When you next cast ... this turn, copy that spell."); undefined without a reading. */
export function delayedEventText(d: DelayedTriggerRec, sourceName: string): string | undefined {
  const step = { op: 'delay', when: d.when, do: d.do, ...(d.duration ? { duration: d.duration } : {}), ...(d.once ? { once: true } : {}), ...(d.batch ? { batch: true } : {}), ...(d.targets ? { targets: d.targets } : {}) };
  try {
    const text = renderAbility({ kind: 'spell', text: '', effect: { targets: [], steps: [step] } } as unknown as Parameters<typeof renderAbility>[0], { selfNames: [sourceName] }).join(' ');
    return text.length === 0 || text.includes('[cannot render') ? undefined : text;
  } catch {
    return undefined;
  }
}

export interface DelayedEventLine {
  id: string;
  mine: boolean;
  text: string;
}

export function delayedEventLines(view: GameView): DelayedEventLine[] {
  const viewer = view.viewer;
  const lines: DelayedEventLine[] = [];
  for (const d of view.delayedTriggers ?? []) {
    if (!isUnboundEventDelay(d) && !isUnboundStepDelay(d)) continue;
    const source = objectName(view, d.source.id);
    // "that turn's end step" (Final Fortune) is the extra turn the same spell added (the engine binds it, `$extraTurn`); away from the spell, "that turn" names nothing
    const read = delayedEventText(d, source);
    const extraTurn = d.vars['$extraTurn'];
    const reading = read !== undefined && extraTurn !== undefined ? read.replace(/\bthat turn's\b/, view.turn.extraTurnId === extraTurn ? "this turn's" : "the extra turn's") : read;
    const mine = viewer !== null && d.controller === viewer;
    const owner = mine ? 'your' : `${playerName(view, d.controller)}'s`;
    const what = reading === undefined ? 'waits for its event' : mine ? reading : `“${reading}”`;
    lines.push({ id: d.id, mine, text: `${source} (${owner} delayed ability): ${what}` });
  }
  return [...lines.filter((l) => l.mine), ...lines.filter((l) => !l.mine)];
}

export function DelayedEventNotice() {
  // Outside a board (a game screen drawn with another board) there is nothing to read.
  const view = useContext(BoardContext)?.view;
  const lines = useMemo(() => (view ? delayedEventLines(view) : []), [view]);
  if (!view || view.result || lines.length === 0) return null;
  return (
    <div className="game-reveal game-delayed-event" role="status" aria-label="Delayed abilities waiting for an event">
      {lines.map((l) => (
        <p key={l.id} className="game-reveal-line">
          {l.text}
        </p>
      ))}
    </div>
  );
}
