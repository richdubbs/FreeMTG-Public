/**
 * applyAction: the engine's single entry point. Pure function of (state, action).
 *
 * Re-execution model (see docs/ARCHITECTURE.md): an action runs on a clone of the input
 * state. If it needs a player decision, the run stops and the returned state carries
 * `pending` (the question) and `suspended` (base state + action + answers so far).
 * Answering re-runs the action from the base state with one more answer. Determinism
 * (seeded RNG in the state) guarantees the replay reaches the same point.
 */
import { clone, cloneState } from '../util/clone';
import type { GameState, StopsChange } from '../types/state';
import type { Action } from '../types/actions';
import type { DecisionAnswer } from '../types/decisions';
import type { ObjectId, PlayerId } from '../types/ids';
import type { GameEvent } from '../types/events';
import { Game, IllegalAction, NeedDecision, EngineBug, type DecisionInput, type RunSnapshot } from './game';
import { startGame } from './start';
import { advance, allPassed, passPriority, playersInTheGame } from './turn';
import { endDurations } from './durations';
import { concedeGame } from './sba';
import { collectPendingTriggers } from './triggers';
import { unaliasAction } from './view';
import { earlyDenial, performPriorityAction } from './priority-actions';
import { throwDenial } from '../rules/denial';
import { answeredByWith, recordSettled } from './shortcut';
import { performShortcut, type StepRun } from './shortcut-run';
import { performDrawOffer, noteDrawEvidence } from './draw-offer';
import { notePosition, positionRepeated } from './loop-history';
import { FROZEN_ACTIONS, freezeLibraries, thawLibraries } from '../statics/frozen-tops';
import { keepLoopPointAgain, keepResumePoint, takeResumePoint, type AdvancePoint, type Kept } from './resume';
// WP11 (review): installs the replacement funnels of moveObject, createToken, dealDamage and destroy (design 8.5). Every game state is made by core/create.ts,
// which imports this module, and every action is applied here, so the funnels are in place whatever else a caller imports.
import '../effects/funnels';

export interface ActionError {
  message: string;
  rules: string[];
}

export interface ApplyResult {
  state: GameState;
  events: GameEvent[];
  /** Set when the action was illegal; `state` is then the unchanged input state (CR 734.1). */
  error?: ActionError;
}

export function applyAction(state: GameState, action: Action): ApplyResult {
  try {
    // m4 (audit 2026-10-12, CR 400.2): another player's hidden hand cards appear in a view under aliases; an action chosen from that view (a manual op
    // moving a card of that hand) names them by alias, which is translated back here (core/view.ts). Deterministic, so a replayed log gives the same game.
    const unaliased = unaliasAction(state, action);
    const result = applyInner(state, unaliased);
    result.state.actionCount = state.actionCount + 1;
    recordSettled(state, unaliased, result.state); // shortcuts (CR 733, docs/design/shortcuts.md 1): the settled actions of this turn
    if (!result.error) notePosition(state, unaliased, result.state); // CR 733.4: the positions of a loop, for a proposed draw (core/loop-history.ts)
    return result;
  } catch (e) {
    if (e instanceof IllegalAction) return { state, events: [], error: { message: e.message, rules: e.rules } };
    throw e;
  }
}

function playerName(state: GameState, id: string): string {
  return state.players.find((p) => p.id === id)?.name ?? id;
}

function applyInner(state: GameState, action: Action): ApplyResult {
  if (action.type === 'startGame') throw new IllegalAction('The game has already started.');
  if ('player' in action && !state.players.some((p) => p.id === action.player)) {
    throw new IllegalAction(`Unknown player "${action.player}".`);
  }
  if (state.result && action.type !== 'setStops') throw new IllegalAction('The game is over.', ['CR 104.1']);
  const pending = state.pending;

  switch (action.type) {
    case 'concede':
      return concede(state, action.player);
    case 'setStops': {
      const s = cloneState(state);
      const p = s.players.find((x) => x.id === action.player)!;
      p.stops = clone(action.stops);
      // An action in progress is re-run from the state it started from when it is answered: the answers so far were given with the old stops, so the re-run
      // keeps them up to the pending decision and takes the new ones from it on (core/game.ts#choose); else the change would silently revert, or the re-run
      // would stop where the first run passed by itself and leave the answers unused.
      if (s.suspended) {
        const change = { at: s.suspended.answers.length, player: action.player, stops: clone(action.stops) };
        s.suspended = { ...s.suspended, stopsChanged: [...(s.suspended.stopsChanged ?? []), change] };
      }
      return { state: s, events: [] };
    }
    case 'answer': {
      if (!pending || pending.kind === 'priority' || !state.suspended) throw new IllegalAction('There is no decision to answer right now.');
      if (action.player !== pending.player) throw new IllegalAction(`Waiting for ${playerName(state, pending.player)} to decide.`);
      if (action.decisionId !== pending.id) throw new IllegalAction('That decision is no longer current.');
      const sus = state.suspended;
      // M12-2 (m12 design D11): in a multiplayer game each answer remembers who gave it (`Suspension.answeredBy`); a two-player game records nothing (D16)
      const by = answeredByWith(state, sus, action.player);
      const kept = takeResumePoint(state);
      if (kept !== undefined) return resumeRun(kept, sus.base, sus.action, [...sus.answers, action.answer], by, sus.stopsChanged);
      return run(sus.base, sus.action, [...sus.answers, action.answer], by, sus.stopsChanged);
    }
    case 'cancel': {
      if (!pending || !state.suspended || !pending.cancellable) throw new IllegalAction('There is nothing to cancel.');
      if (pending.player !== action.player) throw new IllegalAction('Only the player making this decision can cancel it.');
      // CR 734.1: the entire action is reversed and any payments are canceled.
      const base = withStopsChanged(state.suspended);
      // An action re-run after a concession started from the state right after it, before anybody got priority (`concedeIn`): reversing the action
      // goes on from there as the concession would have without it (CR 104.3a, 800.4a, 117.5), which may itself need decisions.
      if (base.pending === null && base.result === null && state.suspended.action.type !== 'startGame') return run(base, action, []);
      const s = cloneState(base);
      s.log.push({ seq: s.counters.log++, turn: s.turn.number, text: `${playerName(s, action.player)} cancels.`, rules: ['CR 734.1'], level: 'info' });
      return { state: s, events: [] };
    }
    default: {
      if (!pending || pending.kind !== 'priority') {
        // CR 400.2: another player's question may name cards only its player has seen: a player who does not answer it is told only who must answer
        const own = pending !== null && (pending.player === action.player || pending.decidedBy === action.player);
        throw new IllegalAction(pending ? `${playerName(state, pending.player)} must first answer${own ? `: ${pending.prompt}` : ' a question.'}` : 'Nobody has priority.', ['CR 117.1']);
      }
      if (pending.player !== action.player) {
        throw new IllegalAction(`${playerName(state, pending.player)} has priority, not ${playerName(state, action.player)}.`, ['CR 117.1']);
      }
      // CR 724.5b: the player who decides for a controlled player can't make that player agree to end the game (core/draw-offer.ts)
      if (action.type === 'proposeDraw' && pending.decidedBy !== undefined) throw new IllegalAction('Only that player can propose to end the game in a draw.', ['CR 724.5']);
      const early = earlyDenial(state, action); // WP32: an illegal cast or land play is rejected before the state is cloned (same error)
      if (early) throwDenial(early);
      return run(state, action, []);
    }
  }
}

