/**
 * Playing against the computer (milestone 10's AI, packages/ai). The computer is a player away from the screen: it acts through its own
 * `GameConnection` seat (LocalConnection.seat), whose view is its player's `viewFor` (CR 400.2: it never sees the human's hand or any library), and it
 * answers each of its decisions with `chooseAction` on that view after a short delay, so the human sees its moves one at a time. The screen keeps the
 * human's view the whole game (no pass cover); the human's connection is the one the game screen renders, exactly as in hot-seat.
 *
 * Pace: the game screen shows each change after the board has animated it (the client's connection/PacedConnection.ts). The
 * computer acts through its own seat, not through that screen, so it first waits until the board has shown every change (`attachPacer`, the screen's
 * `busy()`), then pauses like a person would (`delayMs`); acting on a timer alone let the screen fall behind, skip animations and cut long ones short. A
 * board that stays busy longer than `maxBoardWaitMs` (a stuck or very long animation) never holds the computer up for good: it acts anyway.
 *
 * Moved here from packages/client/src/game/computer.ts, without React or the DOM, so the local server's table channel
 * (packages/server/src/table) runs the same games. The client's game/computer.ts re-exports it and registers each game for its screen's pace.
 */
import { AI_STOPS, chooseAction } from '@openmtg/ai';
import { GameSession, chooseObjectsLimitHolds, decidingPlayer, type Action, type Decision, type DecisionAnswer, type GameConfig, type GameView, type PlayerId, type TargetChoice, repeatSummary } from '@openmtg/engine';
import type { ComputerPacer, ComputerSpeed, PacedComputers } from './computerPacer';
import type { ActResult, GameConnection } from './GameConnection';
import { LocalConnection, type LocalConnectionOptions } from './LocalConnection';
import { stackPace } from './stackPace';

export type { ComputerSpeed } from './computerPacer';

/** The pause before each computer action at an animation speed (Settings): long enough to see each move, never zero. */
export function computerDelayMs(speed: ComputerSpeed): number {
  return { off: 250, fast: 450, normal: 750, slow: 1200 }[speed];
}

/**
 * Whether the computer's next action is a routine step: passing priority (CR 117.3d), playing a land (a special action that never uses the stack, CR 116.2a,
 * 305.1), or an answer inside a move already under way (its costs, targets, modes, "you may" and other choices while a spell or ability is cast or
 * resolves). These come with a short pause (`routineDelayMs`); casting a spell, activating an ability, any other special action and declaring attackers or
 * blockers keep the full one, so the player sees each such move coming. The board still shows every change in full either way, and the length of a pause
 * never opens or closes a moment to respond: those are the engine's priority (CR 117.3).
 */
export function isRoutineAction(d: Decision, a: Action | null): boolean {
  if (a === null || a.type === 'pass' || a.type === 'playLand' || a.type === 'cancel') return true;
  if (a.type === 'answer') return d.kind !== 'declareAttackers' && d.kind !== 'declareBlockers';
  return false;
}

/** The pause before a routine step (isRoutineAction) at a full pause of `delayMs`: a quarter of it, at least 80 ms, never more than the full pause. */
export function routineDelayMs(delayMs: number): number {
  return Math.min(delayMs, Math.max(80, Math.round(delayMs / 4)));
}

/** The longest the computer waits for the board to finish showing changes before it acts anyway (ms). */
export const COMPUTER_MAX_BOARD_WAIT_MS = 8000;

/**
 * The longest a decision of the computer may stay unanswered (ms, from when it became the computer's): past it the computer stops thinking about it and
 * takes the first fallback the engine accepts (pass priority, CR 117.3d; else the most cautious legal answer), so the game never waits on it for good.
 */
export const COMPUTER_DECISION_LIMIT_MS = 20000;

/** The longest one action of the computer may take to be applied (ms): an answer that never comes back counts as refused. */
export const COMPUTER_ACT_LIMIT_MS = 10000;

export type Chooser = (view: GameView, decision: Decision, seed: string) => Action;

