/**
 * Delayed (CR 603.7) and reflexive (CR 603.12) triggered abilities: the `DelayedTriggerRec` records and their firing (design 8.4). Owner: WP8.
 *
 * The `delay` step (WP15) calls `createDelayedTrigger`; every batch is checked against the records by `collectDelayed` (called from collect.ts). The `reflexive`
 * step calls `reflexiveAbility` and puts the result on the stack with `putReflexiveTrigger` (stack.ts).
 *
 * What a record remembers (CR 603.7c): the names it captured, each with the zone the object was expected in, and the values fixed at creation (CR 608.2h). When it
 * fires, the ability that goes on the stack is the record's steps with those names replaced by what they stood for (`bakeSteps`): an object becomes
 * `{ref:'fixed', objects:[{id, zone}]}`, which the interpreter skips when the object is no longer in that zone (it is a new object, CR 400.7); a variable
 * becomes its number. The ability then needs nothing but itself, as CR 113.7a says (it exists independently of its source).
 *
 * Reserved keys of `DelayedTriggerRec.vars` (they cannot collide with a `let` name): `$step`, the index in STEP_ORDER of the step that was current at creation,
 * which decides what "the next end step" means (CR 603.7: created during the end step, the next one is next turn's); `$stepNo`, the number of that step among
 * the steps begun in its turn (`GameState.turn.stepsBegun`), so a later step of the same name in the same turn (an additional upkeep, an additional combat or
 * main phase) is "the next" one (CR 500.8, 500.9, 603.7a); `$extraTurn`, for "that turn's" step (`turn: 'next'`), the id of the extra turn the same resolution
 * added (`GameState.turn.extraTurnIds`), so it fires in that turn only, whichever turn comes first, and is gone when that turn is skipped (CR 500.7, 614.10).
 */
import { runMap } from '../core/run-bookkeeping';
import { instructionStarts } from './instructions';
import type { Game } from '../core/game';
import type { CostDef, Duration, EffectStep, ModeSpec, Name, PlayerPred, TargetSpec, TriggeredAbilityDef } from '../types/ability';
import type { PlayerId } from '../types/ids';
import { STEP_ORDER, type DelayedTriggerRec, type ObjHandle, type PendingTrigger, type SemEvent } from '../types/state';
import { stepsReading } from '../core/view-chars';
import { contextOf } from './context';
import { playerMatches } from './filters';
import { lookupObject } from './filters';
import { isDelayedManaAbility } from './forms';
import { lookBackApplies } from './lookback';
import { matchEvent } from './match';
import { batchOccurrences, occurrences } from './occurrences';
import { holds } from './cond';
import { apartName } from '../core/apart-name';

export const OWNER = 'WP8' as const;

/** First engine-event index that may fire a record, per game run: events before the record existed cannot trigger it (CR 603.7a). */
const armedAt = runMap<Map<string, number>>();

export interface DelayedArgs {
  /** CR 603.7d-g: the object that created it (the spell, the ability's source, the static ability's permanent). */
  source: ObjHandle;
  /** CR 603.7d-g: who controlled the spell or ability as it resolved. */
  controller: PlayerId;
  when: DelayedTriggerRec['when'];
  do: EffectStep[];
  captured?: Record<Name, ObjHandle[]>;
  vars?: Record<string, number>;
  /** A stated duration ("this turn") lets it trigger every time; without one it triggers once (CR 603.7b). */
  duration?: Duration;
  /** FAST5 T45: with a duration, triggers once only ("When you next cast ... this turn"). */
  once?: boolean;
  /** FAST5 T50 (CR 603.2c): "one or more ..." / "whenever you attack": all the events of a batch that fit are one occurrence. */
  batch?: boolean;
  /** edh-players-13 (CR 603.2c): with `batch`, the whole batch is one occurrence, whoever it was dealt to (`delay.wholeBatch`). */
  wholeBatch?: true;
  /** std-tdm (CR 603.7, 603.3d): its own targets, chosen when it is put on the stack after it triggers (`delay.targets`). */
  targets?: TargetSpec[];
  /** edh-j-101 (CR 116.2): the player who may pay to stop it before it triggers (`delay.payOff`). */
  payOff?: { player: PlayerId; cost: CostDef };
  /** edh-j-4 (CR 103.6b): only an event of this player fires it (a pregame reveal made for each opponent). */
  onlyActor?: PlayerId;
  /** edh-j-323 (CR 603.7; Explosion of Riches): see `DelayedTriggerRec.thisResolution`; `armFrom` is the event count when the resolution began. */
  thisResolution?: true;
  armFrom?: number;
}

