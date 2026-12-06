/**
 * The mutable context used while processing one action.
 *
 * Engine code is ordinary imperative code that mutates `g.s` (a private clone of the
 * input state). When it needs a player's decision it calls `g.choose(...)`:
 *  - if the answer was already supplied (re-execution), it is validated and returned;
 *  - otherwise a NeedDecision is thrown, the run stops, and applyAction returns a state
 *    whose `pending` is that decision and whose `suspended` remembers how to resume.
 * Because the engine is deterministic (seeded RNG inside the state), re-running the same
 * action from the same base state with the same answers reproduces exactly the same game.
 */
import type { GameState, LogEntry, GameObject, LastKnown, PlayerState, StopsChange } from '../types/state';
import type { CardDef } from '../types/card';
import { clone, cloneStateForResume, deepFreeze } from '../util/clone';
import type { Decision, DecisionAnswer, AnswerFor } from '../types/decisions';
import type { GameEvent } from '../types/events';
import type { ObjectId, PlayerId } from '../types/ids';
import { EngineBug, IllegalAction, IllegalAnswer, NeedDecision } from './errors';
import { validateAnswer } from './validate';
import { withDecider } from './player-control';
import { charsNameOf } from './chars-name';
import { copyRunBook, loadRunBook, saveRunBook, type RunBook } from './run-bookkeeping';

// The error / control-flow types moved to core/errors.ts (to break an import cycle); re-exported here for existing imports.
export { NeedDecision, IllegalAction, IllegalAnswer, EngineBug };

/**
 * M6-0 (m6 design 2.4), M6-1 (E2, D3): the replacement effects already applied to an event and to the events that replace it (CR 614.5), per BRANCH.
 * Declared here (effects/api.ts re-exports it) so this module does not import the interpreter's types: types/ reach core/game.ts, and the ability schema
 * generator (scripts/gen-ability-schema.ts) type-checks everything types/ability.ts reaches.
 */