/**
 * The state a suspended action started from with every stops change made while it was suspended (`Suspension.stopsChanged`): where the action is reversed
 * or abandoned rather than re-run with its answers, the new stops simply hold.
 */
function withStopsChanged(sus: NonNullable<GameState['suspended']>): GameState {
  if (sus.stopsChanged === undefined) return sus.base;
  const base = cloneState(sus.base);
  for (const c of sus.stopsChanged) {
    const p = base.players.find((x) => x.id === c.player);
    if (p !== undefined) p.stops = clone(c.stops);
  }
  return base;
}

/** Run an action on a clone of `base`, with the given decision answers (and the stops changed while it was suspended, `Suspension.stopsChanged`). */
export function run(base: GameState, action: Action, answers: DecisionAnswer[], answeredBy?: PlayerId[], stopsChanged?: StopsChange[]): ApplyResult {
  if (action.type === 'concede') return runConcession(base, action.player, answers, answeredBy, stopsChanged); // M12-2: only a multiplayer concession is run (and suspended) as an action
  const s = cloneState(base);
  s.pending = null;
  s.suspended = null;
  const g = new Game(s, answers, answeredBy);
  g.stopsChanged = stopsChanged;
  const frozen = FROZEN_ACTIONS.has(action.type); // CR 401.5: a static ability reads the libraries as they were when this action began (statics/frozen-tops.ts)
  if (frozen) freezeLibraries(s);
  g.resumable = RESUMABLE.has(action.type); // core/resume.ts
  if (action.type === 'proposeDraw') noteDrawEvidence(g, positionRepeated(base)); // CR 733.4: whether the proposal is made in a position seen before
  try {
    perform(g, action);
    if (!g.answersConsumed) throw new EngineBug('Not all decision answers were consumed (engine nondeterminism)');
    if (frozen) thawLibraries();
    return { state: g.s, events: g.events }; // `g.s`: a shortcut replaces the working state with the state after each step it plays (core/shortcut-run.ts)
  } catch (e) {
    if (frozen) thawLibraries();
    if (e instanceof NeedDecision) return suspend(g, e, base, action, answers, answeredBy, stopsChanged);
    throw e;
  }
}

/**
 * core/resume.ts: the actions whose run ends with `advance` and nothing after it (`perform`): a run of one of them may go on from a resume point taken in
 * `advance`. A resumed run of an action that freezes the libraries (statics/frozen-tops.ts) freezes them again as they were in its base state, as `run` did.
 */
const RESUMABLE: ReadonlySet<string> = new Set(['pass', 'cancel', 'manualTrigger', 'manualStatic', 'playLand', 'cast', 'activate', 'special']);

/** The run stopped for a decision: the working state carries it and how to re-run the action (`Suspension`). */
function suspend(g: Game, e: NeedDecision, base: GameState, action: Action, answers: readonly DecisionAnswer[], answeredBy?: readonly PlayerId[], stopsChanged?: StopsChange[]): ApplyResult {
  const at = g.s; // the working state: a restart replaces it with the new game's (core/restart.ts), which the question is about (CR 728.1, 103.5)
  at.pending = e.decision;
  at.suspended = { base, action, answers: [...answers], ...(answeredBy ? { answeredBy: [...answeredBy] } : {}), emitted: g.events.length, ...(stopsChanged ? { stopsChanged } : {}) };
  if (g.resumable) keepResumePoint(g, at);
  return { state: at, events: g.events };
}

/**
 * core/resume.ts: answer a decision by going on from the resume point kept when the run stopped, instead of re-running the action from `base`. The same
 * game as `run(base, action, answers, answeredBy)`.
 */
function resumeRun(kept: Kept, base: GameState, action: Action, answers: DecisionAnswer[], answeredBy?: PlayerId[], stopsChanged?: StopsChange[]): ApplyResult {
  const g = kept.game;
  // a loop point (no place in the placing of triggered abilities) may be gone on from again, by a later decision before the run takes a newer one
  const again = kept.at.place === undefined ? Game.copySnapshot(kept.snap) : null;
  const seenBefore = kept.at.place === undefined ? { ...kept, at: { ...kept.at, seen: new Map([...kept.at.seen].map(([k, v]) => [k, v.slice()])) } } : kept;
  g.restore(kept.snap, answers, answeredBy);
  keepLoopPointAgain(g, seenBefore, again);
  const frozen = FROZEN_ACTIONS.has(action.type);
  if (frozen) freezeLibraries(base);
  g.stopsChanged = stopsChanged;
  try {
    advance(g, kept.at);
    if (!g.answersConsumed) throw new EngineBug('Not all decision answers were consumed (engine nondeterminism)');
    return { state: g.s, events: g.events };
  } catch (e) {
    if (e instanceof NeedDecision) return suspend(g, e, base, action, answers, answeredBy, stopsChanged);
    throw e;
  } finally {
    if (frozen) thawLibraries();
  }
}