/** CR 603.7a: a delayed triggered ability is created while a spell or ability resolves; it cannot trigger before that. */
export function createDelayedTrigger(g: Game, a: DelayedArgs): DelayedTriggerRec {
  const rec: DelayedTriggerRec = {
    id: `d${g.s.counters.effect++}`,
    source: a.source,
    controller: a.controller,
    when: a.when,
    do: a.do,
    captured: a.captured ?? {},
    vars: { ...(a.vars ?? {}), $step: STEP_ORDER.indexOf(g.s.turn.step), ...(g.s.turn.stepsBegun !== undefined ? { $stepNo: g.s.turn.stepsBegun } : {}) },
    createdTurn: g.s.turn.number,
    ...(a.duration ? { duration: a.duration } : {}),
    ...(a.once === true ? { once: true } : {}),
    ...(a.batch === true ? { batch: true } : {}),
    ...(a.wholeBatch === true && a.batch === true ? { wholeBatch: true as const } : {}),
    ...(a.targets !== undefined && a.targets.length > 0 ? { targets: a.targets } : {}),
    ...(a.payOff !== undefined ? { payOff: a.payOff } : {}),
    ...(a.onlyActor !== undefined ? { onlyActor: a.onlyActor } : {}),
    ...(a.thisResolution === true ? { thisResolution: true as const } : {}),
    firedCount: 0,
    createdAt: g.s.counters.timestamp, // M6-4, CR 701.27f: the next timestamp; a permanent that transforms later gets one at least this large
  };
  g.s.delayedTriggers.push(rec);
  let m = armedAt.get(g);
  if (!m) armedAt.set(g, (m = new Map()));
  m.set(rec.id, a.thisResolution === true && a.armFrom !== undefined ? a.armFrom : g.events.length);
  return rec;
}

/** Replace the names a delayed or reflexive ability captured by what they stood for (see the file comment). Pure. */
export function bakeSteps<T>(node: T, captured: Record<Name, ObjHandle[]>, vars: Record<string, number>): T {
  if (Array.isArray(node)) return node.map((x) => bakeSteps(x, captured, vars)) as T;
  if (node === null || typeof node !== 'object') return node;
  const o = node as Record<string, unknown>;
  if (o['ref'] === 'bound' && typeof o['name'] === 'string' && Object.hasOwn(captured, o['name'])) {
    return { ref: 'fixed', objects: captured[o['name']]!.map((h) => ({ id: h.id, zone: h.zone })) } as T;
  }
  if (o['q'] === 'var' && typeof o['name'] === 'string' && !o['name'].startsWith('$') && Object.hasOwn(vars, o['name'])) return vars[o['name']] as T;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) out[k] = bakeSteps(v, captured, vars);
  return out as T;
}

/** The text of a delayed ability: its source and the renderer's reading of its instructions, or the source alone when they have no reading. */
function delayedText(rec: DelayedTriggerRec, name: string, about: readonly string[]): string {
  const head = about.length > 0 ? `Delayed triggered ability of ${name} (for ${about.join(' and ')})` : `Delayed triggered ability of ${name}`;
  const reading = stepsReading(rec.do, rec.targets ?? [], [name]);
  return reading === undefined ? `${head}.` : `${head}: ${reading}`;
}

/**
 * CR 603.3b, 508.1b: a captured object's name (a copy or token copy saying what it is, core/apart-name.ts), and while it is attacking, what it attacks ("Grizzly Bears attacking Carol"), so the delayed abilities of tokens
 * with the same name (myriad's "exile the tokens at end of combat", CR 702.116a) can be told apart.
 */
function withAttacked(g: Game, id: string, controller?: PlayerId): string {
  const a = g.s.combat?.attackers.find((x) => x.id === id);
  if (a === undefined || a.defender === null) return numberedPermanent(g, id, controller);
  const defender = g.s.players.find((p) => p.id === a.defender);
  return `${apartName(g, id)} attacking ${defender ? defender.name : g.nameOf(a.defender)}`;
}

/**
 * CR 603.3b: a permanent named apart from the other permanents of its name (encore's token copies, each with its own "sacrifice it" ability): "#n" in battlefield
 * order, and whose it is when another player than the ability's controller controls it. Any other object: its apart name (core/apart-name.ts).
 */
