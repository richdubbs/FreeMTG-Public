/**
 * Putting triggered abilities on the stack: APNAP order (CR 603.3b), modes (603.3c), targets (603.3d). Owner: WP8. Contract:
 * triggers/api.ts#PutPendingTriggersOnStack. core/triggers.ts re-exports `putPendingTriggersOnStack` (after wiring the announcement functions, wiring.ts), and
 * core/turn.ts#advance calls it each time a player would receive priority (CR 117.5, 603.3).
 *
 * Flow of one call:
 *  1. the engine events since the last call are cut into batches (normalize.ts), normalized, written to `GameState.history` and handed to the collector
 *     (collect.ts, delayed.ts); state triggers (state.ts) are checked; everything that triggered joins `GameState.pendingTriggers`;
 *  2. each player in APNAP order (CR 101.4) puts the triggers they control on the stack, in the order they choose when there is more than one that differs
 *     (an `order` decision, CR 603.3b): the active player's go on first, so the non-active player's resolve first;
 *  3. each trigger becomes an ability object on the stack: modes are chosen (603.3c), then targets (603.3d), with the functions that announce a spell; if a mode
 *     or a required target cannot be chosen the ability is removed from the stack (603.3c-d). Choices here are NOT cancellable: a trigger cannot be undone.
 */
import { runMap } from '../core/run-bookkeeping';
import type { Game } from '../core/game';
import { IllegalAction, IllegalAnswer } from '../core/errors';
import { freshObject, moveObject } from '../core/zones';
import { apartName } from '../core/apart-name';
import type { AbilityDef, EffectProgram, EffectStep, ManualAbilityDef, ModeSpec, Name, TargetSpec, EventPattern } from '../types/ability';
import { byHandAbilities, byHandDenial } from '../rules/by-hand';
import type { ObjectId, PlayerId } from '../types/ids';
import type { EventContext, LogEntry, ObjHandle, PendingTrigger, SemEvent, TargetChoice } from '../types/state';
import { pendingTriggerDef } from '../rules/abilities';
import { emitCrime } from '../rules/crime';
import { whichOfTheirs, whoseTarget } from '../rules/whose';
import { programFiltersMentionX, programHasTargets } from '../rules/targets';
import { choosesXOnResolution } from '../types/x-on-resolution';
import { resolutionX } from '../rules/filter-env';
import type { PutPendingTriggersOnStack } from './api';
import { collectTriggers, triggerLineText } from './collect';
import { grantorName } from '../rules/ability-label';
import { withOwnName } from '../util/own-name';
import { reflexiveAbility } from './delayed';
import { intrinsicTriggers } from './intrinsic';
import { recordHistory } from './history';
import { normalize, splitBatches, turnAt } from './normalize';
import { checkStateTriggers, suppressStateTrigger } from './state';
import { announcer } from './wiring';
import './miracle'; // FAST5X E26: installs miracle's reveal as a card is drawn (CR 702.94a, core/zones.ts#drawCard)
import './reveal-draw'; // edh-next-144: installs "reveal the first card you draw each turn" (CR 701.20a, core/zones.ts#drawCard)


/** r3-choose: the name under which the modes an ability chose are remembered (`ModeSpec.unchosen`): which ability of its object it is. */
const abilityMemoryKey = (r: { source: string; face: number; index: number; key?: string }): string => `${r.source}:${r.face}:${r.index}${r.key !== undefined ? `:${r.key}` : ''}`;

/** How many of `g.events` earlier calls have already turned into triggers (per game run; a run starts at a settled state, so it starts at 0). */
const collected = runMap<number>();
/** How many of `g.events` are already in `GameState.history` (`syncHistory` may get ahead of `collected`; never behind). */
const recorded = runMap<number>();
/**
 * FAST4 T27: for each engine event of the run (by its index in `g.events`, the `seq` of its semantic events), the length `GameState.history` had just before
 * its entries were written: where a batch's own entries begin, whichever of `collectPendingTriggers` or `syncHistory` wrote them (`TriggerDef.first`).
 */
const historyAt = runMap<Map<number, number>>();
/** Standard round 5, r5-trig: for each batch of the run (`SemEvent.batch`), the length `GameState.history` had when its first entry was written (`HistoryEntry.batch`). */
const batchAt = runMap<Map<number, number>>();

/** core/resume.ts: how far this run has collected and recorded its events. */
export const placementMarks = (g: Game): string => `${collected.get(g) ?? 0}:${recorded.get(g) ?? 0}`;

/**
 * The trigger and history bookkeeping of a run put back to its first `events` engine events, after the game state was put back to that point (an illegal cast
 * reversed, CR 601.2): the later events never happened, so they are neither collected nor recorded, and the next events are counted from there.
 */
export function rewindEvents(g: Game, events: number): void {
  for (const m of [collected, recorded]) { const v = m.get(g); if (v !== undefined && v > events) m.set(g, events); }
  const at = historyAt.get(g);
  if (at !== undefined) for (const k of [...at.keys()]) if (k >= events) at.delete(k);
}

/** Write the history of these semantic events (of one batch) and remember where each engine event's entries begin (`historyAt`). */
function record(g: Game, sem: SemEvent[], turn: number): void {
  let at = historyAt.get(g);
  if (at === undefined) historyAt.set(g, (at = new Map()));
  let bat = batchAt.get(g);
  if (bat === undefined) batchAt.set(g, (bat = new Map()));
  for (const e of sem) {
    if (!at.has(e.seq)) at.set(e.seq, g.s.history.length);
    if (!bat.has(e.batch)) bat.set(e.batch, g.s.history.length);
    recordHistory(g.s, [e], turn, bat.get(e.batch)); // r5-trig (CR 603.2c): the entries of one batch share its stamp
  }
}

/** Where the history entries of this batch begin (`historyAt`); a batch none of whose events was recorded in this run begins at the end. */
function historyStartOf(g: Game, sem: readonly SemEvent[]): number {
  const at = historyAt.get(g);
  let start = g.s.history.length;
  if (at !== undefined) for (const e of sem) { const i = at.get(e.seq); if (i !== undefined && i < start) start = i; }
  return start;
}

/**
 * Turn the events since the last call into triggers and add them to `pendingTriggers`: normalize, write history, collect (design 8.4), check state triggers
 * (CR 603.8). Exported for the one place outside `advance` that needs triggers early (the cleanup step, CR 514.3a), and called by `advance` before each
 * state-based action pass (CR 603.2, 704.3).
 */
export function collectPendingTriggers(g: Game): void {
  const from = collected.get(g) ?? 0;
  const events = g.events.slice(from);
  collected.set(g, g.events.length);
  const done = recorded.get(g) ?? 0; // history up to here was written by syncHistory
  recorded.set(g, Math.max(done, g.events.length));
  for (const evs of splitBatches(events)) {
    const first = g.events.indexOf(evs[0]!);
    const sem = normalize(g, evs, first);
    record(g, sem.filter((e) => e.seq >= done), turnAt(g, first));
    g.s.pendingTriggers.push(...collectTriggers(g, sem, historyStartOf(g, sem)));
    g.s.pendingTriggers.push(...intrinsicTriggers(g, sem)); // FXC: CR 310.12b, the Siege defeat trigger (triggers/intrinsic.ts)
  }
  g.s.pendingTriggers.push(...checkStateTriggers(g));
  if (g.s.delayedTriggers.some((r) => r.thisResolution === true)) g.s.delayedTriggers = g.s.delayedTriggers.filter((r) => r.thisResolution !== true); // edh-j-323: a `thisResolution` record watches one resolution only
}