export interface ReplacementChain {
  readonly used: ReadonlySet<string>;
  readonly parent: ReplacementChain | null;
  /**
   * w8-followups (CR 614.5, 616.1, 616.1e): answers already given to optional replacement effects ("you may instead ...") for the event these steps belong to, by
   * candidate id. effects/bodies/m5.ts#thenAfterCreate sets it for the tokens a "those tokens plus a Food token" effect adds: an optional effect applied to the event
   * after that one applies to the added tokens too, with the answer its controller gave once (effects/propose.ts#runPipeline does not ask again).
   */
  readonly decided?: ReadonlyMap<string, boolean>;
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** A decision without its id (the engine assigns ids). */
export type DecisionInput = DistributiveOmit<Decision, 'id'>;

/** A log line that starts with the anonymous name of a face-down object (`Game#nameOf`) starts with a capital, as a sentence does. */
const sentenceCase = (text: string): string => (text.startsWith('a face-down ') ? `A${text.slice(1)}` : text);

/** core/resume.ts: a copy of a run at one point: its working state, how many events and answers it had, and its own bookkeeping (core/run-bookkeeping.ts). */
export interface RunSnapshot {
  state: GameState;
  events: number;
  cursor: number;
  /** Absent (a concession going back to a checkpoint, core/apply.ts): the run's own bookkeeping is left as it is. */
  book?: RunBook;
  fields?: readonly [string, unknown][];
  renewed?: readonly [ObjectId, ObjectId][];
  listeners?: number;
}

/** The fields of a `Game` that a snapshot does not copy: what the run is (its state, events, answers, listeners) and how it keeps resume points. */
const RUN_FIELDS: ReadonlySet<string> = new Set([
  's', 'events', 'cursor', 'answers', 'answeredBy', 'listeners', 'defsOwned', 'renewed', 'checkpoint', 'beforeChoose', 'stopsChanged', 'orderByPosition',
  'resumable', 'resumePoint', 'resumeGap', 'resumeWait', 'resumePlaced', 'loopPoint', 'loopArmed', 'loopNext', 'loopGap',
]);

export class Game {
  readonly events: GameEvent[] = [];
  private cursor = 0;
  /**
   * M6-0 (m6 design 2.4): the replacement chain of the proposal being worked out (CR 614.5, per branch; effects/api.ts#ReplacementChain). Transient like
   * `events`, rebuilt deterministically on re-execution, never in the state. Nothing sets it before M6-1.
   */
  chain: ReplacementChain | null = null;
  /**
   * FAST5X E28 review (CR 603.10a, 608.2h): the characteristics of the objects that leave their zones in ONE event (a "destroy all", the permanents of one
   * state-based action check, a sacrifice of several at once), taken just before the first of them moves; `moveObject` writes them as each one's last known
   * information instead of what is left once the others are gone (a granter of persist that left first). Set by core/zones.ts#leavingTogether. Transient like
   * `chain`, never in the state.
   */
  leaving: Map<ObjectId, LastKnown['chars']> | null = null;
  /**
   * edh-zones-7 (CR 614.1a, 616.1, 603.10a; the Dauthi Voidwalker / Rest in Peace rulings): the foreign replacement effects of the objects that leave in ONE event (`leaving`),
   * taken just before the first of them moves: a replacement effect of a permanent that leaves at the same time as the cards it would replace still applies to them
   * (effects/replacements.ts#foreignCandidates). Set by core/zones.ts#leavingTogether through the hook the pipeline installs. Transient like `leaving`.
   */
  leavingReplacements: readonly unknown[] | null = null;
  /**
   * Cloud C3 (batch 3), CR 603.10a: with `leaving`, the players who goad each of those objects through a static ability just before the first of them moves
   * (`LastKnown.goadedBy`): the Aura or the goading creature may leave in the same event. Set by core/zones.ts#leavingTogether only when the game has a static
   * goad (statics/rule-sources.ts#staticGoadPresent). Transient, never in the state.
   */
  leavingGoaded: Map<ObjectId, readonly PlayerId[]> | null = null;
  /**
   * edh-f-33 (CR 702.29a, 614.1a; Abandoned Sarcophagus): the card whose cycling ability's cost is being paid (actions/activate.ts): the discard of that card is the card being
   * cycled, which a replacement of "... and it wasn't cycled" does not apply to (effects/replacements.ts, `notCycled`). Transient, never in the state.
   */
  cyclingCost: ObjectId | null = null;
  /** r5-fxb (CR 603.10a): what was attached to each object of a simultaneous leave (`LastKnown.attached`), before any of them moved. Transient, never in the state. */
  leavingAttached: Map<ObjectId, { equipped: boolean; modified: boolean; ids?: ObjectId[] }> | null = null;
  /** edh-d-93 (CR 603.10a): the base power of each permanent leaving together, before the first of them moved (core/zones.ts#leavingTogether). */
  leavingBasePower: Map<ObjectId, number | null> | null = null;
  /** edh-f-8 (CR 506.5, 603.10a): how many attacking and blocking creatures the combat had just before the first object of a simultaneous leave moved (`LastKnown.combat.alone`). Transient, never in the state. */
  leavingCombat: { attackers: number; blockers: number } | null = null;
  /** std-combat-3 (CR 603.10a): the battlefield just before the first object of a simultaneous leave moved (`LastKnown.board`). Transient, never in the state. */
  leavingBoard: readonly ObjectId[] | null = null;
  /**
   * trek-8 review (CR 508.4): how the effect that is putting permanents onto the battlefield says they attack ("tapped and attacking target player", ninjutsu's
   * "attacking the creature that was returned"), while its proposals are worked out: a replacement effect that makes a permanent enter tapped and attacking
   * (Kira Nerys) joins the combat the way the putting effect says, not by a choice of its own. Set by effects/handlers/zones-util.ts#enteringAttacking. Transient,
   * never in the state.
   */
  /**
   * trek-8 re-review (CR 608.2f, 702.12b): who was indestructible when a batch of destructions was proposed. Permanents destroyed at the same time are
   * indestructible or not as they were when the event happened, whatever order they are performed in (a creature that gives the others indestructible
   * destroyed first). Set by effects/funnels.ts#proposeSimultaneous; read by rules/destroy.ts#isIndestructible. Transient, never in the state.
   */
  indestructibleAtProposal: ReadonlyMap<ObjectId, boolean> | null = null;
  /** edh-next-49 (CR 510.2, 120.3b; Phyrexian Unlife ruling 2011-06-01): the players whose damage is dealt as though its source had infect, settled for the whole batch before the first part is dealt. */
  infectAtProposal: ReadonlyMap<PlayerId, boolean> | null = null;
  /**
   * edh-d-86 (CR 510.2, 120.3a, 614.1a; Enduring Angel): while the damage of one simultaneous batch is dealt and a "your life total would be reduced to N or less" replacement exists, the
   * life each player would lose from it, summed: the batch's loss is proposed once per player at its end (effects/funnels.ts#simultaneousFunnel), so the replacement sees the whole loss. Transient.
   */
  lossBatch: Map<PlayerId, { amount: number; cause: string }[]> | null = null;
  /** edh-players-22 (CR 109.5, 701.8a): while a spell or ability's instruction destroys a permanent (rules/destroy.ts#destroy), the controller of that spell or ability; the `zoneChanged` event of the destruction carries it. */
  destroyedBy: PlayerId | null = null;
  /** While state-based actions move permanents: the full reason of each death by object id ("lethal damage from Lightning Bolt"), read by the commander question. */
  sbaDeathWhy: ReadonlyMap<ObjectId, string> | null = null;
  /** edh-h-97 (CR 608.2, 109.5; Sacred Ground): the controller of the spell or ability being resolved (core/resolve.ts#resolveTopOfStack); null outside a resolution (a cost, a state-based action, the turn's own steps). The `zoneChanged` events it makes name it (`causedBy`). */
  causingController: PlayerId | null = null;
  /**
   * Forgets the names the log gave the targets of the spell or ability that just resolved (rules/whose.ts#noteWhoseBefore), once the state-based actions that
   * follow it are done: a creature it dealt lethal damage dies under the name it was targeted by. Set by core/resolve.ts, called by core/turn.ts.
   */
  forgetResolvedWhose: (() => void) | null = null;
  enterAttackingBy: ((ids: readonly ObjectId[]) => ObjectId[]) | null = null;
  /** edh-next-137 (CR 728; Karn Liberated): a restart the resolving ability asked for, carried out once it has left the stack (core/turn.ts#allPassed, core/restart.ts). Transient. */
  restartRequest: { controller: PlayerId; keep: ObjectId[]; toBattlefield: boolean } | null = null;
  /** Listeners invoked synchronously for every emitted event (trigger detection hooks in here). */
  private readonly listeners: ((g: Game, e: GameEvent) => void)[] = [];