/**
 * Shortcuts (CR 733, docs/design/shortcuts.md 5.1, 5.3): the lenient inner runner. `action` with the recorded `answers` on a clone of `base`, like `run`, but a
 * step that does not end settled is not applied (CR 734.1) and says why instead: an illegal action or answer, a question the answers did not cover (a decision
 * would be left pending), answers left over. Each is a sign that the step no longer goes the same way, never an engine bug here; an `EngineBug` is not caught.
 */
export function runLenient(base: GameState, action: Action, answers: readonly DecisionAnswer[], answeredBy?: readonly PlayerId[], proposer?: PlayerId, libraryPlaces?: ReadonlyMap<ObjectId, ObjectId>): StepRun {
  const s = cloneState(base);
  s.pending = null;
  s.suspended = null;
  const g = new Game(s, answers, answeredBy);
  g.orderByPosition = true; // a recorded order of triggers names the items of the pass it was recorded in (core/game.ts)
  if (libraryPlaces !== undefined && libraryPlaces.size > 0) g.libraryPlaces = libraryPlaces; // a choice among the top cards of a library names their places (core/game.ts)
  const frozen = FROZEN_ACTIONS.has(action.type); // CR 401.5: like `run`, a step's statics read the libraries as they were when the step began (nested runs stack)
  if (frozen) freezeLibraries(s);
  try {
    perform(g, action);
  } catch (e) {
    // the question itself is not named: its prompt is the asked player's and may speak of what only they can see (CR 400.2)
    if (e instanceof NeedDecision) {
      // design 5.3 (CR 733.2c): a step that moved the game to another turn or step went the same way up to there; a question the game asks after that (declare
      // attackers) is the step's own, left pending on it as `run` leaves one: the shortcut ends after the step
      // (not a step with a recorded order of triggers: that answer is valid here only by position, g.orderByPosition, which the re-run that answers the question does not use)
      if (g.s.result === null && (g.s.turn.number !== base.turn.number || g.s.turn.step !== base.turn.step) && !answers.some((a) => a.kind === 'order')) {
        const at = g.s;
        at.pending = e.decision;
        at.suspended = { base, action, answers: [...g.recordedAnswers().answers], ...(answeredBy ? { answeredBy: [...answeredBy] } : {}), emitted: g.events.length };
        return { ok: true, state: at, events: g.events, asked: true };
      }
      return { ok: false, why: 'a question came up that the recorded step did not answer' };
    }
    if (e instanceof IllegalAction) return { ok: false, why: e.message };
    throw e;
  } finally {
    if (frozen) thawLibraries();
  }
  // CR 104.3, 704.5a: a step that ended the game is applied even when the questions it answered when recorded were never asked: the game ended first.
  // Not when the player who proposed the shortcut lost: answers given out by position to other questions could have caused that
  const who = proposer ?? ('player' in action ? action.player : undefined);
  const ended = g.s.result !== null && g.s.players.find((p) => p.id === who)?.hasLost !== true;
  if (!g.answersConsumed && !ended) return { ok: false, why: 'the step took fewer decisions than when it was recorded' };
  return { ok: true, state: g.s, events: g.events };
}

/**
 * How many of the events `applyAction(prev, action)` returned were returned already, to a viewer shown `prev`: answering a decision re-runs the suspended
 * action from the state it started from, so its events begin with the ones the run reported when it stopped for that decision (`Suspension.emitted`).
 * Zero for any other action, and for a viewer from whom `prev` hid another player's cancellable action in progress (they were given none of it, CR 734.1;
 * the same rule as the view's, core/view.ts). Only the newest stop is known: a viewer hidden from this stop of an action but not from an earlier one is
 * given that earlier part again.
 */
export function replayedEvents(prev: GameState, action: Action, viewer: PlayerId | null): number {
  const sus = prev.suspended;
  if (action.type !== 'answer' || !sus || sus.emitted === undefined) return 0;
  const hidden = prev.pending !== null && prev.pending.cancellable === true && viewer !== prev.pending.player;
  return hidden ? 0 : sus.emitted;
}

/** Perform one action on the working state of `g` (`run`, and the shortcut's inner runner `runLenient`). */
export function perform(g: Game, action: Action): void {
  switch (action.type) {
    case 'startGame':
      startGame(g, action.concessions ?? []);
      return;
    case 'pass':
      // RES-ALL: Resolve all passes now and for this player until the stack is empty (shouldAutoPass)
      if (action.resolveAll === true && g.s.zones.stack.length > 0 && !g.s.priority.resolveAll?.includes(action.player)) {
        (g.s.priority.resolveAll ??= []).push(action.player);
      }
      passPriority(g, action.player);
      advance(g);
      return;
    case 'playLand':
    case 'cast':
    case 'activate':
    case 'manualTrigger':
    case 'manualStatic':
    case 'special':
      performPriorityAction(g, action);
      advance(g);
      return;
    case 'cancel':
      // the reversed action's start state was not settled (see `applyInner`): the cancel is logged and the game advances from it
      g.log(`${playerName(g.s, action.player)} cancels.`, { rules: ['CR 734.1'], level: 'info' });
      advance(g);
      return;
    case 'shortcut':
      performShortcut(g, action, runLenient); // CR 733: the consents, then the passes (core/shortcut-run.ts)
      return;
    case 'proposeDraw':
      performDrawOffer(g, action); // CR 733.4: each other player accepts or declines (core/draw-offer.ts)
      return;
    default:
      throw new EngineBug(`perform: unexpected action ${action.type}`);
  }
}