/**
 * Bring `GameState.history` up to date with every engine event so far, and do nothing else: no trigger is collected, nothing is logged, no counter is used. The
 * history is otherwise written when triggers are collected (the next time a player would get priority), so a `happened` condition or `happenedCount` quantity
 * evaluated in the middle of a resolution would not see what that resolution has already done; the interpreter calls this before evaluating them (WP4, WP10).
 * What it recorded is not recorded a second time by the collection.
 */
export function syncHistory(g: Game): void {
  const from = recorded.get(g) ?? 0;
  if (from >= g.events.length) return;
  recorded.set(g, g.events.length);
  // Review 2026-10-26 F14 (CR 603.2c): `from` may fall in the middle of a batch (a resolution that reads the history twice): the batch is cut and normalized from
  // its true beginning, as `collectPendingTriggers` will cut it, so all its entries share one `HistoryEntry.batch` stamp (rules/history.ts#firstTimeThisTurn reads
  // one event as one time); only the events not yet recorded are written, as the collection filters them
  for (const evs of splitBatches(g.events.slice(batchStartOf(g, from)))) {
    const first = g.events.indexOf(evs[0]!);
    record(g, normalize(g, evs, first).filter((e) => e.seq >= from), turnAt(g, first));
  }
}

/**
 * Review 2026-10-26 F14: the index in `g.events` where the batch holding the engine event `i` begins, as `collectPendingTriggers` will cut it (`splitBatches` of
 * the events since the last collection): at a step or turn that began, just after a resolution, or at the first event not yet collected.
 */
function batchStartOf(g: Game, i: number): number {
  const lo = collected.get(g) ?? 0;
  for (let j = i; j > lo; j--) {
    const e = g.events[j]!;
    if (e.type === 'stepBegan' || e.type === 'turnBegan' || g.events[j - 1]!.type === 'resolved') return j;
  }
  return lo;
}

/** An ability without where it came from (`src`, `prov`): a printed melee and one granted by Adriana, Captain of the Guard act alike. */
const behaviour = (d: AbilityDef): unknown => { const { src: _src, prov: _prov, ...rest } = d as AbilityDef & { src?: unknown; prov?: unknown }; return rest; };

/** Two triggers with the same ability and the same event do the same thing in either order: there is nothing to decide (CR 603.3b). */
function sameEffect(g: Game, a: PendingTrigger, b: PendingTrigger): boolean {
  const da = pendingTriggerDef(g.s, a);
  const db = pendingTriggerDef(g.s, b);
  if (da === undefined || db === undefined || JSON.stringify(behaviour(da)) !== JSON.stringify(behaviour(db))) return false;
  // CR 603.3b, 603.3c: a modal ability chooses its mode as it is put on the stack, so two of them may do different things: the order is the controller's choice
  if (a.id !== b.id && modesCanDiffer(da)) return false;
  if (a.sourceId !== b.sourceId && sameSelfAttack(a, b, da)) return true;
  if (a.sourceId !== b.sourceId && readsSource(da)) return false;
  const read = rolesRead(da, a.context.ev);
  // with roles left out, every other fact of the event (counter kinds, mana produced, X ...) still counts
  const facts = (t: PendingTrigger): unknown => (read === null ? t.context.amount : (({ roles: _r, before: _b, ...rest }) => rest)(t.context));
  return JSON.stringify([rolesForOrder(a, read), facts(a)]) === JSON.stringify([rolesForOrder(b, read), facts(b)]);
}

/**
 * CR 603.3b, 506.2: "Whenever ~ attacks" of two sources that each attacked the same player (two Goblin Guides): the ability reads its source only as the
 * attacker whose defending player it names, which is the same player for both, so either order does the same thing. An ability that names no defending player
 * and only pumps its own source (melee, CR 702.121a) does the same thing in either order whoever each attacked.
 */
function sameSelfAttack(a: PendingTrigger, b: PendingTrigger, def: AbilityDef): boolean {
  if (a.context.ev !== 'attacks' || b.context.ev !== 'attacks' || a.context.defendingPlayer === undefined) return false;
  // an ability that never names the defending player (melee's own pump) does the same thing whichever players the two attacked
  const namesDefender = JSON.stringify(def).includes('"defending"') || JSON.stringify(def).includes('"defender"');
  if (a.context.defendingPlayer !== b.context.defendingPlayer && namesDefender) return false;
  const own = (t: PendingTrigger): boolean => {
    const isSource = (r: unknown): boolean => r !== undefined && r !== null && typeof r === 'object' && 'objects' in r
      && (r as { objects: { id: string }[] }).objects.length === 1 && (r as { objects: { id: string }[] }).objects[0]!.id === t.sourceId;
    return isSource(t.context.roles.attacker) && (t.context.roles.subject === undefined || isSource(t.context.roles.subject));
  };
  if (!own(a) || !own(b) || readsSource(def, ATTACK_FREE_REFS)) return false;
  const rest = (t: PendingTrigger): unknown => { const { attacker: _a, subject: _s, defender, ...roles } = t.context.roles; return [namesDefender ? { ...roles, defender } : roles, t.context.amount]; };
  return JSON.stringify(rest(a)) === JSON.stringify(rest(b));
}
/** References an attack trigger may make without reading its source beyond its defending player: that player, and the top cards of a library. */
const ATTACK_FREE_REFS: ReadonlySet<string> = new Set(['defending', 'topCards']);

/** References that never read the ability's source object. */
const SOURCE_FREE_REFS: ReadonlySet<string> = new Set(['you', 'target', 'event', 'fixed', 'active', 'monarch', 'initiative', 'anOpponent', 'each', 'bound']);

/** CR 700.2, 603.3c: whether the modes chosen for two instances of this ability can differ (more than one mode, and not "choose all"). */
function modesCanDiffer(def: AbilityDef): boolean {
  const modes = (def as { effect?: EffectProgram }).effect?.modes;
  if (modes === undefined || modes.options.length < 2) return false;
  const all = modes.options.length;
  return !(modes.min === all && modes.max === all && modes.override === undefined && modes.allowRepeat !== true);
}

/** CR 603.3c, 700.2a: the chosen modes of a triggered ability, public as it is put on the stack, for its log line: " (mode: ...)"; nothing without modes. */
function chosenModesWords(program: EffectProgram, modes: readonly number[] | undefined, name: string): string {
  if (program.modes === undefined || modes === undefined) return '';
  const texts = modes.map((i) => program.modes!.options[i]?.text).filter((x): x is string => typeof x === 'string' && x !== '').map((x) => withOwnName(x, name).replace(/\.$/, ''));
  return texts.length ? ` (mode${texts.length > 1 ? 's' : ''}: ${texts.join('; ')})` : '';
}
/** Quantities whose value is read only from the references they name (effects/eval.ts); any other may read the source (its counters, its power ...). */
const SOURCE_FREE_QTYS: ReadonlySet<string> = new Set(['count', 'countPlayers', 'life', 'zoneSize']);
/**
 * Words that read the ability's source object: filters ("another", "this", "other than ~", "attached to ~", "dealt damage by ~" ... rules/filter.ts), and a
 * step's `link`, the source's own linked set (CR 607.2a).
 */