  /** True once `s.defs` is this run's own copy (see addDef). */
  private defsOwned = false;

  /**
   * H1: library cards that became new objects during this run (old id -> new id): a shuffle or a reorder renews every card it touches so that no player
   * can follow one by its id (core/zones.ts#renewLibraryCard, CR 400.2, 401.2). Kept out of the state on purpose: nothing a player is sent may link the two
   * ids, and the state does not grow with every shuffle. Engine code of this run that still holds an old id follows it with `renewedId`; a decision re-runs
   * the action from its base state, which rebuilds the map (the decision model). Not followed from one action to the next.
   */
  readonly renewed = new Map<ObjectId, ObjectId>();

  /**
   * Shortcuts (CR 733.2, core/apply.ts#runLenient): a recorded `order` answer names the items of an earlier pass, whose ids were handed out anew in this
   * one (`t<n>`); it is read as the same order of the items offered now, matched by the order the items were made in (`sameOrderNow`).
   */
  orderByPosition = false;

  /**
   * Shortcuts (CR 733.2, core/apply.ts#runLenient): for each card a recorded answer names that was in a library as the step began (`TurnActionRec.libraryAt`,
   * by the ids the answers were rebound to), the card at the same place of that library as the step begins now. A recorded choice among the cards looked at
   * on top of a library (`chooseTopCards`: scry, surveil, fateseal) is a choice of places: it is read with those cards (`samePlacesNow`). Null: answers are
   * read as given.
   */
  libraryPlaces: ReadonlyMap<ObjectId, ObjectId> | null = null;
  /** Set by `chooseTopCards` for the decision it asks. */
  private topCards = false;

  /** `choose` for a choice among the cards looked at on top of a library, in order (scry, CR 701.22a; surveil, 701.25a; fateseal, 701.29a). */
  chooseTopCards<D extends DecisionInput>(input: D): AnswerFor<D['kind']> {
    this.topCards = true;
    try {
      return this.choose(input);
    } finally {
      this.topCards = false;
    }
  }

  /**
   * core/apply.ts#concedeIn: called at the top of each round of `advance`'s loop (a settled point between two steps of the game), when a concession looks
   * for the last such point the run passed before it stopped for its decision. Null in every other run.
   */
  checkpoint: (() => void) | null = null;