function concede(state: GameState, player: string): ApplyResult {
  if (state.options.multiplayer !== undefined) return concedeMultiplayer(state, player);
  // CR 104.3a: the player leaves the game at once; with two players it ends the game. While an action waits for a decision past its own part (a pass
  // resolving something, combat, triggers), the game ends as it is at that decision: what that action already did (a spell resolved, an attack
  // declared, a trigger's reveal) stays on the board and in the log. A decision that is part of the action itself (the targets or payment of a spell
  // being cast, `cancellable`) is not reached by a finished action: that action is abandoned, as below (CR 601.2i: the spell was never cast).
  if (state.suspended && state.pending?.cancellable !== true) {
    const now = cloneState(state);
    now.pending = null;
    now.suspended = null;
    const ended = new Game(now);
    ended.log(`${playerName(now, player)} concedes.`, { rules: ['CR 104.3a'], level: 'action' });
    concedeGame(ended, player);
    if (now.result) {
      now.priority.player = null; // the game is over: nobody has priority
      return { state: now, events: ended.events };
    }
  }
  // Otherwise an in-progress action is abandoned; the concession applies to the last settled state.
  const s = cloneState(state.suspended ? withStopsChanged(state.suspended) : state);
  s.pending = null;
  s.suspended = null;
  const g = new Game(s);
  g.log(`${playerName(s, player)} concedes.`, { rules: ['CR 104.3a'], level: 'action' });
  concedeGame(g, player); // CR 104.3a: no effect can stop it
  if (!s.result) {
    if (s.priority.player === player) s.priority.player = g.nextPlayer(player);
    advance(g);
  } else {
    s.pending = null;
    s.priority.player = null; // the game is over: nobody has priority
  }
  return { state: s, events: g.events };
}

/**
 * M12-2 (m12 design D11, D12; CR 104.3a, 800.4a): a concession in a multiplayer game. The player concedes at once, whatever is happening (no effect can stop
 * it). When an action is suspended mid-way after its own part was done (a pass that is resolving something, blocks, damage assignment, triggers being put
 * on the stack), the concession applies at the last settled point of that action (`runToLastCheckpoint`, `concedeAtCheckpoint`): what already happened
 * stays. When the decision is part of the action itself (the targets or the payment of a spell being cast), the concession is applied to the state that
 * action started from (`suspended.base`: the conceder leaves the game there, core/leave.ts), then the action is run again with the answers already given: the engine is deterministic, so in every normal case it reaches the same point and the acting player keeps every
 * choice made. If it can't (an answer no longer fits because the leaver's objects or decisions were involved, or the pass would now resolve another object
 * because the conceder's spell left the stack), the action is rolled back to the state after the concession and its player starts it again, with a log
 * line saying why. The conceder's own suspended action is abandoned. A concession before the game has begun re-runs the start procedure (from scratch when
 * the answers no longer fit).
 */
function concedeMultiplayer(state: GameState, player: string): ApplyResult {
  if (state.players.find((p) => p.id === player)?.hasLost) throw new IllegalAction(`${playerName(state, player)} has already left the game.`, ['CR 104.5', 'CR 800.4a']);
  return runConcession(state, player, []);
}

/**
 * The concession as an action (`run` calls it for `concede`): what follows it (the leave procedure's moves, the triggers it causes, the next priority) may
 * need decisions, so it is suspended and re-run like any other action, from the state the player conceded in (`base`).
 *
 * Review fix 3: when `base` is itself waiting in an earlier player's concession, its suspension is followed down to the settled state of the innermost
 * action that is not a concession (or the settled state itself); every concession of that chain is applied there, in the order they were made (each its
 * own `left.order`), and only then is the innermost action re-run or rolled back. The decisions an earlier concession was waiting for are asked again
 * (the game around them changed); `answers` are the answers of this concession's own run.
 */
function runConcession(base: GameState, player: string, answers: DecisionAnswer[], answeredBy?: PlayerId[], stopsChanged?: StopsChange[], hook?: (g: Game) => void): ApplyResult {
  if (hook === undefined) {
    const now = concedeInPlace(base, player, answers, answeredBy, stopsChanged);
    if (now !== undefined) return now;
  }
  // CR 104.3a, 800.4a: `base` waits in an earlier concession's run that went on from a settled point (`concedeAtCheckpoint`): this concession applies at the
  // last settled point of that run, so what it did stays done
  const earlier = base.suspended?.action.type === 'concede' ? runToLastCheckpoint(base.suspended) : undefined;
  if (earlier !== undefined) return finishConcession(earlier, base, player, [player], answers, answeredBy, hook, stopsChanged);
  const conceders: string[] = [player];
  let cur = base;
  while (cur.suspended?.action.type === 'concede') {
    conceders.unshift(cur.suspended.action.player);
    cur = cur.suspended.base;
  }
  const inner = cur.suspended;
  if (inner?.action.type === 'startGame') {
    // Review fix 2: the game has not begun: the start procedure runs again with every concession applied at the point it was made (core/start.ts), so
    // the shuffles, the opening hands and the answers already given stay exactly as they were.
    const at = inner.answers.length;
    const action: Action = { ...inner.action, concessions: [...(inner.action.concessions ?? []), ...conceders.map((p) => ({ player: p, at }))] };
    return run(inner.base, action, inner.answers, inner.answeredBy, inner.stopsChanged);
  }
  const stopped = inner ? runToLastCheckpoint(inner) : undefined;
  if (stopped !== undefined) return finishConcession(stopped, base, player, conceders, answers, answeredBy, hook, stopsChanged);
  const s = cloneState(inner ? withStopsChanged(inner) : cur);
  s.pending = null;
  s.suspended = null;
  const g = new Game(s, answers, answeredBy);
  g.stopsChanged = stopsChanged;
  try {
    const r = concedeIn(g, inner, conceders);
    if (!g.answersConsumed) throw new EngineBug('Not all decision answers were consumed (engine nondeterminism)');
    return r;
  } catch (e) {
    if (e instanceof NeedDecision) return suspendConcession(g, e, 0, base, player, answers, answeredBy, stopsChanged);
    throw e;
  }
}

/** Thrown by `concedeInPlace` when the concession cannot be applied at the point it was made (never leaves it). */
const NOT_IN_PLACE: unique symbol = Symbol('not in place');
/** Thrown by `concedeInPlace` to go back to the point just before a conceder's triggered ability was being put on the stack (never leaves it). */
const AT_PLACEMENT: unique symbol = Symbol('at placement');