function numberedPermanent(g: Game, id: string, controller?: PlayerId): string {
  const o = g.s.objects[id];
  const name = g.nameOf(id);
  const apart = apartName(g, id);
  if (o === undefined || o.zone !== 'battlefield') return apart;
  const same = g.s.zones.battlefield.filter((x) => { const p = g.s.objects[x]; return p !== undefined && !p.faceDown && apartName(g, x) === apart; });
  const n = same.length > 1 ? ` #${same.indexOf(id) + 1}` : '';
  const whose = controller !== undefined && o.controller !== controller ? ` (${g.player(o.controller).name}'s)` : '';
  return `${name}${n}${apart.startsWith(name) ? apart.slice(name.length) : ''}${whose}`;
}

/** The triggered ability a delayed record becomes when it fires (CR 603.7). */
export function delayedAbility(rec: DelayedTriggerRec, name: string, about: readonly string[] = []): TriggeredAbilityDef {
  return {
    kind: 'triggered',
    // CR 603.7: what the delayed ability does, read from its instructions, so a player can tell it apart before responding to it
    text: delayedText(rec, name, about),
    trigger: { on: [] },
    // std-tdm (CR 603.7, 603.3d): a delayed trigger's own targets are announced as it is put on the stack, like any triggered ability's
    effect: { targets: bakeSteps(rec.targets ?? [], rec.captured, rec.vars), steps: bakeSteps(rec.do, rec.captured, rec.vars) },
  };
}

/**
 * CR 603.12: the triggered ability a resolving spell or ability creates for "when you do" / "when that happens this way". `bound` and `vars` are what the
 * parent resolution has bound so far; they are baked in like a delayed ability's captures.
 */
export function reflexiveAbility(text: string, targets: TargetSpec[], steps: EffectStep[], bound: Record<Name, ObjHandle[]> = {}, vars: Record<string, number> = {}, modes?: ModeSpec): TriggeredAbilityDef {
  // r5-cost (CR 603.12, 603.3c, 700.2): a reflexive trigger with modes chooses them as it is put on the stack; each mode's instructions read what the parent bound
  const baked = modes !== undefined ? { modes: { ...modes, options: modes.options.map((o) => ({ ...o, program: { ...o.program, steps: bakeSteps(o.program.steps, bound, vars) } })) } } : {};
  return { kind: 'triggered', text, trigger: { on: [] }, effect: { targets, ...baked, steps: bakeSteps(steps, bound, vars) } };
}

/** Durations the engine can end by itself here; every other duration is the business of the effect that created the record (WP15). */
function expired(g: Game, rec: DelayedTriggerRec): boolean {
  const t = g.s.turn;
  // CR 500.7, 614.10: "that turn's end step" waits for one extra turn; once that turn is neither the current one nor still to come (it was skipped, or its player left), it never comes
  const extra = rec.when.at === 'step' && rec.when.turn === 'next' ? rec.vars['$extraTurn'] : undefined;
  if (extra !== undefined && t.extraTurnId !== extra && !(t.extraTurnIds ?? []).includes(extra)) return true;
  switch (rec.duration?.d) {
    case 'endOfTurn': return t.number > rec.createdTurn;
    case 'endOfCombat': return t.number > rec.createdTurn || STEP_ORDER.indexOf(t.step) > STEP_ORDER.indexOf('endCombat');
    // edh-j-361 (CR 611.2b, 603.7; Giant Oyster: "for as long as this creature remains tapped, ... at the beginning of each of your draw steps, put a -1/-1 counter on that creature"): a
    // delayed trigger with a state duration is over once its source no longer is, or does, what the duration needs (core/durations.ts#sourceHolds, not imported: an import cycle); a new object is not the source (CR 400.7)
    case 'whileSource': {
      const o = g.s.objects[rec.source.id];
      const here = o !== undefined && o.zone === rec.source.zone && o.zone === 'battlefield' && !o.phasedOut;
      return rec.duration.as === 'tapped' ? !(here && o.tapped) : false; // only a tapped source is read here; any other state is left to the effect that made the record
    }
    // edh-j-611 (CR 611.2b, 603.7b; Dimensional Breach: "for as long as any of those cards remain exiled, at the beginning of each player's upkeep, ..."): over once none of the cards it captured is
    // still the same card in exile (a card that left exile is a new object, CR 400.7); only the form capability dur:asLongAs.anyExiled advertises (model/cap-walk.ts#isAnyCapturedExiled)
    case 'asLongAs': {
      const of = (rec.duration.cond as { of?: { filter?: { zone?: string; is?: { name?: string } } } }).of;
      const name = of?.filter?.is?.name;
      if (name === undefined || of?.filter?.zone !== 'exile' || rec.captured[name] === undefined) return false; // any other form is judged elsewhere
      return !(rec.captured[name] ?? []).some((h) => { const o = g.s.objects[h.id]; return o !== undefined && o.zone === 'exile' && h.zone === 'exile'; });
    }
    default: return false;
  }
}