  /**
   * core/apply.ts#concedeInPlace: called with each decision before it is asked, so that the concessions made while that decision was pending are applied
   * at that point of the run; it may return the decision as it reads after them (the choices that left the game taken out). Null in every other run.
   */
  beforeChoose: ((input: DecisionInput) => DecisionInput | undefined) | null = null;

  /**
   * core/resume.ts: true when this run may keep a resume point (a run of `core/apply.ts#run` of an action that ends with `advance`); the resume point taken
   * just before the triggered ability being put on the stack now, or null; and how many abilities to let go by before the next one, which doubles each time
   * a resume point is not used.
   */
  resumable = false;
  resumePoint: unknown = null;
  resumeGap = 1;
  resumeWait = 0;
  resumePlaced = 0;
  /**
   * core/resume.ts: the resume point taken at the top of `advance`'s loop once this run has used every answer it was given, or null; whether an object
   * resolved or a step ended since then (`loopArmed`); and the loop count from which the next one is taken (each later one twice as far away).
   */
  loopPoint: unknown = null;
  loopArmed = false;
  loopNext = 0;
  loopGap = 16;

  /** core/resume.ts: a copy of the working state, the number of events so far and the number of answers used. */
  snapshot(): RunSnapshot {
    const own = this as unknown as Record<string, unknown>;
    const fields: [string, unknown][] = [];
    for (const k of Object.keys(own)) if (!RUN_FIELDS.has(k)) fields.push([k, own[k]]);
    return {
      state: cloneStateForResume(this.s), events: this.events.length, cursor: this.cursor,
      book: saveRunBook(this), fields, renewed: [...this.renewed], listeners: this.listeners.length,
    };
  }

  /** core/resume.ts: a copy of a snapshot, to go back to it once more after it was used (its state becomes the working state when it is used). */
  static copySnapshot(snap: RunSnapshot): RunSnapshot {
    return { ...snap, state: cloneStateForResume(snap.state), ...(snap.book !== undefined ? { book: copyRunBook(snap.book) } : {}) };
  }

  /**
   * core/resume.ts: go back to a snapshot of this run, with these answers (the ones used up to it, then new ones). The copy of the state becomes the
   * working state; its definitions map is shared with the state returned when the run stopped, so it is copied again before a definition is added.
   */
  restore(snap: RunSnapshot, answers: readonly DecisionAnswer[], answeredBy?: readonly (PlayerId | undefined)[]): void {
    this.s = snap.state;
    (this as { events: GameEvent[] }).events = this.events.slice(0, snap.events);
    this.cursor = snap.cursor;
    this.answers = answers;
    this.answeredBy = answeredBy;
    this.defsOwned = false;
    this.resumePoint = null;
    this.loopPoint = null;
    this.loopArmed = false;
    this.loopNext = 0;
    this.loopGap = 16;
    // the run's own bookkeeping, as it was at the snapshot: what the run did after it is done again by the resumed run
    if (snap.book === undefined) return;
    loadRunBook(this, snap.book);
    const own = this as unknown as Record<string, unknown>;
    for (const [k, v] of snap.fields ?? []) own[k] = v;
    this.renewed.clear();
    for (const [k, v] of snap.renewed ?? []) this.renewed.set(k, v);
    if (snap.listeners !== undefined) this.listeners.length = snap.listeners;
  }

  /**
   * @param answeredBy M12-2 (multiplayer only, `Suspension.answeredBy`): who gave each answer; a replayed answer must answer a decision of that player.
   */
  constructor(public s: GameState, private answers: readonly DecisionAnswer[] = [], private answeredBy?: readonly (PlayerId | undefined)[]) {}

  /**
   * Answers given earlier, put before the answers not used yet, with who gave each: a concession's run that goes on with a resolution a pass of the player
   * who left had started uses the answers the other players gave in it (core/apply.ts#concedeIn).
   */
  insertAnswers(answers: readonly DecisionAnswer[], by: readonly PlayerId[]): void {
    const at = this.cursor;
    const own = Array.from({ length: this.answers.length }, (_, i) => this.answeredBy?.[i]);
    this.answers = [...this.answers.slice(0, at), ...answers, ...this.answers.slice(at)];
    this.answeredBy = [...own.slice(0, at), ...by, ...own.slice(at)];
  }