/**
 * CR 104.3a, 800.4a: a concession made while an action waited for a decision past its own part (a resolution's choice, a vote, a split into piles, a target
 * for a trigger, blocks) applies at that very point: the action is run again from its base with every answer given (the same game: the engine is
 * deterministic) and the conceders leave the game just before the decision that was pending is asked, as if they had left right then. Every choice made
 * before stays made, the log keeps what happened in the order it happened, and the run goes on from there with the game as it is now (the decision is asked
 * as it now reads, without the choices that left the game). A chain of concessions (one made while an earlier one's game waited) is applied the same way,
 * each at its own point. When the decision was a conceder's own choice for their triggered ability being put on the stack, they leave just before that
 * ability would have been put on it (CR 603.3d: the abilities put on it before keep their targets). Undefined when that point cannot be kept: the decision
 * is part of the action itself (`cancellable`, CR 601.2), the game ended, the decision was some other choice of a conceder's, or it, or the object on top of
 * the stack, is about what left with them; then the concession goes back to a settled point (`runToLastCheckpoint`).
 */
function concedeInPlace(base: GameState, player: string, answers: readonly DecisionAnswer[], answeredBy: readonly PlayerId[] | undefined, stopsChanged: StopsChange[] | undefined): ApplyResult | undefined {
  const frames: { player: string; answers: readonly DecisionAnswer[]; answeredBy: readonly (PlayerId | undefined)[] | undefined; stopsChanged: readonly StopsChange[] | undefined }[] = [{ player, answers, answeredBy, stopsChanged }];
  let cur = base;
  while (cur.suspended?.action.type === 'concede') {
    const c = cur.suspended;
    const a = c.action as Extract<Action, { type: 'concede' }>;
    frames.unshift({ player: a.player, answers: c.answers, answeredBy: c.answeredBy, stopsChanged: c.stopsChanged });
    cur = c.base;
  }
  const inner = cur.suspended;
  if (!inner || inner.action.type === 'startGame' || cur.pending === null || cur.pending.kind === 'priority' || cur.pending.cancellable === true) return undefined;
  if (inner.answers.length > 0 && inner.answeredBy === undefined) return undefined;
  const all: DecisionAnswer[] = [...inner.answers];
  const by: (PlayerId | undefined)[] = [...(inner.answeredBy ?? [])];
  const stops: StopsChange[] = [...(inner.stopsChanged ?? [])];
  const due: { player: string; at: number }[] = [];
  for (const f of frames) {
    const at = all.length;
    due.push({ player: f.player, at });
    for (const c of f.stopsChanged ?? []) stops.push({ ...c, at: c.at + at });
    f.answers.forEach((a, i) => { all.push(a); by.push(f.answeredBy?.[i]); });
  }
  const s = cloneState(inner.base);
  s.pending = null;
  s.suspended = null;
  // the run is given the answers up to the next point of a concession only, so that every answer is used there (core/resume.ts: a placement point is
  // taken only then) and the rest are handed to it as the concessions are applied
  const g = new Game(s, all.slice(0, due[0]!.at), by.slice(0, due[0]!.at));
  if (stops.length > 0) g.stopsChanged = stops;
  // core/resume.ts: a copy of the run is taken just before each triggered ability that may ask something is put on the stack (`placed` below)
  g.resumable = true;
  g.resumePlaced = 1;
  g.resumeGap = 0;
  let from = -1;
  let placed: { snap: RunSnapshot; at: AdvancePoint; conceders: string[] } | undefined;
  g.beforeChoose = (input: DecisionInput): DecisionInput | undefined => {
    if (due.length === 0 || due[0]!.at > g.answersUsed) return undefined;
    from = g.events.length;
    const t = g.s;
    const objects = new Set(Object.keys(t.objects));
    const top = t.zones.stack.at(-1);
    const conceders: string[] = [];
    while (due.length > 0 && due[0]!.at <= g.answersUsed) {
      const c = due.shift()!;
      if (t.result || g.player(c.player).hasLost) continue;
      conceders.push(c.player);
      g.log(`${playerName(t, c.player)} concedes.`, { rules: ['CR 104.3a'], level: 'action' });
      concedeGame(g, c.player); // CR 104.3a: no effect can stop it; the leave procedure runs if the game goes on (CR 800.4a)
    }
    const upTo = due.length > 0 ? due[0]!.at : all.length;
    g.insertAnswers(all.slice(g.answersUsed, upTo), by.slice(g.answersUsed, upTo) as PlayerId[]);
    if (g.s.result) throw NOT_IN_PLACE;
    endDurations(g); // CR 610.3, 800.4a: as in `concedeIn`
    if (g.player(input.player).hasLost) {
      // CR 603.3d, 800.4a: a conceder was choosing for their own triggered ability as it was put on the stack: the abilities put on it before it
      // stay there as they were put (with the targets chosen for them), and the conceders leave the game just before theirs would have been put on it
      const point = g.resumePoint as { snap: RunSnapshot; at: AdvancePoint } | null;
      if (point === null || point.at.place === undefined) throw NOT_IN_PLACE;
      placed = { snap: point.snap, at: point.at, conceders };
      throw AT_PLACEMENT;
    }
    if (g.s.zones.stack.at(-1) !== top) throw NOT_IN_PLACE;
    // an answer already given chose an object that left with the conceders (a vote for it): what it was about is no longer there, so the resolution starts
    // again for the players left (`concedeIn`) rather than going on with it
    if (g.recordedAnswers().answers.slice(0, g.answersUsed).some((a) => namesWhatLeft(g.s, a, objects, false))) throw NOT_IN_PLACE;
    if (!namesWhatLeft(g.s, input, objects)) return undefined;
    // CR 800.4a: the choices that left the game with the conceders (their objects, themselves) are no longer offered; anything else about them can't be kept
    const now = withoutWhatLeft(g.s, input, objects);
    if (now === undefined) throw NOT_IN_PLACE;
    return now;
  };
  const go = (): void => {
    try {
      perform(g, inner.action);
    } catch (e) {
      if (e !== AT_PLACEMENT || placed === undefined) throw e;
      const p = placed;
      const recorded = g.recordedAnswers();
      g.restore(p.snap, recorded.answers, recorded.answeredBy);
      from = g.events.length;
      for (const c of p.conceders) {
        g.log(`${playerName(g.s, c)} concedes.`, { rules: ['CR 104.3a'], level: 'action' });
        concedeGame(g, c);
      }
      if (g.s.result) throw NOT_IN_PLACE;
      endDurations(g);
      // the abilities of the player who was putting theirs on the stack, if they left, go with them (CR 800.4a); the next player's are put on it next
      const place = p.at.place!;
      const order = place.order.filter((id) => {
        const tr = g.s.pendingTriggers.find((x) => x.id === id);
        return tr !== undefined && !g.player(tr.controller).hasLost;
      });
      advance(g, { ...p.at, place: { ...place, order } });
    }
  };
  const frozen = FROZEN_ACTIONS.has(inner.action.type);
  if (frozen) freezeLibraries(s);
  try {
    go();
    if (due.length > 0) return undefined;
    if (!g.answersConsumed) throw new EngineBug('Not all decision answers were consumed (engine nondeterminism)');
    return { state: g.s, events: g.events.slice(from) };
  } catch (e) {
    if (e instanceof NeedDecision && due.length === 0 && g.answersConsumed) {
      const events = g.events.slice(from);
      const at = g.s;
      at.pending = e.decision;
      at.suspended = { base, action: { type: 'concede', player }, answers: [...answers], ...(answeredBy ? { answeredBy: [...answeredBy] } : {}), emitted: events.length, ...(stopsChanged ? { stopsChanged } : {}) };
      return { state: at, events };
    }
    // past the point of the concession, an answer that does not fit is that answer's own fault (an illegal answer): it is refused as in any run
    if (e === NOT_IN_PLACE || (from < 0 && (e instanceof NeedDecision || (e instanceof Error && !(e instanceof EngineBug))))) return undefined;
    throw e;
  } finally {
    if (frozen) thawLibraries();
    g.beforeChoose = null;
  }
}

