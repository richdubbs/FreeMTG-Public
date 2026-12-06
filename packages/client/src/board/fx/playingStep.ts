/**
 * The step a change is playing on the board (fx/plan.ts `during`), for the step bar, the band across the table and the game bar. The animator plays part A
 * on the board as it was, so these would otherwise still name the old step while, say, combat damage plays. The note belongs to the view it plays on (by
 * its `turn`, which the staged view keeps): once the new view is shown it no longer applies, with no frame of the old step in between.
 */
import { useSyncExternalStore } from 'react';
import type { GameView } from '@openmtg/engine';
import type { PlayingStep } from '../model';

let current: { turn: GameView['turn']; step: PlayingStep } | null = null;
const listeners = new Set<() => void>();

/** The animator: `step` is being played on `on` (the view on screen); null when it is the step on screen or nothing is playing. */
export function setPlayingStep(on: GameView | null, step: PlayingStep | null): void {
  const next = on && step ? { turn: on.turn, step } : null;
  if (next?.turn === current?.turn && next?.step === current?.step) return;
  current = next;
  for (const l of [...listeners]) l();
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** The step being played on `view`, or null. */
export function playingStepOn(view: GameView): PlayingStep | null {
  return current && current.turn === view.turn ? current.step : null;
}

export function usePlayingStep(view: GameView): PlayingStep | null {
  return useSyncExternalStore(subscribe, () => playingStepOn(view), () => null);
}