  /** The answers this run was given and who gave each (core/apply.ts#concedeAtCheckpoint). */
  recordedAnswers(): { answers: readonly DecisionAnswer[]; answeredBy: readonly (PlayerId | undefined)[] | undefined } {
    return { answers: this.answers, answeredBy: this.answeredBy };
  }

  /** How many of the supplied answers have been used so far (M12-2: the point a concession during the start of the game is applied at, core/start.ts). */
  get answersUsed(): number {
    return this.cursor;
  }

  /**
   * Add a card definition (a token's, CR 111.4) to the game. `state.defs` is shared between a state and the states derived
   * from it (util/clone.ts#cloneState), so it is copy-on-write: the map is shallow-copied the first time a run adds to it,
   * and a CardDef is frozen and never mutated in place. An existing definition with that id is kept.
   */
  addDef(def: CardDef): void {
    if (this.s.defs[def.id]) return;
    if (!this.defsOwned) {
      this.s.defs = { ...this.s.defs };
      this.defsOwned = true;
    }
    this.s.defs[def.id] = deepFreeze(def);
  }

  /**
   * M12-2 (m12 design 4.5): the controller of the spell or ability whose effect is being carried out right now (set by effects/run.ts while a stack object
   * resolves), so that a decision asked during the resolution knows who asks it (`DecisionBase.asker`, CR 800.4f-h). Transient like `events`; null outside
   * a resolution. Read only in a multiplayer game.
   */
  effectController: PlayerId | null = null;

  /** Ask a player to decide something. See the file comment for the re-execution model. */
  choose<D extends DecisionInput>(input: D): AnswerFor<D['kind']> {
    const topCards = this.topCards;
    this.topCards = false;
    if (this.beforeChoose !== null) input = (this.beforeChoose(input) as D | undefined) ?? input;
    let ask: DecisionInput = input;
    if (this.s.options.multiplayer !== undefined) {
      // M12-2 (m12 design 4.5): a decision asked while a spell or ability resolves names who asks it; only in a multiplayer game (D16: a two-player
      // decision never carries the field)
      if (ask.asker === undefined && this.effectController !== null) {
        ask = { ...ask, asker: { kind: ask.player === this.effectController ? 'choice' : 'opponentChoice', controller: this.effectController } } as DecisionInput;
      }
      // CR 800.4f-h: the player asked has left the game
      if (!this.s.result && this.s.players.find((p) => p.id === ask.player)?.hasLost === true) {
        const redirected = this.redirectFromLeaver(ask);
        if ('answer' in redirected) return redirected.answer as AnswerFor<D['kind']>;
        ask = redirected.decision;
      }
    }
    if (this.stopsChanged !== undefined) this.applyStopsChanged();
    const id = `d${this.s.counters.decision++}`;
    const decision = withDecider(this.s, { ...ask, id } as Decision); // std-control-3 (CR 724.5): a controlled player's decision names who answers it
    if (this.cursor < this.answers.length) {
      const by = this.answeredBy?.[this.cursor];
      let answer = this.answers[this.cursor++]!;
      // M12-2 (m12 design D11): an answer given by one player never answers another player's decision (a re-run after a concession asks in another order)
      if (by !== undefined && by !== decision.player) {
        throw new IllegalAnswer(`That answer was ${this.player(by).name}'s, but this decision is ${this.player(decision.player).name}'s.`);
      }
      if (answer.kind !== decision.kind) {
        throw new IllegalAnswer(`Expected an answer of kind "${decision.kind}" but got "${answer.kind}".`);
      }
      if (this.orderByPosition && decision.kind === 'order' && answer.kind === 'order') answer = sameOrderNow(this.s, decision.items, answer);
      if (this.libraryPlaces !== null && topCards && decision.kind === 'chooseObjects' && answer.kind === 'chooseObjects') {
        const now = samePlacesNow(decision.options, answer, this.libraryPlaces);
        if (now !== answer) {
          // the answer as it reads now, so a re-run of this action from its base state (a question left pending, core/apply.ts) is given the same choice
          const at = this.cursor - 1;
          this.answers = this.answers.map((a, i) => (i === at ? now : a));
          answer = now;
        }
      }
      // Earlier answers were validated when given; validating again is cheap and catches engine nondeterminism.
      validateAnswer(this.s, decision, answer);
      return answer as AnswerFor<D['kind']>;
    }
    throw new NeedDecision(decision);
  }