/**
 * How many times one turn may come back to the same position at one of the computer's decisions before the computer treats it as a loop it is stuck in
 * (Basalt Monolith untapped with its own mana again and again) and answers with its most cautious answer instead (pass priority, CR 117.3d).
 */
export const COMPUTER_LOOP_REPEATS = 20;

/** What the screen says when the computer stopped a loop of its own moves. */
export function loopStoppedText(name: string, repeats: number): string {
  return `${name} kept making the same moves: the game came back to the same position ${repeats} times this turn, so it stopped and passed instead. The game goes on.`;
}

/**
 * The positions of one turn at the computer's decisions (each decision counted once), to notice an optional loop it would otherwise repeat for ever
 * (CR 732.2a: a player doing an optional loop names how many times). Exported for tests.
 */
export class LoopWatch {
  private turn = -1;
  private readonly seen = new Map<string, number>();
  private lastDecision: string | null = null;

  constructor(private readonly limit = COMPUTER_LOOP_REPEATS) {}

  /** Counts `position` at decision `decisionId` of `turn`; true once this turn has reached that position `limit` times. */
  note(turn: number, decisionId: string, position: string): boolean {
    if (turn !== this.turn) {
      this.turn = turn;
      this.seen.clear();
      this.lastDecision = null;
    }
    if (decisionId !== this.lastDecision) {
      this.lastDecision = decisionId;
      this.seen.set(position, (this.seen.get(position) ?? 0) + 1);
    }
    return (this.seen.get(position) ?? 0) >= this.limit;
  }
}

export interface ComputerOptions {
  /**
   * Pause before each of the computer's actions (ms), so its moves are visible. With a `pacer` it starts once the board is idle, and is the same on any
   * stack (the board already paces a big pile, board/fx/stackPace.ts). Without one (no board: tests) it is shortened on a stack of more than 5 objects
   * (stack acceleration): the computer passing on a big pile of triggers is then the pause before the next resolution. A function is read before each
   * pause, so a setting changed during the game applies from the next action on.
   */
  delayMs: number | (() => number);
  /** The game screen's pace: the computer waits while it is busy (at most `maxBoardWaitMs`). None: it acts on the delay alone. */
  pacer?: ComputerPacer;
  /** The longest wait for a busy board before acting anyway (ms; default COMPUTER_MAX_BOARD_WAIT_MS). */
  maxBoardWaitMs?: number;
  /** The longest a decision may stay unanswered before the computer falls back (ms; default COMPUTER_DECISION_LIMIT_MS). */
  decisionLimitMs?: number;
  /** Seed for the AI's choices between equally good plays (with the decision id, so a replay plays the same). */
  seed: string;
  /** The AI (default packages/ai `chooseAction`); tests pass their own. */
  choose?: Chooser;
  /**
   * Called with a message when the computer gives up on a decision (its AI failed twice and no fallback answer was accepted), and with
   * null when the game moves on to another decision. The screen shows the message, so the human is never left "waiting" forever.
   */
  onStuck?: (message: string | null) => void;
  /** The game's position now (`repeatSummary` of the state): with it the computer notices a loop of its own moves (LoopWatch). */
  position?: () => string;
  /** Called with `loopStoppedText` when the computer stopped a loop of its own moves. */
  onLoop?: (message: string) => void;
}

/** The decision the seat's player must make now, or null. */
function dueDecision(view: GameView): Decision | null {
  const d = view.pending;
  return !view.result && d && view.viewer !== null && decidingPlayer(d) === view.viewer ? d : null; // std-control-3: a player this seat controls too (CR 724.5)
}

/**
 * An answer that is always legal when the AI's own answer was rejected: pass priority (CR 117.3d), cancel (CR 734.1), or for the declaration of blockers
 * (never cancellable) the engine's own example that obeys the requirements (CR 509.1c), or no blocks when none is enforced (CR 509.1, 509.1b: blocking
 * nothing breaks no restriction); null when there is none. Exported for tests.
 */
export function fallback(d: Decision): Action | null {
  return fallbacks(d)[0] ?? null;
}