/** Forget the records whose duration ended. */
export function expireDelayed(g: Game): void {
  if (g.s.delayedTriggers.some((r) => expired(g, r))) g.s.delayedTriggers = g.s.delayedTriggers.filter((r) => !expired(g, r));
}

const stepIndex = (e: SemEvent): number => STEP_ORDER.indexOf(e.data['step'] as (typeof STEP_ORDER)[number]);

/** Does this event fire the record? Step triggers fire at the first such step AFTER the record was created (CR 603.7a). */
function fires(g: Game, rec: DelayedTriggerRec, e: SemEvent): boolean {
  if (e.seq < (armedAt.get(g)?.get(rec.id) ?? 0)) return false; // happened before the record existed (CR 603.7a)
  const w = rec.when;
  if (w.at === 'event') {
    // edh-j-4 (CR 103.6b): a record made for one player fires for that player's events only
    if (rec.onlyActor !== undefined) {
      const who = e.roles.player && 'players' in e.roles.player ? e.roles.player.players[0] : undefined;
      if (who !== rec.onlyActor) return false;
    }
    const cx = { g, source: rec.source.id, controller: rec.controller, lookBack: false };
    return matchEvent(w.event, e, cx) || (w.or ?? []).some((p) => matchEvent(p, e, cx)); // edh-next-74: `or` (CR 603.7)
  }
  if (e.ev !== 'step') return false;
  const step = w.at === 'step' ? w.step : 'endCombat';
  // r5-fxb (CR 505.1, 603.7a): "your next main phase" is either main phase
  if (e.data['step'] !== step && !(w.at === 'step' && w.anyMain === true && (e.data['step'] === 'main1' || e.data['step'] === 'main2'))) return false;
  const whose: PlayerPred | undefined = w.at === 'step' ? w.whose : undefined;
  const who = e.roles.player && 'players' in e.roles.player ? e.roles.player.players[0] : undefined;
  if (!playerMatches(g.s, whose, who, { source: rec.source.id, controller: rec.controller })) return false;
  const turn = typeof e.data['turn'] === 'number' ? e.data['turn'] : g.s.turn.number;
  const created = rec.vars['$step'] ?? -1;
  // edh-combat-5 (CR 500.8, 603.7a): "at the beginning of that combat": the beginning of the phase an effect of this resolution added, this turn only (ids restart each turn)
  if (w.at === 'step' && w.phase === 'added') return turn === rec.createdTurn && rec.vars['$phase'] !== undefined && e.data['addedPhase'] === rec.vars['$phase'];
  if (w.at === 'step' && w.turn === 'next') {
    // CR 500.7, 603.7a: the extra turn the same resolution added ("Take an extra turn after this one. At the beginning of that turn's end step, ..."), whichever turn is taken first
    const extra = rec.vars['$extraTurn'];
    if (extra !== undefined) return turn === g.s.turn.number && g.s.turn.extraTurnId === extra && turn > rec.createdTurn;
    return turn === rec.createdTurn + 1; // FAST5 T36: the turn after this one (CR 500.7, 603.7a)
  }
  if (w.at === 'step' && w.turn === 'later') return turn > rec.createdTurn; // r4-fxz: "the end step on your next turn", a later turn only (CR 603.7a)
  if (turn > rec.createdTurn) return true;
  // CR 500.8, 500.9, 603.7a: in the same turn, a step that begins after the one the record was made in (an additional step of the same name included)
  const no = e.data['stepNo'];
  const createdNo = rec.vars['$stepNo'];
  if (typeof no === 'number' && createdNo !== undefined) return turn === rec.createdTurn && no > createdNo;
  return turn === rec.createdTurn && stepIndex(e) > created;
}