/**
 * Does the decision (or a part of it, or an answer) name a player who has left the game (unless `players` is false) or an object that is gone (`before`: the
 * objects there were)? Its texts are not read.
 */
function namesWhatLeft(s: GameState, input: unknown, before: ReadonlySet<string>, players = true): boolean {
  const left = new Set(players ? s.players.filter((p) => p.hasLost).map((p) => p.id) : []);
  const walk = (v: unknown, key: string): boolean => {
    if (typeof v === 'string') return key !== 'prompt' && key !== 'label' && (left.has(v) || (before.has(v) && s.objects[v] === undefined));
    if (Array.isArray(v)) return v.some((x) => walk(x, key));
    if (v !== null && typeof v === 'object') return Object.entries(v).some(([k, x]) => k !== 'rules' && walk(x, k));
    return false;
  };
  return walk(input, '');
}

/**
 * The decision without the options that name what left the game (`namesWhatLeft`), as it would read if it were asked now (CR 800.4a: those objects and
 * players are no longer in the game to be chosen). Undefined when something other than its options names what left, or too few options are left to choose.
 */
function withoutWhatLeft(s: GameState, input: DecisionInput, before: ReadonlySet<string>): DecisionInput | undefined {
  if (!('options' in input) || !Array.isArray(input.options)) return undefined;
  if (namesWhatLeft(s, { ...input, options: [] }, before)) return undefined;
  const options = (input.options as unknown[]).filter((o) => !namesWhatLeft(s, o, before));
  const min = 'min' in input && typeof input.min === 'number' ? input.min : 1;
  if (options.length === 0 || options.length < min) return undefined;
  return { ...input, options } as DecisionInput;
}

function suspendConcession(g: Game, e: NeedDecision, from: number, base: GameState, player: string, answers: readonly DecisionAnswer[], answeredBy?: readonly PlayerId[], stopsChanged?: StopsChange[]): ApplyResult {
  const s = g.s;
  const events = g.events.slice(from);
  s.pending = e.decision;
  // `emitted`: answering re-runs the concession, whose events begin with these (`replayedEvents`)
  s.suspended = { base, action: { type: 'concede', player }, answers: [...answers], ...(answeredBy ? { answeredBy: [...answeredBy] } : {}), emitted: events.length, ...(stopsChanged ? { stopsChanged } : {}) };
  return { state: s, events };
}

function finishConcession(g: Game, base: GameState, player: string, conceders: readonly string[], answers: readonly DecisionAnswer[], answeredBy: readonly PlayerId[] | undefined, hook: ((g: Game) => void) | undefined, stopsChanged?: StopsChange[]): ApplyResult {
  const from = g.events.length;
  try {
    const r = concedeAtCheckpoint(g, conceders, answers, answeredBy, hook);
    if (!g.answersConsumed) throw new EngineBug('Not all decision answers were consumed (engine nondeterminism)');
    return r;
  } catch (e) {
    if (e instanceof NeedDecision) return suspendConcession(g, e, from, base, player, answers, answeredBy, stopsChanged);
    throw e;
  }
}

/** Thrown by the checkpoint hook to stop a run at the point it was looking for (never leaves `runToLastCheckpoint`). */
const AT_CHECKPOINT: unique symbol = Symbol('at checkpoint');

/**
 * CR 104.3a, 800.4a: a concession takes effect at the moment it is made, not before what already happened. The suspended action is run again from its
 * base with its answers (the engine is deterministic: the same game as before) and stopped at the last top of `advance`'s loop it passed before it stopped
 * for its decision: the game as it stood at the last settled point after the action's own part (a cast, an activation, a pass) was done, with everything
 * that had resolved, died or been declared until then. A suspended concession is run again the same way, and stopped in the part of its run that went on
 * after it. Undefined when the run passed no such point (the decision is part of the action itself, such as the targets or the payment of a spell being
 * cast, or the earlier concession had no settled point to go on from).
 */