/**
 * Every fallback answer for `d`, most cautious first; the computer tries them in order until the engine accepts one, so a decision its AI can't answer
 * never stops the game: choose nothing where nothing may be chosen ("up to one target", CR 115.1, 601.2c), else the first legal
 * choices; keep the hand; resolve a manual text with no adjustments (the computer passes the trigger rather than halting). Exported for tests.
 */
export function fallbacks(d: Decision, view?: GameView): Action[] {
  if (d.kind === 'priority') return [{ type: 'pass', player: d.player }];
  const out: Action[] = [];
  const answer = (a: DecisionAnswer) => out.push({ type: 'answer', player: d.player, decisionId: d.id, answer: a });
  if (d.cancellable) out.push({ type: 'cancel', player: d.player });
  switch (d.kind) {
    case 'declareBlockers':
      answer({ kind: 'declareBlockers', blocks: d.mustObey !== undefined && d.obeying ? d.obeying : [] });
      if (d.mustObey !== undefined && d.obeying) answer({ kind: 'declareBlockers', blocks: [] });
      break;
    case 'declareAttackers': {
      // CR 508.1d: when the requirements are enforced (or every candidate must attack), the engine's own declaration that obeys them comes first.
      const obey = (d.mustObey !== undefined || d.allAttack === true) && d.obeying ? d.obeying : null;
      if (obey) answer({ kind: 'declareAttackers', attacks: obey });
      if (!obey || obey.length > 0) answer({ kind: 'declareAttackers', attacks: [] });
      break;
    }
    case 'assignDamage': {
      // CR 510.1c-d, 702.19b-c: lethal damage to each blocker in turn, then the planeswalker attacked, then the rest to what the creature tramples over
      // (or to the last blocker when it has no trample); else all of it to the first recipient.
      const rank = (r: (typeof d.recipients)[number]) => (r.trampleTarget ? 2 : r.attacked ? 1 : 0);
      const ordered = [...d.recipients].sort((a, b) => rank(a) - rank(b));
      const amounts = ordered.map((r) => ({ id: r.id, amount: 0 }));
      let left = d.amount;
      ordered.forEach((r, i) => {
        if (r.trampleTarget) return;
        const n = Math.min(left, Math.max(0, r.lethal));
        amounts[i]!.amount += n;
        left -= n;
      });
      if (left > 0 && amounts.length > 0) {
        const target = ordered.findIndex((r) => r.trampleTarget);
        const last = ordered.map((r) => !r.trampleTarget).lastIndexOf(true);
        amounts[target >= 0 ? target : last >= 0 ? last : 0]!.amount += left;
      }
      if (amounts.length > 0) {
        answer({ kind: 'assignDamage', amounts });
        answer({ kind: 'assignDamage', amounts: d.recipients.map((r, i) => ({ id: r.id, amount: i === 0 ? d.amount : 0 })) });
      }
      break;
    }
    case 'chooseTargets': {
      const all: TargetChoice[] = [...d.objects.map((id) => ({ kind: 'object' as const, id })), ...d.players.map((id) => ({ kind: 'player' as const, id }))];
      if (d.min === 0) answer({ kind: 'chooseTargets', targets: [] });
      else if (all.length >= d.min) {
        answer({ kind: 'chooseTargets', targets: all.slice(0, d.min) });
        answer({ kind: 'chooseTargets', targets: all.slice(-d.min) });
        // edh-d-83 (CR 115.1, 601.2c): "for each player, choose target ... that player controls" takes one object of each player (the owner's for a card in a graveyard): the first
        // candidate of each, when there are enough players
        const objs = view === undefined ? [] : d.objects.filter((id) => view.objects[id] !== undefined);
        const keyOf = (id: string): string => { const o = view!.objects[id]!; return o.zone === 'graveyard' ? o.owner : o.controller; };
        const firstOfEach = objs.filter((id, i) => objs.findIndex((x) => keyOf(x) === keyOf(id)) === i);
        if (d.min > 1 && firstOfEach.length >= d.min) answer({ kind: 'chooseTargets', targets: firstOfEach.slice(0, d.min).map((id) => ({ kind: 'object' as const, id })) });
      }
      break;
    }
    case 'chooseObjects':
      if (d.min === 0) answer({ kind: 'chooseObjects', ids: [] });
      else if (d.options.length >= d.min) {
        // CR 608.2d: under a total limit ("total power 4 or less"), the options with the smallest values first (the largest for "or more")
        if (d.limit !== undefined) {
          const values = d.limit.values;
          const up = d.limit.op === '>=' || d.limit.op === '>';
          const ids = [...d.options].sort((a, b) => (up ? -1 : 1) * ((values[a] ?? 0) - (values[b] ?? 0))).slice(0, d.min);
          if (chooseObjectsLimitHolds(d, ids)) answer({ kind: 'chooseObjects', ids });
        }
        answer({ kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
      }
      break;
    case 'chooseOption': {
      const usable = d.options.filter((o) => o.disabled === undefined).map((o) => o.id);
      if (d.min === 0) answer({ kind: 'chooseOption', ids: [] });
      else if (usable.length >= d.min) answer({ kind: 'chooseOption', ids: usable.slice(0, d.min) });
      else if (d.allowRepeat && usable.length > 0) answer({ kind: 'chooseOption', ids: Array<string>(d.min).fill(usable[0]!) });
      break;
    }
    case 'chooseNumber':
      answer({ kind: 'chooseNumber', n: d.min });
      break;
    case 'chooseColor':
      if (d.options[0]) answer({ kind: 'chooseColor', color: d.options[0] });
      break;
    case 'yesNo':
      answer({ kind: 'yesNo', yes: false });
      answer({ kind: 'yesNo', yes: true });
      break;
    case 'order':
      answer({ kind: 'order', ids: d.items.map((i) => i.id) });
      break;
    case 'chooseReplacement':
      for (const o of d.options) answer({ kind: 'chooseReplacement', id: o.id });
      break;
    case 'manualResolve':
      answer({ kind: 'manualResolve', ops: [] });
      break;
    case 'payCost':
      answer({ kind: 'payCost', auto: true });
      break;
    case 'mulligan':
      answer({ kind: 'mulligan', keep: true });
      break;
    case 'playFirst':
      answer({ kind: 'playFirst', player: d.player });
      break;
    case 'commanderZone':
      answer({ kind: 'commanderZone', command: true });
      answer({ kind: 'commanderZone', command: false });
      break;
    case 'shortcut': // shortcuts (engine docs/design/shortcuts.md 3): CR 733.2b, let another player's proposed shortcut run
      answer({ kind: 'shortcut' });
      break;
    case 'drawOffer': // CR 733.4: play on
      answer({ kind: 'drawOffer', accept: false });
      break;
    default:
      break;
  }
  return out;
}

/**
 * A decision without its id: the same question asked again (a refused answer that led back to it under a new id) reads the same. Priority has no shape
 * (its question reads the same all game; the AI moves on from a cast it took back itself). Exported for tests.
 */
export function decisionShape(d: Decision): string | null {
  if (d.kind === 'priority') return null;
  const { id: _id, ...rest } = d;
  return JSON.stringify(rest);
}

/** An action without the decision id it answers, to compare answers to the same question asked twice. */
const answerKey = (a: Action): string => JSON.stringify(a.type === 'answer' ? { ...a, decisionId: '' } : a);

/** The answers the engine refused, by decision shape, for one turn: a refused answer is never sent again unchanged (at most 64 shapes kept). */
export class RefusedAnswers {
  private turn = -1;
  private readonly byShape = new Map<string, Set<string>>();
  /** Forget the refusals of earlier turns (the game has changed since). */
  at(turn: number): this {
    if (turn !== this.turn) {
      this.turn = turn;
      this.byShape.clear();
    }
    return this;
  }
  has(d: Decision, a: Action): boolean {
    const shape = decisionShape(d);
    return shape !== null && this.byShape.get(shape)?.has(answerKey(a)) === true;
  }
  add(d: Decision, a: Action): void {
    const shape = decisionShape(d);
    if (shape === null) return;
    if (!this.byShape.has(shape) && this.byShape.size >= 64) this.byShape.delete(this.byShape.keys().next().value!);
    const set = this.byShape.get(shape) ?? new Set<string>();
    set.add(answerKey(a));
    this.byShape.set(shape, set);
  }
}

/**
 * Let the computer answer every decision of `seat`'s player, one action per `delayMs` (after the board is idle, with a `pacer`). Returns the function
 * that stops it. The computer reads only `seat.view()` (its own player's view) and acts only through `seat.act`.
 */
export function runComputer(seat: Pick<GameConnection, 'view' | 'act' | 'subscribe'>, opts: ComputerOptions): () => void {
  const choose = opts.choose ?? chooseAction;
  const pacer = opts.pacer;
  const maxWait = opts.maxBoardWaitMs ?? COMPUTER_MAX_BOARD_WAIT_MS;
  const limitMs = opts.decisionLimitMs ?? COMPUTER_DECISION_LIMIT_MS;
  const loops = new LoopWatch();
  const delayMs = (): number => (typeof opts.delayMs === 'function' ? opts.delayMs() : opts.delayMs);
  /** The decision being timed, and the timer that ends its time. */
  let timed: string | null = null;
  let limitTimer: ReturnType<typeof setTimeout> | null = null;
  /** The action in flight, applied with a time limit: one that never answers counts as refused. */
  const act = (a: Action): Promise<ActResult> =>
    new Promise<ActResult>((resolve) => {
      const t = setTimeout(() => {
        console.error('[Computer] no answer to its action in time', a);
        resolve({ ok: false, error: { message: 'The action took too long.', rules: [] } });
      }, COMPUTER_ACT_LIMIT_MS);
      seat.act(a).then(
        (r) => {
          clearTimeout(t);
          resolve(r);
        },
        (e: unknown) => {
          clearTimeout(t);
          console.error('[Computer] its action failed', a, e);
          resolve({ ok: false, error: { message: String(e), rules: [] } });
        },
      );
    });

  /** The decision took too long: drop whatever the computer was doing about it and answer with the fallbacks. */
  const outOfTime = async (id: string) => {
    limitTimer = null;
    const d = dueDecision(seat.view());
    if (stopped || !d || d.id !== id || stuckOn === id) return;
    console.error(`[Computer] no answer within ${limitMs} ms; falling back`, d.kind, d.id);
    if (timer !== null) clearTimeout(timer);
    timer = null;
    quitWaiting();
    acting = true;
    let ok = false;
    try {
      for (const fb of fallbacks(d, seat.view())) {
        if (stopped || seat.view().pending?.id !== d.id) break;
        const r = await act(fb);
        if (r.ok) {
          ok = true;
          break;
        }
      }
    } finally {
      acting = false;
    }
    if (!ok && !stopped && seat.view().pending?.id === d.id) {
      stuckOn = d.id;
      opts.onStuck?.(`${seat.view().players.find((p) => p.id === d.player)?.name ?? 'The computer'} could not decide: ${d.prompt} You can concede or leave the game.`);
    }
    schedule();
  };

  /** Time each new decision of the computer from the moment it is due. */
  const timeDecision = (d: Decision | null) => {
    if (d?.id === timed) return;
    if (limitTimer !== null) clearTimeout(limitTimer);
    limitTimer = null;
    timed = d?.id ?? null;
    if (d && !stopped) {
      const id = d.id;
      limitTimer = setTimeout(() => void outOfTime(id), limitMs);
    }
  };
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** While waiting for a busy board: the timer that ends the wait anyway. */
  let waitTimer: ReturnType<typeof setTimeout> | null = null;
  /** The board stayed busy too long: the next action no longer waits for it. */
  let waitedOut = false;
  let stopped = false;
  let acting = false;
  /** Consecutive failed attempts at one decision (the AI is deterministic: a third try would fail the same way). */
  let failed: { id: string; count: number } | null = null;
  /** The decision the computer gave up on; it waits until the game moves on (the human concedes or leaves). */
  let stuckOn: string | null = null;
  /** The answers the engine refused this turn, so none is sent again unchanged. */
  const refused = new RefusedAnswers();

  /** The board is still showing earlier changes, and the computer has not waited too long for it already. */
  const boardBusy = () => pacer !== undefined && !waitedOut && pacer.busy();

  /** The action chosen for a decision after its short pause (to size the rest of it), kept for the step while the view is still the same. */
  let planned: { id: string; view: GameView; action: Action | null } | null = null;
  const pick = (view: GameView, d: Decision): { action: Action | null } => {
    if (planned !== null && planned.id === d.id) return planned; // one choice per decision: the same decision keeps the action chosen during its short pause
    let action: Action | null;
    try {
      action = choose(view, d, `${opts.seed}:${d.id}`);
    } catch (e) {
      console.error('[Computer] the AI could not choose', d, e);
      action = fallback(d);
    }
    // The time limit is for a decision with no answer, and this one has its answer now: the clock starts again for applying it. A timer cannot fire while the
    // AI is choosing, so a limit that ran out during a slow choice would fire right after it and replace the chosen move with a pass.
    if (timed === d.id) {
      timed = null;
      timeDecision(d);
    }
    planned = { id: d.id, view, action };
    return planned;
  };

  const quitWaiting = () => {
    if (waitTimer !== null) clearTimeout(waitTimer);
    waitTimer = null;
    waitedOut = false;
  };

  const step = async () => {
    const view = seat.view();
    const d = dueDecision(view);
    if (stopped || !d) return;
    // The board started showing a change during the pause: wait for it again, then pause again.
    if (boardBusy()) {
      schedule();
      return;
    }
    quitWaiting();
    const looping = opts.position !== undefined && loops.note(view.turn.number, d.id, opts.position());
    acting = true;
    let ok = false;
    try {
      // a loop of the computer's own moves: the fallback instead of the AI's choice (LoopWatch)
      let action: Action | null = looping ? fallback(d) : pick(view, d).action;
      planned = null;
      const refusedHere = refused.at(view.turn?.number ?? 0);
      // A refused answer is never sent again unchanged: the same question asked again goes straight to the fallbacks.
      if (action && refusedHere.has(d, action)) {
        console.debug('[Computer] that answer was refused before; answering with a fallback', d.kind, action);
        action = null;
      }
      let r: ActResult | null = action ? await act(action) : null;
      if (r && !r.ok) {
        console.error('[Computer] action rejected', action, r.error);
        refusedHere.add(d, action!);
      }
      // The fallbacks in turn until one is accepted (the one `pick` fell back to when the AI threw is tried again only if nothing else works).
      for (const fb of r?.ok ? [] : fallbacks(d, view)) {
        if (stopped || seat.view().pending?.id !== d.id) break;
        if (refusedHere.has(d, fb)) continue;
        r = await act(fb);
        if (r.ok) break;
        console.error('[Computer] fallback rejected', fb, r.error);
        refusedHere.add(d, fb);
      }
      ok = r !== null && r.ok;
    } finally {
      acting = false;
    }
    if (ok && looping) {
      console.warn('[Computer] the same position came back too often this turn; it answered with its fallback', d.kind, d.id);
      opts.onLoop?.(loopStoppedText(view.players.find((p) => p.id === d.player)?.name ?? 'The computer', COMPUTER_LOOP_REPEATS));
    }
    if (ok) failed = null;
    else {
      failed = failed?.id === d.id ? { id: d.id, count: failed.count + 1 } : { id: d.id, count: 1 };
      if (failed.count >= 2) {
        stuckOn = d.id;
        opts.onStuck?.(`${view.players.find((p) => p.id === d.player)?.name ?? 'The computer'} could not decide: ${d.prompt} You can concede or leave the game.`);
      }
    }
    schedule();
  };

  function schedule() {
    const d = stopped ? null : dueDecision(seat.view());
    timeDecision(d);
    if (stuckOn !== null && d?.id !== stuckOn) {
      stuckOn = null;
      opts.onStuck?.(null);
    }
    if (stopped || !d || d.id === stuckOn) {
      quitWaiting();
      return;
    }
    if (timer !== null || acting) return;
    if (boardBusy()) {
      waitTimer ??= setTimeout(() => {
        waitTimer = null;
        console.debug(`[Computer] the board was busy for ${maxWait} ms; acting anyway`);
        waitedOut = true;
        schedule();
      }, maxWait);
      return;
    }
    if (waitTimer !== null) clearTimeout(waitTimer);
    waitTimer = null;
    // First the short pause of a routine step; then the action is chosen (in a timer, never inside a change notification), and a move that is not routine
    // (isRoutineAction) waits out the rest of the full pause. Without a board, both parts are shortened on a big stack.
    const pace = pacer ? 1 : stackPace(seat.view().zones.stack.length);
    const full = delayMs();
    const short = routineDelayMs(full);
    timer = setTimeout(() => {
      timer = null;
      const view = seat.view();
      const now = dueDecision(view);
      if (stopped || !now) return;
      // The board started showing a change during the short pause: wait for it, then pause again (before choosing).
      if (boardBusy()) {
        schedule();
        return;
      }
      const rest = isRoutineAction(now, pick(view, now).action) ? 0 : Math.round((full - short) * pace);
      if (rest <= 0) {
        void step();
        return;
      }
      timer = setTimeout(() => {
        timer = null;
        void step();
      }, rest);
    }, Math.round(short * pace));
  }

  const unsubscribe = seat.subscribe(schedule);
  const unsubscribePacer = pacer?.subscribe(schedule);
  schedule();
  return () => {
    stopped = true;
    unsubscribe();
    unsubscribePacer?.();
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (limitTimer !== null) clearTimeout(limitTimer);
    limitTimer = null;
    quitWaiting();
  };
}

const asList = (p: PlayerId | readonly PlayerId[]): readonly PlayerId[] => (typeof p === 'string' ? [p] : p);

/**
 * The config for a game against the computer: each computer player (one, or M12-4b several) gets the AI's stops (AI_STOPS), so auto-pass never skips its
 * instant windows.
 */
export function withComputerStops(config: GameConfig, computers: PlayerId | readonly PlayerId[]): GameConfig {
  const ids = asList(computers);
  return {
    ...config,
    players: config.players.map((p) => (p.id !== undefined && ids.includes(p.id) ? { ...p, stops: { ...AI_STOPS, ownTurn: [...AI_STOPS.ownTurn], opponentTurn: [...AI_STOPS.opponentTurn] } } : p)),
  };
}

/**
 * A game against the computer, as the game screen's connection: the human seats of a LocalConnection. The computer plays while the screen is subscribed
 * (from the first subscriber to the last), so leaving the game, or a rematch replacing it, stops the computer.
 *
 * M12-4b (m12 design 5.3 items 4-5): any mix of people and computers. `humans` are the people at this screen (one: the screen always shows that player;
 * several: hot-seat hand-offs between them, LocalConnection); each of `computers` plays through its own seat (its own player's `viewFor`, CR 400.2), one
 * action at a time with the delay, so three computers act one after another. A computer that left the game simply has nothing more to decide.
 */
export class ComputerGame implements GameConnection, PacedComputers {
  readonly kind = 'local' as const;
  readonly local: LocalConnection;
  readonly humans: readonly PlayerId[];
  readonly computers: readonly PlayerId[];
  private stops: (() => void)[] = [];
  private subscribers = 0;
  /** The game screen's pace (attachPacer), or null with no board. */
  private pacer: ComputerPacer | null = null;
  /** Why each computer stopped playing (it could not decide), by player. */
  private readonly stuck = new Map<PlayerId, string>();
  private readonly listeners = new Set<() => void>();
  /** The pause before each computer action now (ms): the options' own until `setSpeed`. */
  private delayMs: number | (() => number);

  /** `source`: a new game's config, or a restored game (GameSession.fromJSON of a saved game, whose config already has the computers' stops). */
  constructor(source: GameConfig | GameSession, humans: PlayerId | readonly PlayerId[], computers: PlayerId | readonly PlayerId[], private readonly opts: ComputerOptions) {
    this.delayMs = opts.delayMs;
    this.humans = [...asList(humans)];
    this.computers = [...asList(computers)];
    if (this.computers.length === 0) throw new Error('ComputerGame: no computer player');
    if (this.computers.some((c) => this.humans.includes(c))) throw new Error('ComputerGame: a player is both a person and a computer');
    this.local = this.makeLocal(source instanceof GameSession ? source : withComputerStops(source, this.computers), { seats: this.humans });
  }

  /**
   * Makes the human seats' LocalConnection (called once, from the constructor). The client's subclass makes it through its own module path, so its tests
   * can watch the connections a screen makes.
   */
  protected makeLocal(source: GameConfig | GameSession, opts: LocalConnectionOptions): LocalConnection {
    return new LocalConnection(source, opts);
  }

  /**
   * F8: the computers wait while `pacer` (the game screen's PacedConnection) is busy before each action. Returns the function that detaches it. The
   * computers that are playing start again with it (their pending pause starts over).
   */
  attachPacer(pacer: ComputerPacer): () => void {
    this.pacer = pacer;
    this.restart();
    return () => {
      if (this.pacer !== pacer) return;
      this.pacer = null;
      this.restart();
    };
  }

  private start(): void {
    const pacer = this.pacer ?? this.opts.pacer;
    this.stops = this.computers.map((c) =>
      runComputer(this.local.seat(c), {
        ...this.opts,
        delayMs: this.currentDelay,
        ...(pacer ? { pacer } : {}),
        onStuck: (m) => this.onStuck(c, m),
        position: () => repeatSummary(this.local.session.state),
        onLoop: (m) => this.onLoop(m),
      }),
    );
  }

  /** The pause before the computers' next action (ms). */
  private readonly currentDelay = (): number => (typeof this.delayMs === 'function' ? this.delayMs() : this.delayMs);

  /** The Animation speed setting changed during the game: the computers' next pause is that speed's (`computerDelayMs`); a pause under way keeps its length. */
  setSpeed(speed: ComputerSpeed): void {
    this.delayMs = computerDelayMs(speed);
  }

  private stop(): void {
    for (const stop of this.stops) stop();
    this.stops = [];
  }

  private restart(): void {
    if (this.subscribers === 0) return;
    this.stop();
    // A computer that had given up tries again from the start (it says so again if it still cannot decide).
    for (const c of [...this.stuck.keys()]) this.onStuck(c, null);
    this.start();
  }

  /** The first (in a one-computer game: the) human and computer player, as before milestone 12. */
  get human(): PlayerId {
    return this.humans[0]!;
  }
  get computer(): PlayerId {
    return this.computers[0]!;
  }

  readonly view = () => this.local.view();
  readonly legalActions = () => this.local.legalActions();
  readonly act = (a: Action) => this.local.act(a);
  readonly canUndo = () => this.local.canUndo();
  readonly undo = () => this.local.undo();
  readonly undoBlocked = () => this.local.undoBlocked();
  readonly handoff = () => this.local.handoff();
  readonly acceptHandoff = () => this.local.acceptHandoff();
  readonly seated = () => this.local.seated();
  /** ui/arena: the human seat's event feed (the computer's moves included, redacted for the human, CR 400.2), for the board's animations. */
  readonly events = () => this.local.events();
  /** Why a computer stopped playing (it could not decide), or null while they all play normally. */
  readonly status = (): string | null => [...this.stuck.values()][0] ?? (this.loopNote && this.loopNote.turn === this.local.view().turn.number ? this.loopNote.text : null);
  /** The computer stopped a loop of its own moves this turn: what the screen says, until the turn ends. */
  private loopNote: { turn: number; text: string } | null = null;

  private onLoop(text: string): void {
    const turn = this.local.view().turn.number;
    if (this.loopNote?.turn === turn && this.loopNote.text === text) return;
    this.loopNote = { turn, text };
    for (const l of [...this.listeners]) l();
  }

  private onStuck(player: PlayerId, message: string | null): void {
    if (message === null) this.stuck.delete(player);
    else this.stuck.set(player, message);
    this.opts.onStuck?.(message);
    for (const l of [...this.listeners]) l();
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    const off = this.local.subscribe(listener);
    this.listeners.add(listener);
    if (this.subscribers++ === 0) this.start();
    let done = false;
    return () => {
      if (done) return;
      done = true;
      off();
      this.listeners.delete(listener);
      if (--this.subscribers === 0) this.stop();
    };
  };
}
