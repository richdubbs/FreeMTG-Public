/**
 * Resume points. Answering a decision re-runs the suspended action from the state it started from (core/apply.ts, the re-execution model). When the
 * decision is asked while triggered abilities are put on the stack one after another (CR 603.3, 603.3b-d), each answer would put every ability before it on
 * the stack again, so S abilities that each choose a target cost S x S. Instead, just before an ability that may ask something is put on the stack, a run
 * of `run` keeps a copy of its working state and where it stood (`advance`'s loop, `putPendingTriggersOnStack`'s place); when the run stops for a decision
 * of that very ability, answering it goes on from the copy with the same `Game`. What is kept lives outside the state, by the state the run returned, and is
 * used once: a state that was copied, changed (`setStops`) or answered before goes through the full re-run instead, which gives the same game.
 *
 * A decision asked while an object resolves (or a step begins) is handled the same way by a loop point: once the run has used every answer it was given and
 * an object resolved or a step ended, a copy is taken at the top of `advance`'s loop (and again, ever more rarely, as the run goes on). No answer is used
 * between that copy and the decision that stops the run, so answering it goes on from the copy and does again only what the run did since then, not the
 * whole action from its start (a loop of mandatory actions under automatic passes or "Resolve all" is one action). The copy carries the run's own
 * bookkeeping (core/run-bookkeeping.ts), so the resumed run is the same game as the full re-run.
 */
import type { Game } from './game';
import type { PlacementHook, PlacementPoint } from '../triggers/api';
import type { GameState } from '../types/state';
import { placementMarks } from '../triggers/stack';

/** Where `advance` stood: its loop count, the positions it saw (CR 104.4b) and the place in `putPendingTriggersOnStack`. */
export interface AdvancePoint {
  guard: number;
  seen: Map<string, number[]>;
  /** Absent for a loop point: the run goes on at the top of the loop. */
  place?: PlacementPoint;
}

interface ResumePoint {
  snap: ReturnType<Game['snapshot']>;
  at: AdvancePoint;
  marks: string;
}

export interface Kept {
  game: Game;
  snap: ResumePoint['snap'];
  at: AdvancePoint;
}

const KEPT = new WeakMap<GameState, Kept>();

/** The run's own bookkeeping that a resume point must find unchanged when the run stops (else it is not kept). */
const marksOf = (g: Game): string => `${placementMarks(g)}|${g.chain === null}|${g.effectController ?? ''}|${g.leaving === null}`;

/** The hook `advance` hands to `putPendingTriggersOnStack`, or undefined when this run keeps no resume point. */
export function placementHook(g: Game, at: (place: PlacementPoint) => AdvancePoint): PlacementHook | undefined {
  if (!g.resumable) return undefined;
  return {
    before(place, mayAsk) {
      g.resumePoint = null;
      // not for the first ability of a run (a re-run of it costs what the copy costs), nor while recorded answers remain (no decision can stop the run)
      if (!mayAsk || g.resumePlaced === 0 || !g.answersConsumed) return;
      if (g.resumeWait > 0) {
        g.resumeWait--;
        return;
      }
      const point: ResumePoint = { snap: g.snapshot(), at: at(place()), marks: marksOf(g) };
      g.resumePoint = point;
    },
    after() {
      g.resumePlaced++;
      if (g.resumePoint === null) return;
      // the ability asked nothing: the copy was not needed; copies are taken ever more rarely in this run
      g.resumePoint = null;
      g.resumeWait = g.resumeGap;
      g.resumeGap *= 2;
    },
  };
}

/** The run stopped for a decision and returned `state`: keep its resume point if the decision is that of the ability being put on the stack. */
export function keepResumePoint(g: Game, state: GameState): void {
  const point = g.resumePoint as ResumePoint | null;
  const loop = g.loopPoint as LoopPoint | null;
  g.resumePoint = null;
  g.loopPoint = null;
  if (point !== null && point.marks === marksOf(g)) KEPT.set(state, { game: g, snap: point.snap, at: point.at });
  else if (loop !== null) KEPT.set(state, { game: g, snap: loop.snap, at: loop.at });
}

interface LoopPoint {
  snap: ReturnType<Game['snapshot']>;
  at: AdvancePoint;
}

/** The fields of a run that are set only while something is being worked out: all of them are clear at the top of `advance`'s loop. */
const clear = (g: Game): boolean => g.chain === null && g.leaving === null && g.effectController === null && g.causingController === null && g.restartRequest === null
  && g.lossBatch === null && g.indestructibleAtProposal === null && g.infectAtProposal === null && g.enterAttackingBy === null && g.destroyedBy === null && g.cyclingCost === null;

/**
 * At the top of `advance`'s loop (`guard`, the positions seen so far): take a loop point when this run keeps resume points, has used every answer it was
 * given, an object resolved or a step ended in it (`loopArmed`), and the loop has gone far enough since the last one (each one twice as far as the last).
 */
export function takeLoopPoint(g: Game, guard: number, seen: Map<string, number[]>): void {
  if (!g.resumable || !g.loopArmed || guard < g.loopNext || !g.answersConsumed || g.checkpoint !== null || !clear(g)) return;
  const copy = new Map<string, number[]>();
  for (const [k, v] of seen) copy.set(k, v.slice());
  g.loopPoint = { snap: g.snapshot(), at: { guard, seen: copy } } satisfies LoopPoint;
  g.loopNext = guard + g.loopGap;
  g.loopGap *= 2;
}

/**
 * Going on from a kept loop point: a copy of it stays the run's loop point until the run takes a newer one. A second decision asked before then (two
 * questions in one resolution) goes on from the same point with one more answer, instead of re-running the whole action. Call after `Game.restore`.
 */
export function keepLoopPointAgain(g: Game, kept: Kept, again: ReturnType<Game['snapshot']> | null): void {
  if (again === null) return;
  const seen = new Map<string, number[]>();
  for (const [k, v] of kept.at.seen) seen.set(k, v.slice());
  g.loopPoint = { snap: again, at: { guard: kept.at.guard, seen } } satisfies LoopPoint;
}

/** An object resolves or a step ends (`allPassed`, `goToNextStep`): from the next top of `advance`'s loop on, a loop point may be taken. */
export function armLoopPoint(g: Game): void {
  if (g.resumable) g.loopArmed = true;
}

let taken = 0;

/** The resume point kept for this suspended state, taken out (each is used once). */
export function takeResumePoint(state: GameState): Kept | undefined {
  const k = KEPT.get(state);
  if (k !== undefined) {
    KEPT.delete(state);
    taken++;
  }
  return k;
}

/** How many answers went on from a resume point so far in this process (for tests). */
export const resumesTaken = (): number => taken;