  /**
   * M12-2 (m12 design 4.5, D13): a decision for a player who has left the game (CR 800.4f-h). The callers skip a leaver wherever the rules say nothing is
   * asked (their blocks, their cleanup discard, their payment of "unless" costs, effects/handlers/pay.ts); this is what is left:
   *  - `asker.kind` 'cost' (CR 800.4f): the cost is not paid: a yes / no question is answered no. Any other kind of payment decision is an engine bug.
   *  - 'opponentChoice' (CR 800.4g): the controller of the object chooses another opponent to make the choice (asked only when there are two or more, D13).
   *  - 'choice' (CR 800.4g: the object's controller left too, so no controller can choose) and no `asker` (a rule's choice, CR 800.4h): the next player in
   *    turn order makes it.
   * The redirected decision names its new player and says why in its prompt and in the log.
   */
  private redirectFromLeaver(d: DecisionInput): { answer: DecisionAnswer } | { decision: DecisionInput } {
    const left = this.player(d.player);
    const asker = d.asker;
    if (asker?.kind === 'cost') {
      if (d.kind === 'yesNo') {
        this.log(`${left.name} has left the game: the cost is not paid.`, { rules: ['CR 800.4f'], level: 'info' });
        return { answer: { kind: 'yesNo', yes: false } };
      }
      throw new EngineBug(`A ${d.kind} payment decision was asked of ${left.name}, who has left the game (CR 800.4f: the cost is not paid)`);
    }
    let to: PlayerId;
    let rule: string;
    const askerIn = asker !== undefined && !this.player(asker.controller).hasLost;
    if (asker?.kind === 'opponentChoice' && askerIn) {
      // CR 800.4g: "that player chooses another opponent if possible"
      const others = this.opponents(asker.controller).map((p) => p.id);
      rule = 'CR 800.4g';
      if (others.length === 0) to = asker.controller;
      else if (others.length === 1) to = others[0]!;
      else {
        const pick = this.choose({
          kind: 'chooseOption', player: asker.controller, min: 1, max: 1, rules: ['CR 800.4g'],
          prompt: `${left.name} has left the game: choose another opponent to make their choice (${d.prompt})`,
          options: others.map((id) => ({ id, label: this.player(id).name })),
        });
        to = others.find((p) => p === pick.ids[0]) ?? others[0]!;
      }
    } else {
      to = this.nextPlayer(d.player); // CR 800.4h: the next player in turn order (a leaver is skipped)
      rule = 'CR 800.4h';
    }
    this.log(`${left.name} has left the game: ${this.player(to).name} makes their choice instead.`, { rules: [rule], level: 'info' });
    return {
      // never cancellable by the player who makes the choice for the leaver: it would take back another player's action (CR 734.1)
      decision: { ...d, player: to, cancellable: false, prompt: `${left.name} left the game; you choose for them (${rule}). ${d.prompt}`, rules: [...(d.rules ?? []), rule] } as DecisionInput,
    };
  }

  /**
   * Stops changed while the action this run re-runs was suspended (`Suspension.stopsChanged`): each is set on the working state when the run reaches the
   * decision it was made before, so the run goes the way it went when the earlier answers were given and the new stops hold from there on.
   */
  stopsChanged: readonly StopsChange[] | undefined = undefined;

  private applyStopsChanged(): void {
    for (const c of this.stopsChanged!) {
      if (c.at !== this.cursor) continue;
      const p = this.s.players.find((x) => x.id === c.player);
      if (p !== undefined) p.stops = clone(c.stops);
    }
  }

  /** True when every supplied answer has been consumed (used to detect stale answers). */
  get answersConsumed(): boolean {
    return this.cursor >= this.answers.length;
  }

  onEvent(fn: (g: Game, e: GameEvent) => void): void {
    this.listeners.push(fn);
  }

  emit(e: GameEvent): void {
    this.events.push(e);
    for (const fn of this.listeners) fn(this, e);
  }

  log(text: string, opts: Omit<LogEntry, 'seq' | 'turn' | 'text'> = {}): void {
    this.s.log.push({ seq: this.s.counters.log++, turn: this.s.turn.number, text: sentenceCase(text), ...opts, ...(opts.privateText ? { privateText: { ...opts.privateText, text: sentenceCase(opts.privateText.text) } } : {}) });
  }

  /** Replaces the log entry at `index` (entries are shared between copies of a state, so the slot gets a new object). */
  setLogEntry(index: number, entry: LogEntry): void {
    this.s.log[index] = entry;
  }

