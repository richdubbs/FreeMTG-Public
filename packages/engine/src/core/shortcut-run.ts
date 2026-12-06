/**
 * Shortcuts (CR 733; docs/design/shortcuts.md 3 and 5): performing a proposed shortcut: CR 733.2a (the proposal), 733.2b (each other player accepts or names where they will deviate), 733.2c (it is performed up to there).
 *
 * The `shortcut` action runs through core/apply.ts#run like any priority action, so the consents are ordinary decisions (`g.choose`): the run suspends on
 * each and resumes when it is answered. Once every other player has answered, the same run plays the passes: every recorded action of the body, rebound to
 * the objects of now (core/shortcut.ts#rebindIds), is applied with the answers it took, by the lenient inner runner core/apply.ts passes in (`StepRunner`),
 * on the working state. A step that no longer goes the same way is not applied (CR 733.1) and ends the shortcut; a player's stop point ends it with that
 * player holding priority. Nothing is ever extrapolated: every pass is really played (design 5.7).
 */
import { seatsInTurnOrder } from '../statics/seats';
import { layerSourcesPresent } from '../statics/live';
import type { Action } from '../types/actions';
import type { DecisionAnswer } from '../types/decisions';
import type { GameEvent } from '../types/events';
import type { ObjectId, PlayerId } from '../types/ids';
import type { GameState, TurnActionRec } from '../types/state';
import { EngineBug, Game } from './game';
import { cloneState } from '../util/clone';
import { advance, stepLabel } from './turn';
import { PROPOSE_RULES, rebindIds, shortcutBody, shortcutStepLabel } from './shortcut';

/** What one recorded step gave when the inner runner applied it: the state after it, or why it no longer goes the same way (the step is not applied). */
export type StepRun = { ok: true; state: GameState; events: GameEvent[]; /** The step moved the game to another turn or step, where a question is now pending (suspended on the step). */ asked?: true } | { ok: false; why: string };

/**
 * The lenient inner runner (core/apply.ts#runLenient): `action` with `answers` on a clone of `base`, ending settled, or why not (an illegal action or answer, a
 * question the answers did not cover, answers left over). Leaves an unanswered decision only after a step that moved the game to another turn or step (`asked`).
 */
export type StepRunner = (base: GameState, action: Action, answers: readonly DecisionAnswer[], answeredBy?: readonly PlayerId[], proposer?: PlayerId, libraryPlaces?: ReadonlyMap<ObjectId, ObjectId>) => StepRun;

type ShortcutAction = Extract<Action, { type: 'shortcut' }>;
type Stop = { pass: number; step: number };

/** How the passes ended. */
type Outcome = { kind: 'done' } | { kind: 'over' } | { kind: 'stop'; player: PlayerId } | { kind: 'differs'; why: string } | { kind: 'turn' } | { kind: 'work' };

/**
 * The work a shortcut may do before it ends after a full pass, in permanents looked at: each applied step adds the permanents on the battlefield, four times
 * over when continuous effects change characteristics (every step computes them all again, CR 613), and five times more for each ability it made trigger. A loop that grows the battlefield (a token each pass)
 * costs more each pass, so the passes the engine plays in one go are bounded by the work, not only by their number (the local server runs every table on one
 * thread). The player may propose the shortcut again to go on. Counted, not timed, so a replay plays the same passes.
 */
export const SHORTCUT_MAX_WORK = 2_000_000;
const LAYERED_WEIGHT = 4;
/** A triggered ability a step puts on the stack (CR 603.3) looks at the permanents again as it triggers and as its event is recorded. */
const TRIGGER_WEIGHT = 5;