function runToLastCheckpoint(sus: NonNullable<GameState['suspended']>): Game | undefined {
  const runTo = (stopAt: number | undefined): { g: Game | undefined; n: number; ok: boolean } => {
    let n = 0;
    let at: Game | undefined;
    const watch = (g: Game): void => {
      at = g;
      g.checkpoint = () => {
        if (g.chain !== null || g.leaving !== null) return;
        if (n === stopAt) throw AT_CHECKPOINT;
        n++;
      };
    };
    if (sus.action.type === 'concede') {
      try {
        const r = runConcession(sus.base, sus.action.player, sus.answers, sus.answeredBy, sus.stopsChanged, watch);
        return { g: at, n, ok: stopAt === undefined && r.state.pending !== null && r.state.suspended !== null };
      } catch (e) {
        if (e === AT_CHECKPOINT) return { g: at, n, ok: true };
        if (e instanceof Error && !(e instanceof EngineBug)) return { g: at, n, ok: false };
        throw e;
      } finally {
        if (at !== undefined) at.checkpoint = null;
      }
    }
    const s = cloneState(sus.base);
    s.pending = null;
    s.suspended = null;
    const g = new Game(s, sus.answers, sus.answeredBy);
    g.stopsChanged = sus.stopsChanged;
    watch(g);
    const frozen = FROZEN_ACTIONS.has(sus.action.type); // like `run`: the same game as the run that stopped
    if (frozen) freezeLibraries(s);
    try {
      perform(g, sus.action);
      return { g, n, ok: false };
    } catch (e) {
      if (e === AT_CHECKPOINT) return { g, n, ok: true };
      if (e instanceof NeedDecision) return { g, n, ok: stopAt === undefined && g.answersConsumed };
      if (e instanceof Error && !(e instanceof EngineBug)) return { g, n, ok: false };
      throw e;
    } finally {
      if (frozen) thawLibraries();
      g.checkpoint = null;
    }
  };
  const all = runTo(undefined);
  if (!all.ok || all.n === 0) return undefined;
  const at = runTo(all.n - 1);
  return at.ok ? at.g : undefined;
}

/**
 * The concession at the last settled point of the suspended action (`runToLastCheckpoint`; CR 104.3a, 800.4a): the conceders leave the game there, so
 * whatever the action had done until then stays done (a resolved spell, a creature that died, an attack), and the game goes on from there. The answers
 * the other players gave after that point are used again only when the concession changed nothing they could be about: the object on top of the stack is
 * the same, the concession caused no triggered ability, and they still answer the same players' decisions in the same order (tried on a copy); else those
 * decisions are asked again, with a log line. The answers of the players who conceded are dropped, and what needed them (their decisions, their objects)
 * left with them. `answers` are the answers of the concession's own run; `hook` is called just before the game goes on (a later concession's search).
 */
function concedeAtCheckpoint(g: Game, conceders: readonly string[], answers: readonly DecisionAnswer[], answeredBy: readonly PlayerId[] | undefined, hook: ((g: Game) => void) | undefined): ApplyResult {
  const k = g.answersUsed;
  const recorded = g.recordedAnswers();
  const from = g.events.length;
  const topBefore = g.s.zones.stack.at(-1);
  collectPendingTriggers(g); // what happened before the concession triggers as it would have (CR 603.2), apart from what the concession causes
  const triggersBefore = g.s.pendingTriggers.length;
  for (const p of conceders) {
    if (g.s.result || g.player(p).hasLost) continue;
    g.log(`${playerName(g.s, p)} concedes.`, { rules: ['CR 104.3a'], level: 'action' });
    concedeGame(g, p); // CR 104.3a: no effect can stop it; the leave procedure runs if the game goes on (CR 800.4a)
  }
  const s = g.s;
  if (s.result) {
    s.pending = null;
    s.priority.player = null; // the game is over: nobody has priority
    return { state: s, events: g.events.slice(from) };
  }
  endDurations(g); // CR 610.3, 800.4a: as in `concedeIn`, before anything else happens
  collectPendingTriggers(g); // CR 603.2, 603.6c: the concession's own events (leaves-the-battlefield abilities)
  const caused = s.pendingTriggers.length !== triggersBefore;
  const topChanged = s.zones.stack.at(-1) !== topBefore;
  // CR 117.4 (unverified): the players passed in succession on the object that was on top of the stack; it left with the conceder, so the object on top
  // now has not been passed on and a new round of passes begins
  if (topChanged) s.priority.passes = 0;
  const by = (i: number): PlayerId | undefined => recorded.answeredBy?.[i];
  const done = recorded.answers.slice(0, k);
  const doneBy = done.map((_a, i) => by(i));
  const rest = recorded.answers.map((_a, i) => i).filter((i) => i >= k && !conceders.includes(by(i) ?? ''));
  const kept = rest.map((i) => recorded.answers[i]!);
  const keptBy = rest.map((i) => by(i));
  const own = answers.map((_a, i) => answeredBy?.[i]);
  let fits = kept.length === 0;
  if (!fits && !caused && !topChanged) {
    const trial = new Game(cloneState(s), kept, keptBy);
    try {
      advance(trial);
      fits = trial.answersConsumed;
    } catch (e) {
      if (e instanceof NeedDecision) fits = trial.answersConsumed;
      else if (!(e instanceof Error) || e instanceof EngineBug) throw e;
    }
  }
  g.restore({ state: s, events: g.events.length, cursor: k }, [...done, ...(fits ? kept : []), ...answers], [...doneBy, ...(fits ? keptBy : []), ...own]);
  if (!fits) g.log(`The choices already made after that no longer fit now that ${conceders.map((p) => playerName(s, p)).join(' and ')} left the game: they are asked again.`, { rules: ['CR 104.3a', 'CR 800.4a', 'CR 734.1'], level: 'warning' });
  hook?.(g);
  advance(g);
  return { state: g.s, events: g.events.slice(from) };
}