  /** Replaces the log entries from `from` on with `entries`, numbered on from the number of the first one replaced. */
  replaceLogFrom(from: number, entries: readonly LogEntry[]): void {
    const seq0 = this.s.log[from]!.seq;
    this.s.log.splice(from, this.s.log.length - from, ...entries.map((e, n) => ({ ...e, seq: seq0 + n })));
    this.s.counters.log = seq0 + entries.length;
  }

  // ---- lookups -------------------------------------------------------------

  obj(id: ObjectId): GameObject {
    const o = this.s.objects[id];
    if (!o) throw new EngineBug(`No object ${id}`);
    return o;
  }

  maybeObj(id: ObjectId | undefined | null): GameObject | undefined {
    return id ? this.s.objects[id] : undefined;
  }

  /** The id a library card renewed during this run has now (through every renewal, see `renewed`); `id` itself when it still exists or was not renewed. */
  renewedId(id: ObjectId): ObjectId {
    let cur = id;
    for (let next = this.renewed.get(cur); next !== undefined && !this.s.objects[cur]; next = this.renewed.get(cur)) cur = next;
    return cur;
  }

  player(id: PlayerId): PlayerState {
    const p = this.s.players.find((x) => x.id === id);
    if (!p) throw new EngineBug(`No player ${id}`);
    return p;
  }

  opponents(id: PlayerId): PlayerState[] {
    return this.s.players.filter((p) => p.id !== id && !p.hasLost);
  }

  /**
   * The players still in the game in turn order starting with `first` (CR 101.4). The turn order is the seating order, clockwise (CR 103.1), or the reverse
   * of it while `turn.reversed` is set ("Reverse the game's turn order", Aeon Engine). A `first` that is not in the game (it left) starts from its seat.
   */
  turnOrderFrom(first: PlayerId): PlayerId[] {
    const all = this.s.players.map((p) => p.id);
    const seats = this.s.turn.reversed === true ? [...all].reverse() : all;
    const i = Math.max(0, seats.indexOf(first));
    return [...seats.slice(i), ...seats.slice(0, i)].filter((id) => !this.player(id).hasLost);
  }

  /** Players in turn order starting with the active player (APNAP order, CR 101.4). */
  apnap(): PlayerId[] {
    return this.turnOrderFrom(this.s.turn.activePlayer);
  }

  nextPlayer(id: PlayerId): PlayerId {
    const all = this.s.players.filter((p) => !p.hasLost || p.id === id).map((p) => p.id);
    const live = this.s.turn.reversed === true ? all.reverse() : all;
    const i = live.indexOf(id);
    return live[(i + 1) % live.length]!;
  }

  newObjectId(): ObjectId {
    return `o${this.s.counters.object++}`;
  }

  newTimestamp(): number {
    return this.s.counters.timestamp++;
  }

  newEffectId(): string {
    return `e${this.s.counters.effect++}`;
  }

  /**
   * Display name of an object for the log (face-down objects stay anonymous to opponents). An object with no name (a token copy of a face-down permanent, a
   * nameless 2/2, CR 707.2, 708.2a) is named by what it is, never by an empty string.
   */
  nameOf(id: ObjectId): string {
    const n = this.rawNameOf(id);
    if (n !== '') return n;
    const o = this.s.objects[id] ?? this.s.lki[id]?.object ?? Object.values(this.s.lki).find((l) => l.newId === id)?.object;
    return o?.kind === 'token' ? 'a nameless token' : 'a nameless object';
  }