/**
 * CR 603.7b: check every record against a batch. A record without a duration fires once, for the first event that fits (if several fit simultaneously its
 * controller chooses; the first stands in for that choice), and is then deleted; with a duration it fires for every event until the duration ends.
 * `mode` (WP32): a delayed triggered mana ability (forms.ts#isDelayedManaAbility, CR 605.1b) is collected only by the `mana` collection, every other record only
 * by the `stack` one (collect.ts#CollectMode).
 */
export function collectDelayed(g: Game, batch: readonly SemEvent[], mode: 'stack' | 'mana' = 'stack', groups?: Map<string, readonly SemEvent[]> /* edh-b-41: the events that made each returned ability trigger, by its id (triggers/collect.ts#delayedMetaEvents) */): PendingTrigger[] {
  expireDelayed(g);
  const out: PendingTrigger[] = [];
  for (const rec of [...g.s.delayedTriggers]) {
    if (isDelayedManaAbility(rec) !== (mode === 'mana')) continue;
    let hits = batch.filter((e) => fires(g, rec, e));
    // std-rx32 (CR 603.4): an intervening "if" (the record's one `if` step marked `intervening`): an event for which it is false triggers nothing; undetermined, it triggers
    const gate = rec.do.length === 1 && rec.do[0]!.op === 'if' && rec.do[0]!.intervening === true ? bakeSteps(rec.do[0]!.cond, rec.captured, rec.vars) : undefined;
    if (gate !== undefined) hits = hits.filter((e) => holds(g, gate, { source: rec.source, controller: rec.controller, event: contextOf([e], {}, () => false) }) !== false);
    if (hits.length === 0) continue;
    // PUSH1 T2: with a duration, once per occurrence (the combat damage of a step is one event for a damage trigger naming one side, triggers/occurrences.ts)
    const single = (!rec.duration || rec.once === true) && rec.thisResolution !== true; // FAST5 T45: "when you next cast ... this turn" waits up to the duration but triggers once (CR 603.7b)
    // FAST5 T50 (CR 603.2c): a batch event ("one or more ...", "whenever you attack") is one occurrence for all the events of the batch that fit
    const used = !single
      ? (rec.when.at === 'event' ? (rec.wholeBatch === true ? [hits] /* edh-players-13 */ : rec.batch === true ? batchOccurrences([rec.when.event, ...(rec.when.or ?? [])], hits, instructionStarts(g)) : occurrences([rec.when.event, ...(rec.when.or ?? [])], hits)) : hits.map((e) => [e]))
      : rec.batch === true ? [hits] : [[hits[0]!]];
    const src = lookupObject(g.s, rec.source.id);
    const name = src ? g.nameOf(src.id) : 'a delayed triggered ability';
    // CR 603.3b: several delayed abilities of one source ("return that card", Flickerwisp, Journey to Nowhere) are told apart by the objects they captured
    // (only objects in a public zone, face up, are named: a card in a hand or a library stays hidden, CR 400.2)
    const about = [...new Set(Object.values(rec.captured).flat().filter((h) => {
      const o = h.id === rec.source.id ? undefined : g.s.objects[h.id];
      return o !== undefined && o.faceDown !== true && ['battlefield', 'graveyard', 'exile', 'stack', 'command'].includes(o.zone);
    }).map((h) => withAttacked(g, h.id, rec.controller)))];
    for (const group of used) {
      rec.firedCount++;
      out.push({
        id: `t${g.s.counters.effect++}`,
        sourceId: rec.source.id,
        sourceName: name,
        controller: rec.controller,
        // M6-4, CR 701.27f: `index` carries the record's creation time (the record itself is gone once a one-shot fires), read by effects/handlers/dfc-ops.ts
        abilityRef: { source: 'delayed', face: 0, index: rec.createdAt ?? 0, key: rec.id },
        context: contextOf(group, {}, (e) => rec.when.at === 'event' && (lookBackApplies(rec.when.event, e) || (rec.when.or ?? []).some((p) => lookBackApplies(p, e)))), // AF2: CR 603.10a, as the pattern decides
        inline: delayedAbility(rec, name, about),
      });
      groups?.set(out[out.length - 1]!.id, group);
      g.log(`A delayed triggered ability of ${name} triggers.`, { rules: ['CR 603.7'], level: 'info' });
    }
    if (single) g.s.delayedTriggers = g.s.delayedTriggers.filter((r) => r.id !== rec.id);
  }
  return out;
}