function concedeIn(g: Game, sus: GameState['suspended'], conceders: readonly string[]): ApplyResult {
  const s = g.s;
  for (const p of conceders) {
    if (s.result || g.player(p).hasLost) continue;
    g.log(`${playerName(s, p)} concedes.`, { rules: ['CR 104.3a'], level: 'action' });
    concedeGame(g, p); // CR 104.3a: no effect can stop it; the leave procedure runs if the game goes on (CR 800.4a)
  }
  if (s.result) {
    s.pending = null;
    s.priority.player = null; // the game is over: nobody has priority
    return { state: s, events: g.events };
  }
  // CR 610.3, 800.4a: the leave events of the concession end the "until" durations they end (a card exiled until the leaver's permanent leaves returns) in this
  // run, before a suspended action is run again from the state after it (that run starts a new list of events and would not see them)
  endDurations(g);
  const names = conceders.map((p) => playerName(s, p)).join(' and ');
  if (sus) {
    const actor = 'player' in sus.action ? sus.action.player : null;
    const topBefore = sus.base.zones.stack.at(-1);
    // null: a conceder's own action, abandoned; a text: the re-run would not be the same action; undefined: re-run it
    const why = actor !== null && conceders.includes(actor) ? null
      : sus.action.type === 'pass' && s.zones.stack.at(-1) !== topBefore ? 'the object it was resolving left the game'
      : undefined;
    if (why === undefined) {
      // Review fix 1: the answers of the players who conceded are dropped, and every other answer must answer a decision of the player who gave it
      // (core/game.ts#choose), so no answer passes from one player to another.
      const keep = sus.answers.map((_a, i) => i).filter((i) => sus.answeredBy === undefined || !conceders.includes(sus.answeredBy[i]!));
      const answers = keep.map((i) => sus.answers[i]!);
      const by = sus.answeredBy ? keep.map((i) => sus.answeredBy![i]!) : undefined;
      // The concession's own events are turned into triggers now (CR 603.2, 603.6c: leaves-the-battlefield abilities), so the re-run, a new run of the
      // action, finds them waiting in the state.
      collectPendingTriggers(g);
      try {
        const [from, stopsChanged] = rerunStops(s, sus, keep);
        const r = run(from, sus.action, answers, by, stopsChanged);
        return { state: r.state, events: [...g.events, ...r.events] };
      } catch (e) {
        if (!(e instanceof Error)) throw e;
        // CR 104.3a, 800.4a: a pass that started a resolution happened; when the answers given in that resolution no longer fit (one named what the
        // leaver took with them), the resolution goes on for the players left and its decisions are asked again, instead of taking the pass back
        if (sus.action.type === 'pass' && answers.length > 0) {
          const logged = s.log.length;
          g.log(`The choices already made as it resolved no longer fit now that ${names} left the game: it starts resolving again.`, { rules: ['CR 104.3a', 'CR 800.4a', 'CR 734.1'], level: 'warning' });
          try {
            const again = run(cloneState(s), sus.action, []);
            return { state: again.state, events: [...g.events, ...again.events] };
          } catch (e2) {
            if (!(e2 instanceof Error) || e2 instanceof EngineBug) throw e2;
            s.log.length = logged;
            s.counters.log--;
          }
        }
        // a cancel whose follow-up no longer fits: the action stays reversed (CR 734.1) and the game goes on from the state after the concession
        if (sus.action.type === 'cancel') g.log(`${playerName(s, sus.action.player)} cancels.`, { rules: ['CR 734.1'], level: 'info' });
        else g.log(`${playerName(s, actor ?? conceders[0]!)}'s action in progress is taken back: it no longer fits now that ${names} left the game (${e.message}). They may start it again.`, { rules: ['CR 104.3a', 'CR 800.4a', 'CR 734.1'], level: 'warning' });
      }
    } else if (why !== null) {
      g.log(`${playerName(s, actor ?? conceders[0]!)}'s action in progress is taken back: ${why} as ${names} left the game. They may start it again.`, { rules: ['CR 104.3a', 'CR 800.4a', 'CR 734.1'], level: 'warning' });
    } else if (sus.action.type === 'pass' && s.zones.stack.at(-1) === topBefore) {
      keepAnswersOfPass(g, sus, conceders, names);
    }
  }
  advance(g);
  return { state: s, events: g.events };
}

/**
 * The re-run of `sus.action` after a concession: `s` has the stops changed while it was suspended (`withStopsChanged`), which hold if the re-run does not
 * fit; the re-run itself starts with the stops of `sus.base` and takes each change at the decision it was made before, counted among the answers kept.
 */
function rerunStops(s: GameState, sus: NonNullable<GameState['suspended']>, keep: readonly number[]): [GameState, StopsChange[] | undefined] {
  const r = cloneState(s);
  if (sus.stopsChanged === undefined) return [r, undefined];
  for (const p of r.players) {
    const old = sus.base.players.find((x) => x.id === p.id);
    if (old !== undefined) p.stops = clone(old.stops);
  }
  return [r, sus.stopsChanged.map((c) => ({ ...c, at: keep.filter((i) => i < c.at).length }))];
}

/**
 * The pass of a player who conceded had started what is resolving (the last pass, CR 117.4): that pass happened, so the game goes on from the state after the
 * concession, where the same resolution starts as all the players left have passed (core/leave.ts#passPriorityOfLeavers), and the answers the other players
 * already gave in it are used again (CR 104.3a, 800.4a); abilities the concession triggered wait until it has resolved (CR 603.3). They must answer the same decisions in the same order before anything new is asked (tried on a copy);
 * if they don't, the resolution starts again without them, and the log says so.
 */
function keepAnswersOfPass(g: Game, sus: NonNullable<GameState['suspended']>, conceders: readonly string[], names: string): void {
  if (sus.answeredBy === undefined) return;
  // the concession's own events become triggers first (CR 603.2: leaves-the-battlefield abilities). The concession was made while the object was resolving:
  // a resolution is not interrupted, so those abilities wait until it is over and a player would receive priority (CR 603.3, 608.2, 117.5)
  collectPendingTriggers(g);
  const pr = g.s.priority;
  const triggered = g.s.pendingTriggers.length > 0;
  const resolvesNow = triggered && pr.player !== null && pr.passes > 0 && pr.passes >= playersInTheGame(g);
  if (triggered && !resolvesNow) return;
  const keep = sus.answers.map((_a, i) => i).filter((i) => !conceders.includes(sus.answeredBy![i]!));
  if (keep.length === 0) {
    if (resolvesNow) allPassed(g);
    return;
  }
  const answers = keep.map((i) => sus.answers[i]!);
  const by = keep.map((i) => sus.answeredBy![i]!);
  const trial = new Game(cloneState(g.s), answers, by);
  let fits: boolean;
  try {
    if (resolvesNow) allPassed(trial);
    advance(trial);
    fits = trial.answersConsumed;
  } catch (e) {
    if (!(e instanceof NeedDecision) && !(e instanceof Error)) throw e;
    fits = e instanceof NeedDecision && trial.answersConsumed;
  }
  if (fits) g.insertAnswers(answers, by);
  else g.log(`The choices already made as it resolved no longer fit now that ${names} left the game: it starts resolving again.`, { rules: ['CR 104.3a', 'CR 800.4a', 'CR 734.1'], level: 'warning' });
  if (resolvesNow) allPassed(g);
}