const SOURCE_KEYS: ReadonlySet<string> = new Set(['self', 'other', 'notSelf', 'otherThan', 'link', 'chosen', 'attachedToSource', 'attackingSameAs',
  'dealtDamageBySourceThisTurn', 'dealtDamageBySourceEver', 'dealtDamageToSourceThisTurn', 'diedAfterDamageBySourceThisTurn', 'crewedBySourceThisTurn',
  'tappedToPayForSource', 'controllerDealtCombatDamageBySourceThisTurn']);
/** Conditions read from the source with no reference to it. */
const SOURCE_CONDS: ReadonlySet<string> = new Set(['putBySource', 'exploitedThat']);
const SELF = (x: unknown): boolean => (x as { ref?: unknown } | null)?.ref === 'self' && Object.keys(x as object).length === 1;
/**
 * A step that only pumps the source or puts counters on it (prowess, landfall "+2/+2", "put a +1/+1 counter on ~"): the same step of two sources gives the same
 * result in either order.
 */
function selfPump(o: Record<string, unknown>): boolean {
  if (o['op'] === 'putCounters') return SELF(o['on']) && typeof o['count'] === 'number' && Object.keys(o).every((k) => ['op', 'on', 'kind', 'count'].includes(k));
  if (o['op'] !== 'effect' || !Array.isArray(o['effects']) || Object.keys(o).some((k) => !['op', 'effects', 'duration'].includes(k))) return false;
  return o['effects'].every((e: { s?: unknown; affects?: unknown; mods?: unknown }) => e.s === 'continuous' && SELF(e.affects) && Array.isArray(e.mods)
    && e.mods.every((m: Record<string, unknown>) => m['layer'] === '7c' && Object.keys(m).every((k) => k === 'layer' || ((k === 'power' || k === 'toughness') && fixedAmount(m[k])))));
}
/**
 * A pump amount that no instance of the ability changes: a number, or melee's count of the opponents attacked this combat (CR 702.121a: fixed once attackers are
 * declared; no pump changes it).
 */
const fixedAmount = (v: unknown): boolean => typeof v === 'number' || JSON.stringify(v) === JSON.stringify({ q: 'opponentsAttacked' });

/**
 * CR 603.3b: whether the ability's effect, targets or intervening "if" may read its source ("sacrifice this", "another target creature", its counters): the
 * same ability of two different sources then acts on different objects, so their order is the controller's choice. Unknown references count as reading it;
 * the source named only as the source of the damage the ability deals, or as the one a pump or counters step changes, does not.
 */
function readsSource(def: AbilityDef, alsoFree?: ReadonlySet<string>): boolean {
  const { trigger: _trigger, text: _text, src: _src, prov: _prov, ...rest } = def as AbilityDef & { trigger?: unknown; text?: unknown; src?: unknown; prov?: unknown };
  const walk = (x: unknown): boolean => {
    if (x === null || typeof x !== 'object') return false;
    if (Array.isArray(x)) return x.some(walk);
    const o = x as Record<string, unknown>;
    if (selfPump(o)) return false;
    if (typeof o['cond'] === 'string' && SOURCE_CONDS.has(o['cond'])) return true;
    if (typeof o['q'] === 'string' && !SOURCE_FREE_QTYS.has(o['q'])) return true;
    if (typeof o['ref'] === 'string' && !SOURCE_FREE_REFS.has(o['ref']) && alsoFree?.has(o['ref']) !== true) return true;
    // the source of damage the ability deals: the damage of either order is the same (Manabarbs)
    const damageSource = (k: string, v: unknown): boolean => o['op'] === 'damage' && k === 'source' && (v as { ref?: unknown } | null)?.ref === 'self';
    for (const [k, v] of Object.entries(o)) if (!damageSource(k, v) && ((SOURCE_KEYS.has(k) && v !== undefined && v !== false) || walk(v))) return true;
    return false;
  };
  return walk(rest);
}

/** edh-j-601 (CR 603.3b, 121.2): the card a `draw` event carries (for the `card` pattern) is read by no effect, so two draws that differ only in it need no ordering. */
function rolesForOrder(t: PendingTrigger, read: ReadonlySet<string> | null): unknown {
  const roles = t.context.roles as Record<string, unknown>;
  if (read !== null) return Object.fromEntries(Object.entries(roles).filter(([k]) => read.has(k)));
  if (t.context.ev !== 'draw') return roles;
  const { subject: _subject, ...rest } = roles;
  return rest;
}

/** Steps whose handlers read nothing of the triggering event but what their references name (`rolesRead`). */
const EVENT_FREE_OPS: ReadonlySet<string> = new Set(['damage', 'loseLife', 'gainLife', 'draw', 'mill', 'discard', 'scry', 'surveil', 'tap', 'untap', 'destroy', 'sacrifice', 'putCounters', 'createToken']);
/** References that read nothing of the triggering event, or (`event`) only the role they name. */
const EVENT_FREE_REFS: ReadonlySet<string> = new Set(['self', 'you', 'target', 'each', 'event']);

/**
 * CR 603.3b: the object roles of the triggering event that the ability's effect, targets and intervening "if" can read: the roles its `{ ref: 'event' }`
 * references name, and the moved object when a "self" reference may follow the source's own move (effects/refs.ts). Null when the ability may read the event
 * in any other way (a quantity, a condition, another kind of reference or step): then every role counts. A player role ("that player", `{ ref: 'event' }`)
 * is read only through such a reference, so one left unread (whose creature died) does not tell two triggers apart (Blood Artist).
 */
function rolesRead(def: AbilityDef, ev: EventContext['ev']): ReadonlySet<string> | null {
  const { trigger: _trigger, text: _text, src: _src, prov: _prov, ...rest } = def as AbilityDef & { trigger?: unknown; text?: unknown; src?: unknown; prov?: unknown };
  const read = new Set<string>();
  let ok = true;
  const walk = (x: unknown): void => {
    if (!ok || x === null || typeof x !== 'object') return;
    if (Array.isArray(x)) { for (const y of x) walk(y); return; }
    const o = x as Record<string, unknown>;
    if ('q' in o || 'cond' in o || 'before' in o || 'beforeEvent' in o || 'exceptReplaced' in o || 'ofEvent' in o) { ok = false; return; }
    // a "may" step reads nothing of the event itself: what it may do is walked below ("you may gain 1 life")
    if (typeof o['op'] === 'string' && !EVENT_FREE_OPS.has(o['op']) && o['op'] !== 'may') { ok = false; return; }
    if (typeof o['ref'] === 'string') {
      if (!EVENT_FREE_REFS.has(o['ref']) || o['who'] === 'otherPlayer') { ok = false; return; }
      if (o['ref'] === 'event') { if (typeof o['role'] !== 'string') { ok = false; return; } read.add(o['role']); }
      if (o['ref'] === 'self' && ev === 'zoneChange') read.add('subject');
    }
    for (const v of Object.values(o)) walk(v);
  };
  walk(rest);
  return ok ? read : null;
}