const nameOf = (g: Game, p: PlayerId): string => g.player(p).name;
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 'es'}`;

/** The other players still in the game, in turn order starting after `proposer` (CR 733.2b). */
function othersInTurnOrder(g: Game, proposer: PlayerId): PlayerId[] {
  const ids = seatsInTurnOrder(g.s);
  const at = ids.indexOf(proposer);
  return [...ids.slice(at + 1), ...ids.slice(0, at)].filter((p) => !g.player(p).hasLost);
}

/**
 * Perform `shortcut` (core/apply.ts#perform): check the proposal (design 2), ask each other player (design 3), then play the passes (design 5). `runStep` is
 * core/apply.ts's lenient inner runner, passed in so this module does not import core/apply.ts (no import cycles).
 */
export function performShortcut(g: Game, action: ShortcutAction, runStep: StepRunner): void {
  const proposer = action.player;
  const body = shortcutBody(g.s, action);
  const steps = body.filter((r) => r.action.player === proposer).map((r) => shortcutStepLabel(g.s, r.action));
  const times = action.times;
  const listed = steps.join(' / ');
  g.log(`${nameOf(g, proposer)} proposes to repeat ${steps.length === 1 ? 'one step' : `${steps.length} steps`} ${times} time${times === 1 ? '' : 's'}: ${listed}${listed.endsWith('.') ? '' : '.'}`, { rules: [...PROPOSE_RULES], level: 'action' });
  // CR 733.2b: each other player, in turn order, accepts or names the point where they want priority
  const stops = new Map<PlayerId, Stop>();
  for (const p of othersInTurnOrder(g, proposer)) {
    const ans = g.choose({
      kind: 'shortcut', player: p, proposer, times, steps, rules: ['CR 733.2b'],
      prompt: `${nameOf(g, proposer)} proposes to repeat ${steps.length === 1 ? 'one step' : `${steps.length} steps`} ${times} time${times === 1 ? '' : 's'}: ${steps.join(' / ')}. Let it run, or name where you want priority.`,
    });
    if (ans.stop !== undefined) {
      stops.set(p, { pass: ans.stop.pass, step: ans.stop.step });
      g.log(`${nameOf(g, p)} will take priority at pass ${ans.stop.pass}, after step ${ans.stop.step}.`, { rules: ['CR 733.2b'], level: 'action' });
    } else {
      g.log(`${nameOf(g, p)} lets it run.`, { rules: ['CR 733.2b'], level: 'action' });
    }
  }
  // The run cleared `pending` (core/apply.ts#run): the proposer receives priority again, as in the state they proposed in (nothing changed since)
  advance(g);
  playPasses(g, action, body, stops, runStep);
}

/** The entry to apply next: a recorded one of the body (and the index after it), or a plain pass for a player the shortcut passes for (consented). */
interface Next {
  rec: Pick<TurnActionRec, 'action' | 'answers' | 'answeredBy' | 'libraryAt'>;
  after: number;
  own: boolean;
}

/**
 * Design 5.1, 5.4, 5.5: play the passes on the working state (`g.s`, replaced by the state after each applied step). Position: (pass number, proposer steps
 * applied in this pass). Between steps, `g.s.pending` says who has priority: the proposer applies their next body entry (another player's entry that comes
 * first was passed for automatically this time); another player is stopped at their stop point, or applies their recorded pass, or a plain pass.
 */
function playPasses(g: Game, action: ShortcutAction, body: readonly TurnActionRec[], stops: ReadonlyMap<PlayerId, Stop>, runStep: StepRunner): void {
  const proposer = action.player;
  const times = action.times;
  // A safety net beyond the design: the steps one pass may take (its entries, and plain passes for the other players), so a pass that never comes back to
  // the proposer (the turn moving on with the others passed for) ends the shortcut instead of running on.
  const cap = body.length + 4 * g.s.players.length + 8;
  // A loop is a thing of one priority sequence (design 5.3): a step that moves the game to another turn or another step of
  // the turn ends the shortcut after it (the step stays applied: it was legal and really happened), so automatic passing never carries a shortcut onward
  const startTurn = g.s.turn.number;
  const startStep = g.s.turn.step;
  let pass = 1;
  let idx = 0;
  let applied = 0;
  let runs = 0;
  let passLog = g.s.log.length;
  let passEvents: GameEvent[] = [];
  let work = 0;
  let outcome: Outcome;
  // the last step applied, when it left a question pending after moving the game on (StepRun.asked)
  let asked: { base: GameState; action: Action; answers: readonly DecisionAnswer[]; answeredBy?: readonly PlayerId[]; places: ReadonlyMap<ObjectId, ObjectId>; events: number } | null = null;
  for (;;) {
    const cur = g.s;
    if (cur.result !== null) {
      outcome = { kind: 'over' };
      break;
    }
    if (idx >= body.length) {
      // Design 5.5: a later pass that went the same way is not worded again (its log lines are cut, its events dropped); the state keeps all of it
      if (pass >= 2) {
        cur.log.length = passLog; // the working state's own array (cloneState copies it), entries shared and never edited
        passEvents = [];
      }
      if (pass >= times) {
        outcome = { kind: 'done' };
        break;
      }
      if (work > SHORTCUT_MAX_WORK) {
        outcome = { kind: 'work' };
        break;
      }
      pass++;
      idx = 0;
      applied = 0;
      runs = 0;
      passLog = cur.log.length;
      continue;
    }
    const pend = cur.pending;
    if (pend === null || pend.kind !== 'priority') throw new EngineBug(`shortcut: a step left a ${pend?.kind ?? 'missing'} decision in the working state`);
    const holder = pend.player;
    let next: Next | null = null;
    if (holder === proposer) {
      let j = idx;
      while (j < body.length && body[j]!.action.player !== proposer) j++;
      if (j >= body.length) {
        idx = j; // the rest are other players' passes: the engine passed for them this time
        continue;
      }
      next = { rec: body[j]!, after: j + 1, own: true };
    } else {
      // CR 733.2b: a player who named a point gets priority the first time they would receive it at or after it
      const stop = stops.get(holder);
      if (stop !== undefined && (pass > stop.pass || (pass === stop.pass && applied >= stop.step))) {
        outcome = { kind: 'stop', player: holder };
        break;
      }
      let j = idx;
      while (j < body.length && body[j]!.action.player !== proposer && body[j]!.action.player !== holder) j++;
      next = j < body.length && body[j]!.action.player === holder
        ? { rec: body[j]!, after: j + 1, own: false }
        : { rec: { action: { type: 'pass', player: holder }, answers: [] }, after: idx, own: false }; // their agreement: passed for
    }
    if (++runs > cap) {
      outcome = { kind: 'differs', why: 'the other players were passed for again and again without the loop coming back' };
      break;
    }
    // Design 5.2: the recorded ids, rebound to the objects of now; the engine checks the rebound step as usual, so a wrong binding can only stop the shortcut
    const placed = Object.entries(next.rec.libraryAt ?? {});
    const rebound = rebindIds(cur, { action: next.rec.action, answers: next.rec.answers, placed: placed.map(([id]) => id) });
    // TurnActionRec.libraryAt: for each rebound id, the card now at the same place of the same library, as this step begins
    const places = new Map<ObjectId, ObjectId>();
    placed.forEach(([, p], i) => { const now = cur.zones.library[p.library]?.[p.at]; if (now !== undefined) places.set(rebound.placed[i]!, now); });
    const r = runStep(cur, rebound.action, rebound.answers, next.rec.answeredBy, proposer, places);
    if (!r.ok) {
      outcome = { kind: 'differs', why: r.why };
      break;
    }
    g.s = r.state;
    const triggered = r.events.reduce((n, e) => n + (e.type === 'abilityTriggered' ? 1 : 0), 0);
    work += g.s.zones.battlefield.length * ((layerSourcesPresent(g.s) ? LAYERED_WEIGHT : 1) + TRIGGER_WEIGHT * triggered);
    if (pass === 1) g.events.push(...r.events);
    else passEvents.push(...r.events);
    idx = next.after;
    if (next.own) applied++;
    if (r.asked === true) asked = { base: cur, action: rebound.action, answers: rebound.answers, ...(next.rec.answeredBy ? { answeredBy: next.rec.answeredBy } : {}), places, events: r.events.length };
    if (g.s.result === null && (g.s.turn.number !== startTurn || g.s.turn.step !== startStep)) {
      outcome = { kind: 'turn' };
      break;
    }
    if (asked !== null) throw new EngineBug('shortcut: a step left a question pending without moving the game on');
  }
  // A pass that ended part-way keeps its log lines and events (what of it was applied stays applied)
  g.events.push(...passEvents);
  // a step that moved the turn on may have been the last of its pass, which is then done in full
  const done = outcome.kind === 'done' ? times : outcome.kind === 'work' ? pass : outcome.kind === 'turn' && idx >= body.length ? pass : pass - 1;
  const full = `${plural(done, 'pass')} done in full`;
  switch (outcome.kind) {
    case 'done':
      g.log(times === 1 ? 'The shortcut is done (1 pass).' : `Passes 2 to ${times} went the same way (${times} passes in all).`, { rules: ['CR 733.2c'], level: 'info' });
      return;
    case 'work':
      g.log(`${pass === 1 ? 'The shortcut ends after its first pass' : `Passes 2 to ${pass} went the same way; the shortcut ends there`} (${pass} of ${times} passes): each pass now takes the engine long, with ${g.s.zones.battlefield.length} permanents on the battlefield. ${nameOf(g, proposer)} may propose it again to go on.`, { rules: ['CR 733.2c'], level: 'info' });
      return;
    case 'over':
      g.log(`The game is over: the shortcut ends during pass ${pass} (${full} before it).`, { rules: ['CR 733.2c'], level: 'info' });
      return;
    case 'stop':
      g.log(`${nameOf(g, outcome.player)} takes priority at pass ${pass}, after step ${applied}, as they asked: the shortcut ends there (${full}).`, { rules: ['CR 733.2b'], level: 'info' });
      return;
    case 'turn': {
      const where = stepLabel(g.s.turn.step);
      const text = `The shortcut ends during pass ${pass}, step ${applied}: the turn moved on (to turn ${g.s.turn.number}, ${where.charAt(0).toLowerCase()}${where.slice(1)}). ${nameOf(g, proposer)} plays on by hand (${full}).`;
      if (asked === null) {
        g.log(text, { rules: ['CR 733.2c'], level: 'info' });
        return;
      }
      // the question the last step left pending is answered by re-running that step from the state before it (core/apply.ts#run): the summary is written there,
      // before the step, so it stays in the log once the question is answered
      const base = cloneState(asked.base);
      new Game(base, []).log(text, { rules: ['CR 733.2c'], level: 'info' });
      const again = runStep(base, asked.action, asked.answers, asked.answeredBy, proposer, asked.places);
      if (!again.ok || again.asked !== true) throw new EngineBug('shortcut: the last step did not go the same way when it was run again');
      g.s = again.state;
      g.events.splice(g.events.length - asked.events, asked.events, ...again.events);
      return;
    }
    case 'differs':
      g.log(`The shortcut stops before pass ${pass}, step ${applied + 1}: the loop no longer goes the same way: ${outcome.why.replace(/\.$/, '')}. ${nameOf(g, proposer)} plays on by hand (${full}).`, { rules: ['CR 733.2c', 'CR 733.1'], level: 'warning' });
      return;
  }
}