  private rawNameOf(id: ObjectId): string {
    const o = this.s.objects[id] ?? this.s.lki[id]?.object ?? this.s.objects[this.renewedId(id)];
    if (!o) {
      // an object that went on to a zone it then ceased to exist in (a token that died, CR 111.7, 704.5d): named as it last existed before that move (CR 608.2h)
      const before = Object.values(this.s.lki).find((l) => l.newId === id);
      if (!before || before.object.faceDown) return before ? 'a face-down card' : id;
      return before.chars?.name || (this.s.defs[before.object.defId]?.name ?? id);
    }
    if (o.faceDown) return 'a face-down card';
    const def = this.s.defs[o.defId];
    if (!def) return id;
    // a split card outside the stack and the battlefield has both names (CR 709.4, 201.3): "Fire // Ice" is drawn and revealed, not "Fire"
    if ((def.layout === 'split' || def.layout === 'aftermath') && o.zone !== 'stack' && o.zone !== 'battlefield' && o.kind === 'card') return def.name;
    if (o.kind === 'ability') return o.stack?.sourceName ? `ability of ${o.stack.sourceName}` : 'an ability';
    // a fused split spell has both halves' names (CR 702.102c, 709.4)
    // CR 709.4: in a hand, library, graveyard or exile a split card has both names ("Fire // Ice"); on the stack and the battlefield the characteristics name it
    const printed = def.layout === 'split' && def.faces.length > 1 && o.zone !== 'stack' && o.zone !== 'battlefield' ? def.name : o.zone === 'stack' && o.stack?.fused === true ? def.name : (def.faces[o.face]?.name ?? def.name);
    // a fused split spell on the stack has the characteristics of both halves combined, its name included (CR 709.4d, 702.102b)
    if (o.zone === 'stack' && o.stack?.fused === true && (def.layout === 'split' || def.layout === 'aftermath')) return def.name;
    // A permanent or a spell is named by its characteristics after the layers (a copy has the name of what it copies, CR 707.2, 201.2); an object that
    // left by its last known information (CR 608.2h). `||`: a name after the layers can be '' (CR 708.2a), which is no name for a log line.
    if (this.s.objects[o.id] !== o) return this.s.lki[id]?.object === o ? this.s.lki[id]?.chars?.name || printed : printed;
    if (o.zone === 'battlefield' || o.zone === 'stack') return charsNameOf(this.s, o.id) || printed;
    return printed;
  }
}

/** An id handed out from a counter (`t17`): its prefix and number. */
const COUNTED_ID = /^([a-z]+)(\d+)$/;

/**
 * Shortcuts (`Game.libraryPlaces`): a recorded choice among the cards looked at on top of a library (`chooseTopCards`), read with the cards at the same places
 * now: each recorded card not among the options stands for the card now at its place (as the step began), which must be among them. Otherwise the answer is
 * returned as it was (the engine then refuses it, which stops the shortcut, CR 733.2c).
 */
function samePlacesNow(options: readonly ObjectId[], answer: { kind: 'chooseObjects'; ids: ObjectId[] }, places: ReadonlyMap<ObjectId, ObjectId>): { kind: 'chooseObjects'; ids: ObjectId[] } {
  if (answer.ids.every((id) => options.includes(id))) return answer;
  const ids: ObjectId[] = [];
  for (const id of answer.ids) {
    const now = options.includes(id) ? id : places.get(id);
    if (now === undefined || !options.includes(now) || ids.includes(now)) return answer;
    ids.push(now);
  }
  return { kind: 'chooseObjects', ids };
}

/**
 * `answer` (an order of items made earlier) as the same order of `items`: when its ids are not the offered ones but as many, none an object, all handed out from one counter,
 * the n-th made of the recorded items stands for the n-th made of the offered ones. Otherwise the answer as it is (the validation then judges it).
 */
function sameOrderNow(s: GameState, items: readonly { id: string }[], answer: { kind: 'order'; ids: string[] }): { kind: 'order'; ids: string[] } {
  const offered = items.map((x) => x.id);
  if (answer.ids.length !== offered.length || answer.ids.every((id) => offered.includes(id))) return answer;
  // only items that are not objects (pending triggers): an order of cards is a choice about those cards, and other cards are not "the same" (CR 728.2)
  const isObject = (id: string): boolean => Object.hasOwn(s.objects, id) || Object.hasOwn(s.lki, id);
  if ([...answer.ids, ...offered].some((id) => isObject(id) || !id.startsWith('t'))) return answer; // trigger ids are `t<n>` (triggers/collect.ts)
  const parse = (id: string): [string, number] | null => { const m = COUNTED_ID.exec(id); return m ? [m[1]!, Number(m[2])] : null; };
  const all = [...answer.ids, ...offered].map(parse);
  if (all.some((x) => x === null) || new Set(all.map((x) => x![0])).size !== 1) return answer;
  const byMade = (ids: readonly string[]): string[] => [...ids].sort((a, b) => parse(a)![1] - parse(b)![1]);
  const was = byMade(answer.ids);
  const now = byMade(offered);
  if (new Set(was).size !== was.length) return answer;
  return { kind: 'order', ids: answer.ids.map((id) => now[was.indexOf(id)]!) };
}