/**
 * CR 603.3b: the rows of the order question: the source's name and the ability's text, then, where rows would read the same, which of the same-named sources
 * it is ("#2", in battlefield order), what the event was about (the public objects it moved or named) and, for rows still alike, a count ("1 of 2").
 */
function orderLabels(g: Game, ts: readonly PendingTrigger[]): string[] {
  // the card's own name for its "~", but a "~" inside a quoted ability (a token it creates) reads as the Oracle words ("this token"), as the log line does
  const text = (t: PendingTrigger): string => {
    const def = pendingTriggerDef(g.s, t);
    return def === undefined ? 'triggered ability' : triggerLineText(g, def.text, t.sourceName, grantorName(g.s, def));
  };
  const base = ts.map((t) => `${t.sourceName}: ${text(t)}`);
  const alike = (ls: readonly string[], i: number): boolean => ls.some((l, j) => j !== i && l === ls[i]);
  const order = g.s.zones.battlefield;
  const sourcesNamed = (name: string): ObjectId[] => [...new Set(ts.filter((t) => t.sourceName === name).map((t) => t.sourceId))]
    .sort((x, y) => (order.indexOf(x) === -1 ? Infinity : order.indexOf(x)) - (order.indexOf(y) === -1 ? Infinity : order.indexOf(y)) || (x < y ? -1 : x > y ? 1 : 0));
  const withSource = base.map((l, i) => {
    const t = ts[i]!;
    const same = sourcesNamed(t.sourceName);
    const apart = (id: ObjectId): string => (g.s.objects[id] !== undefined ? apartName(g, id) : t.sourceName);
    if (same.length < 2 || (!alike(base, i) && same.every((id) => apart(id) === t.sourceName))) return l;
    // sources of one name that are different things (the card, a copy of it, a token copy) say what each is; only alike ones are numbered
    const mine = apart(t.sourceId);
    const alikeSources = same.filter((id) => apart(id) === mine);
    return alikeSources.length > 1 ? `${mine} #${alikeSources.indexOf(t.sourceId) + 1}: ${text(t)}` : `${mine}: ${text(t)}`;
  });
  const withEvent = withSource.map((l, i) => {
    if (!alike(withSource, i)) return l;
    const about = eventObjects(g, ts[i]!);
    return about === '' ? l : `${l} (${about})`;
  });
  return withEvent.map((l, i) => {
    if (!alike(withEvent, i)) return l;
    const same = withEvent.map((x, j) => (x === l ? j : -1)).filter((j) => j >= 0);
    return `${l} (${same.indexOf(i) + 1} of ${same.length})`;
  });
}

const PUBLIC_ZONES: ReadonlySet<string> = new Set(['battlefield', 'graveyard', 'exile', 'stack']);
/** The names of the objects a trigger's event is about, only those every player may see (face up on the battlefield, in a graveyard or exile, or on the stack). */
function eventObjects(g: Game, t: PendingTrigger): string {
  const names: string[] = [];
  for (const v of Object.values(t.context.roles)) {
    if (v === undefined || v === null || typeof v !== 'object' || !('objects' in v)) continue;
    for (const h of v.objects) {
      const before = t.context.before[h.id]?.object;
      const now = g.s.objects[h.id];
      const seen = [now, before, g.s.lki[h.id]?.object].find((o) => o !== undefined && !o.faceDown && PUBLIC_ZONES.has(o.zone));
      if (seen === undefined) continue;
      const n = g.s.defs[seen.defId]?.name;
      if (n !== undefined && n !== '' && !names.includes(n)) names.push(n);
    }
  }
  return names.join(', ');
}

/** CR 603.3b: the controller puts their triggers on the stack in any order they choose. The first one in the answer goes on first and so resolves last. */
function orderTriggers(g: Game, player: PlayerId, mine: PendingTrigger[]): PendingTrigger[] {
  if (mine.every((t) => sameEffect(g, mine[0]!, t))) return mine;
  const ans = g.choose({
    kind: 'order',
    player,
    prompt: 'Order your triggered abilities. The first one is put on the stack first, the last one on top of it and resolves first.',
    items: orderLabels(g, mine).map((label, i) => ({ id: mine[i]!.id, label, sourceId: mine[i]!.sourceId })),
    rules: ['CR 603.3b'],
  });
  return ans.ids.map((id) => mine.find((t) => t.id === id)!);
}

/**
 * The announcement functions ask cancellable decisions because casting a spell can be taken back (CR 734.1). A triggered ability cannot: it has already
 * triggered, and cancelling would undo whatever action led to this point. `g` with `choose` forced to non-cancellable is what they get here.
 */
export function uncancellable(g: Game): Game {
  return new Proxy(g, {
    get(target, prop) {
      if (prop === 'choose') return (input: Parameters<Game['choose']>[0]) => target.choose({ ...input, cancellable: false });
      const v = Reflect.get(target, prop, target) as unknown;
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v;
    },
    set: (target, prop, value) => Reflect.set(target, prop, value, target),
  });
}

/**
 * CR 115.1, 603.3d, 702.21a (WP32): each object or player chosen as a target of a triggered ability "becomes the target" of that ability once it is on the stack
 * with its targets, exactly as for a spell (actions/announce-targets.ts#emitBecameTarget, which triggers/ may not import, design 5.4) or an activated ability.
 * Ward and "whenever this becomes the target of a spell or ability" see triggered abilities too. Once per distinct target.
 */
/**
 * r4-fxz (CR 107.3, 603.2): every event of the triggered ability is the cast of a spell with {X} in its mana cost ("Whenever you cast a spell with {X} in its mana
 * cost, ..."): the ability's X is that spell's. The same shape model/lint-nodes.ts#castsSpellWithX lets an X through (the layers may not share the function).
 */
function castsSpellWithX(def: { trigger: { on: readonly EventPattern[]; batch?: boolean } }): boolean {
  const on = def.trigger.batch === true ? [] : def.trigger.on;
  return on.length > 0 && on.every((p) => p.ev === 'cast' && p.spell?.manaCostHasX === true);
}

/**
 * std-rx30 (CR 702.37f, 702.168e): "When this creature is turned face up, ...": the one event of the trigger is the source itself turning face up; its X is the X chosen
 * as it was turned face up. The same shape model/lint-nodes.ts#turnsFaceUpSelf lets an X through (the layers may not share the function).
 */
function turnsFaceUpSelf(def: AbilityDef): boolean {
  if (def.kind !== 'triggered' || def.trigger.batch === true || def.trigger.on.length !== 1) return false;
  const p = def.trigger.on[0]!;
  return p.ev === 'becomes' && p.what === 'turnedFaceUp' && JSON.stringify(p.object) === JSON.stringify({ self: true });
}

/**
 * edh-perms-16 (CR 701.37a, 107.3): "When this creature becomes monstrous, create X X/X ...": the one event of the trigger is the source itself becoming monstrous; its
 * X is the N of the monstrosity. The same shape model/lint-nodes.ts#becomesMonstrousSelf lets an X through (the layers may not share the function).
 */
function becomesMonstrousSelf(def: AbilityDef): boolean {
  if (def.kind !== 'triggered' || def.trigger.batch === true || def.trigger.on.length !== 1) return false;
  const p = def.trigger.on[0]!;
  return p.ev === 'becomes' && p.what === 'monstrous' && JSON.stringify(p.object) === JSON.stringify({ self: true });
}

/** wave 7 merge: "When you cast this spell, ...": every event of the trigger is the cast of the ability's own source (a spell with or without an X). */
function castsSelf(def: { trigger: { on: readonly EventPattern[]; batch?: boolean } }): boolean {
  const on = def.trigger.batch === true ? [] : def.trigger.on;
  return on.length > 0 && on.every((p) => p.ev === 'cast' && p.spell?.self === true);
}

/** CLOUD std-dft: is `id` the subject of the event (the cycled card of a `cycle` action)? */
const subjectIs = (c: EventContext, id: ObjectId): boolean => {
  const v = c.roles.subject;
  return v !== undefined && 'objects' in v && v.objects.some((h: ObjHandle) => h.id === id);
};

function emitBecameTarget(g: Game, stackId: ObjectId, controller: PlayerId, targets: readonly (readonly TargetChoice[])[]): void {
  const seen = new Set<string>();
  for (const t of targets.flat()) {
    const key = `${t.kind}:${t.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    g.emit({ type: 'becameTarget', objectId: t.id, byStackId: stackId, byController: controller });
  }
  if (seen.size > 0) g.emit({ type: 'targetsChosen', player: controller, stackId }); // edh-n-37 (CR 601.2c, 603.3d): the controller chose the targets
}

/** The program of a manual triggered ability put on the stack by hand without an effect: nothing to announce (it resolves by hand). */
const NO_EFFECT: EffectProgram = { targets: [], steps: [] };

/** The same ability definition (last known characteristics may hold a copy of a printed one: compared by content then). */
const sameDef = (a: unknown, b: unknown): boolean => a === b || (b !== undefined && JSON.stringify(a) === JSON.stringify(b));

const defIdOf = (g: Game, id: ObjectId): string => g.s.objects[id]?.defId ?? g.s.lki[id]?.object.defId ?? Object.keys(g.s.defs)[0]!;

/**
 * CR 603.3: put one triggered ability on the stack as an object that is not a card, controlled by the player who controlled the source when it triggered
 * (CR 603.3a), then choose its modes and targets (CR 603.3c-d). Returns the stack object, or null if the ability was removed from the stack because a choice
 * could not be made. Raises the player's decisions through `g.choose`.
 */
export function putTriggerOnStack(g: Game, t: PendingTrigger): ObjectId | null {
  const def = pendingTriggerDef(g.s, t);
  // A manual triggered ability whose effect was understood ("Trigger now", design 8.4) goes through the same announcement as an automatic one. MRE: one put on
  // the stack by hand without an effect the engine can announce (`triggerNow`) comes with its definition inline and no effect: it announces nothing and
  // resolves through the manualResolve decision (effects/run.ts#abilityPlan, CR 608.2).
  const byHand = def?.kind === 'manual' && def.shape === 'triggered' && def.effect === undefined && t.inline === def;
  const effect = byHand ? NO_EFFECT : def?.kind === 'triggered' || def?.kind === 'chapter' || (def?.kind === 'manual' && def.shape === 'triggered') ? def.effect : undefined;
  if (!def || !effect) {
    g.log(`${t.sourceName}: the engine can't find the triggered ability that triggered (${t.abilityRef.key ?? t.abilityRef.index}); it is ignored.`, { rules: ['CR 603.3'], level: 'warning' });
    return null;
  }
  // CR 605.1b, 605.4a: a triggered mana ability never uses the stack; since WP32 it is not collected here at all (collect.ts mode `stack`) but resolved at once
  // right after the mana ability that triggered it (mana-now.ts). One that reaches this point triggered from another event, and then it is no mana ability
  // (CR 605.5a): it follows the normal rules for triggered abilities.
  const a = announcer();
  const gg = uncancellable(g);
  const program: EffectProgram = effect;
  // Fail closed (design D2): a spec, mode or count this build does not honor (model/forms.ts) is never announced with the field ignored, as a spell is not offered
  // (actions/announce.ts#programsDenial). `unsupportedForms` looks into every mode's program too.
  const missing = [...new Set(a.unsupportedForms(program))];
  if (missing.length > 0) {
    g.log(`${t.sourceName}: this engine build can't announce part of its triggered ability yet (${missing.join(', ')}), so it is not put on the stack; do it by hand: ${withOwnName(def.text, t.sourceName)}`, { rules: ['CR 603.3', 'CR 603.3c', 'CR 603.3d'], level: 'manual' });
    return null;
  }
  const obj = freshObject(g, { kind: 'ability', defId: defIdOf(g, t.sourceId), owner: t.controller, controller: t.controller }, 'stack');
  // CR 113.7a: once on the stack, an ability exists independently of its source. One that is not printed text of its source (keyword-generated like ward and
  // cascade, granted, rule) carries its definition, as an activated one does (actions/activate.ts): the source may leave its zone or lose the ability before
  // it resolves (CR 400.7), and rules/abilities.ts#abilityDefOnStack could then find it nowhere.
  // M6-8 (CR 612, 113.7a): a printed ability whose text a text-changing effect changed carries what it says now, not its card's printed definition.
  const printed = t.abilityRef.source === 'printed' ? g.s.defs[defIdOf(g, t.sourceId)]?.faces[t.abilityRef.face]?.abilities[t.abilityRef.index] : undefined;
  const inline = t.inline ?? (t.abilityRef.source !== 'printed' || !sameDef(def, printed) ? def : undefined);
  // CLOUD std-dft (CR 107.3a, 702.29a): the cycled card's own "when you cycle ~" ability reads as X the X announced for its cycling cost (the event's subject
  // is the card, now in the graveyard: this ability's source). Every other triggered ability has no X of its own (below).
  const cycleX = t.context.x !== undefined && t.context.ev === 'action' && subjectIs(t.context, t.sourceId) ? t.context.x : undefined;
  // r4-fxz (CR 107.3, 603.2): "Whenever you cast a spell with {X} in its mana cost, look at the top X cards of your library": the X announced for that spell
  // (model/lint-nodes.ts#castsSpellWithX allows the X only in such an ability); a spell with no X announced (cast for an alternative cost) has X 0
  // wave 7 merge (r4-fxb's "When you cast this spell, copy it X times", CR 107.3, 608.2h, 707.10): a cast trigger of the spell itself reads the same event X,
  // so the X is that of the cast even once the spell has left the stack (countered before the trigger resolves); r4-fxb's read of the spell on the stack
  // (effects/eval.ts spellX) is folded into this one mechanism
  const castX = t.context.ev === 'cast' && def.kind === 'triggered' && (castsSpellWithX(def) || castsSelf(def)) ? (t.context.x ?? 0) : undefined;
  // std-rx30 (CR 702.37f, 702.168e): "When this creature is turned face up, exile up to X other target creatures": the X chosen as it was turned face up (model/lint-nodes.ts#turnsFaceUpSelf)
  const faceUpX = cycleX === undefined && castX === undefined && turnsFaceUpSelf(def) ? (g.s.objects[t.sourceId]?.faceUpX ?? 0) : undefined;
  // edh-perms-16 (CR 701.37a): the N the permanent became monstrous with, carried by the event
  const monstrousX = cycleX === undefined && castX === undefined && faceUpX === undefined && t.context.ev === 'becomes' && becomesMonstrousSelf(def) ? (t.context.x ?? 0) : undefined;
  obj.stack = {
    kind: 'triggered', sourceId: t.sourceId, sourceName: t.sourceName, abilityRef: t.abilityRef, targets: [], costsPaid: {}, event: t.context, ...(inline ? { inline } : {}), pendingId: t.id, ...(def.prov?.by === 'keyword' && def.prov.id === 'backup' ? { backup: true as const } : {}), ...(t.finalChapter === true ? { finalChapter: true as const } : {}), ...(t.chapter !== undefined ? { chapter: t.chapter } : {}), ...(t.extraBy !== undefined ? { extraBy: t.extraBy } : {}), // std-copy-6: "that ability" (effects/refs.ts)
    ...(cycleX !== undefined ? { x: cycleX } : castX !== undefined ? { x: castX } : faceUpX !== undefined ? { x: faceUpX } : monstrousX !== undefined ? { x: monstrousX } : {}),
  };
  if (def.prov?.by === 'keyword' && typeof def.prov.id === 'string') obj.stack.keywordId = def.prov.id; // edh-j-35 (CR 702.43): which keyword made this ability
  g.s.objects[obj.id] = obj;
  g.s.zones.stack.push(obj.id);
  const remove = (why: string, rule: string): null => {
    // the casting refusal's "..., so <it> can't be put on the stack." would contradict "removed from the stack": only the reason is kept
    const reason = why.replace(/, so .+ can't be put on the stack\.$/, '.').replace(/^There is /, 'there is ');
    foldIntoTriggerLine(g, t, '', [], false); // the trigger line still says whose ability it is, as it does for one that goes on the stack
    g.log(`${t.sourceName}'s triggered ability is removed from the stack: ${reason}`, { rules: [rule], level: 'info' });
    if (!t.inline && def.kind === 'triggered' && def.trigger.on.some((p) => p.ev === 'state')) suppressStateTrigger(g, t.sourceId, t.abilityRef.key); // CR 603.8: no endless re-triggering
    moveObject(g, obj.id, 'graveyard'); // an ability that leaves the stack ceases to exist
    return null;
  };
  const what = `${t.sourceName}'s ability`;
  // A triggered ability has announced and paid nothing: no kicker (CR 603.3c, 601.2b), and no X of its own: X is what its resolution will read, the X its
  // source was cast with (CR 107.3m), else 0 (WP30 review: its targets and conditions read the same X now as when it resolves, CR 603.3d, 608.2b).
  // r3-choose (CR 603.3c, 700.2): the modes this ability of the object already had chosen ("choose one that hasn't been chosen"), remembered under its key
  // edh-d-97 (CR 107.3f, 603.3d; Relentless Dead): an ability whose controller chooses X as it resolves ("you may pay {X}. If you do, return another target ... with mana value X") has
  // no X yet: its target filters read X relaxed (types/x-on-resolution.ts)
  const xOnResolution = def.kind === 'triggered' && obj.stack.x === undefined && choosesXOnResolution(program) && programFiltersMentionX(program);
  const aenv = { s: g.s, player: t.controller, sourceId: t.sourceId, costsPaid: {}, x: resolutionX(g.s, t.controller, t.sourceId, obj.id), ...(xOnResolution ? { xOnResolution: true as const } : {}), modeMemory: { key: abilityMemoryKey(t.abilityRef), triggered: true }, ...(t.context.amount !== undefined ? { eventAmount: t.context.amount } : {}), ...(t.context.modesChosen !== undefined ? { modesChosen: t.context.modesChosen } : {}), event: t.context };
  // CR 603.3c: modes. A mode that would be illegal can't be chosen; no mode, no ability.
  if (program.modes) {
    if (!programHasTargets(g.s, program, t.controller, t.sourceId, obj.id, undefined, aenv.x)) return remove('no mode can be chosen.', 'CR 603.3c');
    // edhj119 (CR 700.2, 603.3c, 702.33d; Depth Defiler): a mode count that changes with how the source was cast ("If it was kicked, choose both instead") reads the
    // cast record of the source (the spell this ability is a cast trigger of: its record on the stack; or the permanent that was that spell), not the nothing this ability
    // itself has paid
    const src = program.modes.override !== undefined ? g.s.objects[t.sourceId] : undefined;
    const rec = src === undefined ? undefined : src.zone === 'stack' && src.stack !== undefined && src.kind !== 'ability' ? { costsPaid: src.stack.costsPaid, castFrom: src.stack.castFrom } : src.cast !== undefined ? { costsPaid: src.cast.costsPaid, castFrom: src.cast.from } : undefined;
    let modes: number[] | undefined;
    // a count raised by the override ('choose both') that the legal modes cannot meet leaves the ability without a legal choice, removed as for any trigger (CR 603.3c); the cast stands.
    // An answer that is not a legal choice (too many modes) is rejected and the same decision is asked again, as for targets below (CR 700.2, 734)
    try { modes = a.chooseModes(gg, t.controller, [program], t.sourceId, obj.id, what, rec !== undefined ? { ...aenv, costsPaid: rec.costsPaid, ...(rec.castFrom !== undefined ? { castFrom: rec.castFrom } : {}) } : aenv); } catch (e) {
      // if (e instanceof IllegalAnswer) throw e; CR 603.3c, 601.2b: an answer that is not a legal choice of modes (none, too many, an unknown or an unavailable mode) is refused and asked again, as for a spell
      if (e instanceof IllegalAnswer) throw e;
      if (e instanceof IllegalAction) return remove(e.message, 'CR 603.3c');
      throw e;
    }
    if (!modes || modes.length === 0) return remove('no mode was chosen.', 'CR 603.3c');
    obj.stack.modes = modes;
  }
  // CR 603.3d = 601.2c-d: targets, then division. No legal choice, no ability.
  // AF1 (audit FAST1): only "no legal choice can be made" removes the ability. An answer that is not one of the legal choices offered (an illegal object, too
  // few targets while a legal one exists, a set that breaks a group limit) is rejected and the same decision is asked again, exactly as for a spell
  // (core/errors.ts#IllegalAnswer, CR 601.2c, 734): no player can drop a triggered ability, their own or another's, by answering illegally. The announcement
  // throws IllegalAnswer only when a legal answer to the same decision provably exists; with no legal SET of targets (each candidate legal alone, "another
  // target" with too few objects) it throws IllegalAction before asking, so the ability is removed and the decision never re-asks forever (AF1 review).
  try {
    const announced = a.chooseTargets(gg, t.controller, a.effectivePrograms([program], obj.stack.modes), t.sourceId, obj.id, what, aenv);
    obj.stack.targets = announced.targets;
    if (Object.keys(announced.division).length > 0) obj.stack.division = announced.division; // CR 601.2d
  } catch (e) {
    if (e instanceof IllegalAnswer) throw e;
    if (e instanceof IllegalAction) return remove(e.message, 'CR 603.3d');
    throw e;
  }
  g.emit({ type: 'abilityTriggered', objectId: obj.id, sourceId: t.sourceId, player: t.controller });
  emitBecameTarget(g, obj.id, t.controller, obj.stack.targets);
  emitCrime(g, obj.id, t.controller, obj.stack.targets); // FAST5X E20: CR 700.13, putting a triggered ability on the stack
  const targeting = obj.stack.targets.flat().map((x) => (x.kind === 'player' ? g.player(x.id).name : g.nameOf(x.id) + whoseTarget(g, x.id)));
  // two sources of one name under this player: which one triggered ("Felidar Sovereign (#2)'s triggered ability"); a source that has left: no tag
  const which = g.s.objects[t.sourceId] !== undefined && g.nameOf(t.sourceId) === t.sourceName ? whichOfTheirs(g, t.sourceId) : '';
  const choices = `${attackWords(g, t.context, t.sourceId)}${chosenModesWords(program, obj.stack.modes, t.sourceName)}${targeting.length ? ` targeting ${targeting.join(', ')}` : ''}`;
  const rules = obj.stack.modes !== undefined ? ['CR 603.3', 'CR 603.3c'] : ['CR 603.3'];
  if (!foldIntoTriggerLine(g, t, choices, rules)) logStackLine(g, `${g.player(t.controller).name} puts ${t.sourceName}${which}'s triggered ability on the stack${choices}.`, rules);
  return obj.id;
}

/**
 * CR 603.2, 603.3: a trigger whose "X triggers: <text>" line is still the newest log line when it is put on the stack is told in that one line, which then
 * says whose ability it is and what was chosen for it: "One's Flametongue Kavu triggers targeting Serra Angel: When Flametongue Kavu enters, ...". With any
 * line in between (several triggers at once, an order question, an extra trigger), the stack line stays on its own, so the order stays readable.
 * With `stacked` false (a trigger removed before it is put on the stack, CR 603.3d) only the controller is added to the line.
 */
function foldIntoTriggerLine(g: Game, t: PendingTrigger, choices: string, rules: readonly string[], stacked = true): boolean {
  const last = g.s.log.at(-1);
  if (t.logSeq === undefined || last === undefined || last.seq !== t.logSeq || last.privateText !== undefined) return false;
  if (last.trig !== undefined) return stacked && foldIntoRepeatedTriggerLine(g, t, last, last.trig, choices, rules);
  const head = `${t.sourceName} triggers`;
  if (last.text.slice(0, head.length).toLowerCase() !== head.toLowerCase()) return false;
  const colon = last.text.indexOf(': ', head.length);
  if (colon < 0) return false;
  const who = g.player(t.controller).name;
  const named = last.text.slice(0, colon);
  const owned = named.toLowerCase().startsWith(`${who.toLowerCase()}'s `) ? named : `${who}'s ${t.sourceName}${named.slice(t.sourceName.length)}`;
  // a new entry in place of the old one: log entries are shared between copies of a state and never edited
  g.s.log[g.s.log.length - 1] = { ...last, text: `${owned}${choices}${last.text.slice(colon)}`, rules: [...new Set([...(last.rules ?? []), ...rules])], ...(stacked ? { level: 'action' as const } : {}) };
  return true;
}

/**
 * A stack line said again right after itself (four Blood Artist triggers, each targeting Bob) is one line: "Alice puts Blood Artist's triggered ability on
 * the stack targeting Bob (4 times).". The newest log entry is replaced by a new object (entries are shared between copies of a state).
 */
function logStackLine(g: Game, line: string, rules: readonly string[]): void {
  const last = g.s.log.at(-1);
  if (last !== undefined && last.privateText === undefined && last.turn === g.s.turn.number && (last.again?.one ?? last.text) === line) {
    const count = (last.again?.count ?? 1) + 1;
    g.s.log[g.s.log.length - 1] = { ...last, text: `${line.slice(0, -1)} (${count} times).`, again: { one: line, count } };
    return;
  }
  g.log(line, { rules: [...rules], level: 'action' });
}

/**
 * CR 603.3b: copies of one trigger told in one line ("Soul Warden triggers 3 times: ...") going on the stack one after another, each with nothing chosen,
 * are told in that line too: "Alice's Soul Warden triggers 3 times: ...". A copy with a target or a mode, or of another player, keeps its own stack line.
 */
function foldIntoRepeatedTriggerLine(g: Game, t: PendingTrigger, last: LogEntry, trig: NonNullable<LogEntry['trig']>, choices: string, rules: readonly string[]): boolean {
  if (choices !== '' || trig.stacked >= trig.count || trig.controller !== t.controller) { // null: copies of more than one player
    // copies already told as put on the stack get their own stack lines back, so this copy's line doesn't read as one more
    if (trig.stacked > 0 && trig.plain !== undefined && trig.controller !== null) {
      const { plain, ...rest } = trig;
      g.s.log[g.s.log.length - 1] = { ...last, text: plain, level: 'info', trig: { ...rest, stacked: trig.count } };
      for (let i = 0; i < trig.stacked; i++) logStackLine(g, `${g.player(trig.controller).name} puts ${t.sourceName}'s triggered ability on the stack.`, rules);
    }
    return false;
  }
  if (trig.stacked === 0 && !last.text.startsWith(trig.head)) return false;
  const who = g.player(t.controller).name;
  const text = trig.stacked === 0 ? (last.text.toLowerCase().startsWith(`${who.toLowerCase()}'s `) ? last.text : `${who}'s ${last.text}`) : last.text;
  g.s.log[g.s.log.length - 1] = { ...last, text, trig: { ...trig, stacked: trig.stacked + 1, plain: trig.plain ?? last.text }, rules: [...new Set([...(last.rules ?? []), ...rules])], level: 'action' };
  return true;
}

/**
 * "Trigger now" (design 8.4, 10.5): a triggered ability the engine cannot detect (`ManualAbilityDef` of shape `triggered`) triggered, as its controller attests
 * (CR 603.2). With an understood `effect` it goes on the stack through normal announcement: modes, targets (CR 603.3c-d). MRE (C6 gap 7): without one (or with
 * one this build can't announce) it goes on the stack with its definition inline and no effect, and resolves through the manualResolve decision, in steps.
 * Logged publicly with the card's name and the ability's text. Returns the stack object, or null if it was removed. The action is `manualTrigger`
 * (core/by-hand.ts); `rules/by-hand.ts` says which abilities qualify.
 */
export function triggerNow(g: Game, controller: PlayerId, sourceId: ObjectId, abilityKey: string): ObjectId | null {
  const denial = byHandDenial(g.s, controller, sourceId, abilityKey, 'manualTrigger');
  if (denial) throw new IllegalAction(denial.message, denial.rules);
  const o = g.obj(sourceId);
  const info = byHandAbilities(g.s, o, 'manualTrigger').find((a) => a.key === abilityKey)!;
  const name = g.nameOf(o.id);
  g.log(`${g.player(controller).name} puts ${name}'s triggered ability on the stack by hand: ${info.def.text.split('\n').join(' ')}`, { rules: ['CR 603.2', 'CR 603.3'], level: 'manual' });
  const announceable = info.def.effect !== undefined && announcer().unsupportedForms(info.def.effect).length === 0;
  const manualOnly: ManualAbilityDef | undefined = announceable ? undefined : (({ effect: _e, ...rest }) => rest)(info.def);
  return putTriggerOnStack(g, {
    id: `t${g.s.counters.effect++}`, sourceId, sourceName: name, controller,
    abilityRef: { source: info.origin, face: info.face, index: info.index, key: info.key },
    context: { ev: 'state', roles: {}, before: {} },
    ...(manualOnly ? { inline: manualOnly } : {}),
  });
}

/**
 * CR 603.12: a resolving spell or ability creates a reflexive triggered ability ("When you do, ..."). It follows the delayed-trigger rules (CR 603.7) except that
 * it is checked immediately: it TRIGGERS now, but like every triggered ability it goes on the stack the next time a player would receive priority (CR 603.3), in
 * APNAP order with the other abilities that triggered meanwhile and in the order its controller chooses among their own (CR 603.3b), and its targets are chosen
 * then (CR 603.3d), after the parent has finished resolving. So this only queues it in `GameState.pendingTriggers` (an inline ability and its target specs) and
 * returns the queued trigger; `putPendingTriggersOnStack` does the rest. `bound` and `vars` are what the parent resolution has bound so far.
 */
export function putReflexiveTrigger(
  g: Game,
  a: { source: ObjHandle; controller: PlayerId; text: string; targets: TargetSpec[]; steps: EffectStep[]; bound?: Record<Name, ObjHandle[]>; vars?: Record<string, number>; context?: EventContext | null; modes?: ModeSpec },
): PendingTrigger {
  const ability = reflexiveAbility(a.text, a.targets, a.steps, a.bound, a.vars, a.modes); // r5-cost: with its modes (CR 603.12, 700.2)
  const src = g.s.objects[a.source.id] ?? g.s.lki[a.source.id]?.object;
  const t: PendingTrigger = {
    id: `t${g.s.counters.effect++}`,
    sourceId: a.source.id,
    sourceName: src ? g.nameOf(src.id) : 'a reflexive triggered ability',
    controller: a.controller,
    abilityRef: { source: 'reflexive', face: 0, index: 0, key: `reflexive:${g.s.counters.effect}` },
    context: a.context ?? { ev: 'resolves', roles: {}, before: {} },
    inline: ability,
    targetSpecs: a.targets,
  };
  g.s.pendingTriggers.push(t);
  return t;
}

/** Could putting this ability on the stack ask its controller something (modes or targets, CR 603.3c-d)? Only a hint for core/resume.ts. */
function mayAsk(g: Game, t: PendingTrigger): boolean {
  const def = pendingTriggerDef(g.s, t);
  const effect = def !== undefined && 'effect' in def ? def.effect : undefined;
  return effect !== undefined && (effect.modes !== undefined || effect.targets.length > 0);
}

/** CR 603.3, 603.3b: see the file comment. Returns true if any triggered ability was handled (put on the stack or removed from it). */
export const putPendingTriggersOnStack: PutPendingTriggersOnStack = (g, resume, hook) => {
  if (resume === undefined) {
    collectPendingTriggers(g);
    if (g.s.pendingTriggers.length === 0) return false;
  }
  let any = resume?.any ?? false;
  // edh-next-74 (CR 603.3b, 603.2; Aboleth Spawn, Scryfall ruling 2022-06-10; std-copy-6's Firebender Ascension): the triggers of "a triggered ability triggers" (`abilityTriggered`) are put on the stack
  // after the abilities they are about, so each goes on top of its own: first the others in APNAP order, then these in APNAP order
  for (let m = resume?.meta ?? 0; m < 2; m++) {
    const meta = m === 1;
    const here = resume !== undefined && resume.meta === m ? resume : undefined;
    const players = here !== undefined ? here.players : g.apnap();
    for (let pi = here !== undefined ? here.player : 0; pi < players.length; pi++) {
      const player = players[pi]!;
      let order: PendingTrigger[];
      if (here !== undefined && pi === here.player) {
        // going on from a resume point: the rest of this player's abilities, in the order chosen
        const byId = new Map(g.s.pendingTriggers.map((x) => [x.id, x]));
        order = here.order.map((id) => byId.get(id)!);
        resume = undefined;
      } else {
        const mine = g.s.pendingTriggers.filter((t) => t.controller === player && (t.context.ev === 'abilityTriggered') === meta);
        if (mine.length === 0) continue;
        order = mine.length > 1 ? orderTriggers(g, player, mine) : mine;
      }
      for (let i = 0; i < order.length; i++) {
        const t = order[i]!;
        if (hook !== undefined) {
          const ix = i;
          const before = any;
          hook.before(() => ({ meta: m, players: [...players], player: pi, order: order.slice(ix).map((x) => x.id), any: before }), mayAsk(g, t));
        }
        g.s.pendingTriggers = g.s.pendingTriggers.filter((x) => x.id !== t.id);
        putTriggerOnStack(g, t);
        hook?.after();
        any = true;
      }
    }
  }
  if (g.s.pendingTriggers.length > 0) {
    // Triggers of a player who has left the game (CR 800.4a) go with them.
    g.s.pendingTriggers = [];
    any = true;
  }
  return any;
};

/**
 * edh-d-100 (CR 603.2, 603.3, 607.2a; Share the Spoils): a player played a land or cast a spell with a permission that says "When they do, <effect>" (PermissionDef.onUse): the
 * triggered ability of the permission's source triggers, controlled by the source's controller, the player who did it the event's player; it goes on the stack the next time a player
 * would receive priority (CR 603.3). Its `link` steps are the source's (CR 607.2a). Called by actions/cast.ts and actions/land.ts.
 */
export function permitOnUseTrigger(g: Game, use: { readonly steps: EffectStep[]; readonly sourceId: ObjectId; readonly controller: PlayerId; readonly text: string }, player: PlayerId, context: EventContext): void {
  const source = g.s.objects[use.sourceId];
  putReflexiveTrigger(g, {
    source: { id: use.sourceId, zone: source?.zone ?? g.s.lki[use.sourceId]?.leftZone ?? 'battlefield' }, controller: use.controller,
    text: use.text, targets: [], steps: structuredClone(use.steps), context,
  });
  g.log(`${g.player(player).name} used ${g.nameOf(use.sourceId)}'s permission: its triggered ability triggers.`, { rules: ['CR 603.2'], level: 'info' });
}

/**
 * CR 508.1, 603.2: the trigger of another creature's attack ("Whenever a creature you control attacks, ...") says which attacker it is for and what that
 * attacker attacks, so several such triggers in the log are told apart (" for Grizzly Bears attacking Bob"). A source's own attack trigger says nothing more.
 */
function attackWords(g: Game, ev: PendingTrigger['context'], sourceId: ObjectId): string {
  if (ev.ev !== 'attacks') return '';
  const roles = ev.roles as Partial<Record<string, { objects?: { id: ObjectId }[]; players?: PlayerId[] }>>;
  const attackers = (roles['attacker'] ?? roles['subject'])?.objects ?? [];
  if (attackers.length !== 1 || attackers[0]!.id === sourceId) return '';
  const def = roles['defender']?.objects?.[0]?.id ?? roles['defender']?.players?.[0] ?? (ev as { defendingPlayer?: PlayerId }).defendingPlayer;
  const said = def === undefined ? undefined : g.s.players.some((p) => p.id === def) ? g.player(def).name : g.maybeObj(def) !== undefined ? g.nameOf(def) : undefined;
  return ` for ${g.nameOf(attackers[0]!.id)}${said !== undefined ? ` attacking ${said}` : ''}`;
}
