/**
 * Announcing targets (CR 601.2c-d, 602.2b, 603.3d). Owner: WP7.
 *
 * Target ids are unique across the whole ability, modes included (design 3.6), so the chosen targets of an effective program list are parallel to
 * `programs.flatMap(p => p.targets)` and `targetsById` (rules/targets.ts) names them. For each spec, in order:
 *   - a spec whose `onlyIf` is false at this point (kicked, a mode chosen) is skipped and gets an empty list (CR 601.2c, 700.2c); a condition that can't be read is
 *     an `IllegalAction`, never "not required" (programsDenial keeps such a spell from being offered);
 *   - `min`/`max` are `Count`s read with the announced X (CR 107.3a);
 *   - `distinctFrom` removes what the listed specs already target ("another target", CR 115.3); the same object may serve two specs that both say "target";
 *   - only a target that leaves the LATER specs satisfiable is offered (a later spec that must differ from it, or names its controller, still needs a legal choice, CR 601.2c);
 *   - `groupLimit` ("total power 5 or less") is checked on the chosen set (CR 115.1);
 *   - `chooser`: another player makes the choice (the decision is theirs and not cancellable);
 *   - `divide`: the caster announces the division, each target at least 1 (CR 601.2d), stored in `StackInfo.division[spec.id]`.
 *
 * DEVIATION from design 3.6 / 8.2.3 ("the player picks how many when the range is variable, before the targets"): the number of targets is the size of the set
 * chosen in ONE `chooseTargets` decision with `min..max`. CR 601.2c has no separate announcement of a count, a second question would only make "up to N" spells
 * slower to cast, and the decision already carries the range. Revisit if the client wants a count first.
 */
import type { Count, EffectProgram, PlayerPred, PlayerRef, Quantity, TargetSpec } from '../types/ability';
import type { ObjectId, PlayerId } from '../types/ids';
import type { StackTargetChoice, TargetChoice } from '../types/state';
import { IllegalAction, IllegalAnswer, type Game } from '../core/game';
import { charsOfObject, controllerOf, shownName } from '../rules/characteristics';
import { withName } from '../effects/wording';
import { evalCount } from '../effects/eval';
import { randomIndex } from '../core/manual';
import { noteRandom } from '../core/dice';
import { whoseTarget } from '../rules/whose';
import { announcedPlayers, candidatesFor, differentControllersHold, sameControllerHolds, differentNamesHold, differentManaValuesHold, groupLimitHolds, groupStat, perCardTypeHolds, perOpponentHolds, perPlayerKey, sameOwnerHolds, equalToughnessHolds, noSharedCreatureTypeHolds, sharedCardTypeHolds, sharedCreatureTypeHolds, specsFeasibility, specsFeasible, targetRange, targetsById, type TargetOptions, type AnnouncedX } from '../rules/targets';
import { announceCond, announceQty, type AnnounceEnv } from './announce-cond';
import { filterCtxOutside, filterEnvOutside } from '../rules/filter-env'; // edh-next-134
import { matchesFilter } from '../rules/filter';
import type { GameState } from '../types/state';
import { mustTargetGroups } from '../statics/hooks'; // edh-e-148
import { firstTargetCounterNotes, targetCostNotes, untargetablePermanents, untargetablePlayers } from '../rules/untargetable';

const targetCostField = (xs: { id: ObjectId; why: string }[]): { targetCosts?: { id: ObjectId; why: string }[] } => (xs.length > 0 ? { targetCosts: xs } : {});
const targetCounterField = (xs: { id: ObjectId; why: string }[]): { targetCounters?: { id: ObjectId; why: string }[] } => (xs.length > 0 ? { targetCounters: xs } : {});
const untargetableField = (xs: { id: ObjectId; why: string }[]): { untargetable?: { id: ObjectId; why: string }[] } => (xs.length > 0 ? { untargetable: xs } : {});

export interface AnnouncedTargets {
  /** One list per spec of the effective programs, in order (empty for a spec that was skipped or has no target). */
  targets: StackTargetChoice[][]; // edh-d-83: per-player targets carry `for`
  /** The announced division per spec id (CR 601.2d). */
  division: Record<string, number[]>;
}

/** Conditions of target specs are read before X is announced with X = 0 (CR 107.3b: the announcement that always exists); the announcement re-reads them with the real X. */
const withX = (aenv: AnnounceEnv): AnnounceEnv => (aenv.x === undefined ? { ...aenv, x: 0 } : aenv);

/** Whether a spec is required now (its `onlyIf` holds). A condition that can't be answered is NOT "required"; callers ask `specUnreadable` first and refuse. */
export function specRequired(aenv: AnnounceEnv, spec: TargetSpec): boolean {
  if (!spec.onlyIf) return true;
  return announceCond(withX(aenv), spec.onlyIf) === true;
}

/** The condition of the spec can't be answered here: the spell or ability is refused rather than read as "not required" (fail closed). */
export function specUnreadable(aenv: AnnounceEnv, spec: TargetSpec): boolean {
  return spec.onlyIf !== undefined && announceCond(withX(aenv), spec.onlyIf) === undefined;
}

/** The player who chooses the targets or modes of a spec: the controller unless `chooser` names another player (CR 601.7... 700.2e). */
export function chooserOf(g: Game, controller: PlayerId, ref: PlayerRef | undefined, sourceId: ObjectId, chosen: ReadonlyMap<string, readonly TargetChoice[]>, stackId?: ObjectId, orElse?: 'anOpponent'): PlayerId {
  if (!ref) return controller;
  // edh-next-134 (CR 603.3d, 601.2c, 603.2; Confusion in the Ranks): "its controller chooses target permanent ...": the controller of the object the triggering event is about (the stack
  // object's event, read as the trigger is put on the stack; a spell or an ability with no such event names nobody: no target can be chosen, fail closed)
  // edh-d-87 (CR 601.7a, 603.3d; Bladegriff Prototype): through the same read of the trigger's event, also the event's player ("target ... of that player's choice": the player dealt the damage)
  const eventSubjectController = ref.ref === 'controllerOf' && ref.object.ref === 'event' && ref.object.role === 'subject' && stackId !== undefined;
  const eventPlayer = ref.ref === 'event' && (ref.role === 'recipient' || ref.role === 'player') && stackId !== undefined;
  // edh-h-25 (CR 601.2c, 603.3d, 506.2, 508.5; Erithizon): "target creature of defending player's choice": the defending player of the attack the trigger is about, read through the
  // same environment as the trigger is put on the stack (nobody for a spell or an ability with no such attack: no target can be chosen, fail closed)
  const defendingPlayer = ref.ref === 'defending' && stackId !== undefined;
  let ps = eventSubjectController || eventPlayer || defendingPlayer ? filterEnvOutside(g.s, { controller, sourceId, stackId }).refs(ref)?.players ?? null : announcedPlayers(g.s, ref, controller, sourceId, { chosen });
  // edh-d-87 (CR 601.7a, 800.4a; Bladegriff Prototype, ruling 2020-11-10): the player who must choose has left the game: an opponent of the controller chooses instead (the controller
  // decides which one below when there are several)
  if (eventPlayer && ps !== null) ps = ps.filter((p) => g.s.players.some((x) => x.id === p && !x.hasLost));
  if ((!ps || ps.length === 0) && orElse === 'anOpponent') ps = announcedPlayers(g.s, { ref: 'anOpponent' }, controller, sourceId, { chosen });
  if (!ps || ps.length === 0) throw new IllegalAction('The player who must choose is not available.', ['CR 601.2c']);
  if (ps.length === 1 || g.s.options.multiplayer === undefined) return ps[0]!; // a two-player game as before (D16)
  // M12-2 (m12 design D13): CR 601.7a, "If there is more than one opponent who could make such a choice, the spell's controller decides which of those
  // opponents will make the choice." Asked only with two or more (a multiplayer game); before, the first in turn order was taken silently.
  const pick = g.choose({
    kind: 'chooseOption', player: controller, min: 1, max: 1, cancellable: true, rules: ['CR 601.7a'],
    prompt: 'Choose which of your opponents makes this choice.',
    options: ps.map((id) => ({ id, label: g.player(id).name })),
  });
  return ps.find((p) => p === pick.ids[0]) ?? ps[0]!;
}

const labelOf = (g: Game, t: TargetChoice): string => (t.kind === 'player' ? g.player(t.id).name : g.nameOf(t.id));

/** edh-e-146: the ids of the targets a count names ("the number of black permanents target opponent controls": `{ref:'target', id}` inside the quantity). */
export function namedTargets(c: unknown): string[] {
  const out: string[] = [];
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (v === null || typeof v !== 'object') return;
    const r = v as Record<string, unknown>;
    if (r['ref'] === 'target' && typeof r['id'] === 'string') out.push(r['id']);
    for (const k in r) walk(r[k]);
  };
  walk(c);
  return out;
}

/**
 * FAST5 T69 (CR 601.2c, 107.1b, 107.3c): a spec whose number of targets is a calculated quantity ("up to X target creatures you control get +X/+X ..., where X is
 * the number of colors among permanents you control") has that number read now, as the targets are announced, from the visible board
 * (actions/announce-cond.ts#announceQty); a negative result is 0. The spec is returned unchanged when its counts are numbers, "any" or the announced X.
 * A quantity the announcement can't read never gets here (model/forms.ts#targetSpecForms keeps the ability from being offered).
 */
export function withFixedCounts(aenv: AnnounceEnv, spec: TargetSpec): TargetSpec {
  const computed = (c: Count): c is Quantity => typeof c === 'object' && c.q !== 'X';
  // std-tdm (CR 601.2d, 603.3d): a calculated amount to divide among the targets is fixed as the division is announced, with the targets
  const total = spec.divide !== undefined && computed(spec.divide.total) ? spec.divide.total : null;
  if (!computed(spec.min) && !computed(spec.max) && total === null) return spec;
  const fix = (c: Count): Count => {
    if (!computed(c)) return c;
    // edh-e-146 (CR 601.2c, 608.2h; Reap): a count that names a target of the spell that is not chosen yet can't be read: 0 for now ("up to"), and it is read again, by `announceTargets`, once that target is chosen
    if (namedTargets(c).some((id) => !(aenv.chosen?.has(id) ?? false))) return 0;
    const n = announceQty(typeof c === 'object' && c.q === 'math' ? withX(aenv) : aenv, c); // edh-next-104 (CR 601.2b-c): X is announced before the targets, so "twice X" targets reads it
    if (n === undefined) throw new IllegalAction(`This engine build can't read the number of targets of "${spec.text}" as it is announced.`, ['CR 601.2c', 'CR 107.3c']);
    return Math.max(0, n);
  };
  const fixedTotal = (q: Quantity): number => {
    const n = announceQty(withX(aenv), q); // edh-top-3: a total that reads the announced X ('X' alone never gets here), 0 before one is announced as every X-reading check does
    if (n === undefined) throw new IllegalAction(`This engine build can't read the amount divided among the targets of "${spec.text}" as it is announced.`, ['CR 601.2d', 'CR 107.3']);
    return Math.max(0, n); // CR 107.1b: a calculated amount below 0 is 0
  };
  return { ...spec, min: fix(spec.min), max: fix(spec.max), ...(total !== null ? { divide: { ...spec.divide!, total: fixedTotal(total) } } : {}) };
}

/** `withFixedCounts` for the specs of a program and of its modes. */
export function programWithFixedCounts(aenv: AnnounceEnv, p: EffectProgram): EffectProgram {
  const targets = p.targets.map((sp) => withFixedCounts(aenv, sp));
  const modes = p.modes === undefined ? undefined : { ...p.modes, options: p.modes.options.map((o) => ({ ...o, program: programWithFixedCounts(aenv, o.program) })) };
  return { ...p, targets, ...(modes === undefined ? {} : { modes }) };
}

/**
 * CR 702.47b: a target of a spliced card's text (its id renamed `<id>~splice.<card>.<n>` by actions/cast-splice.ts) belongs to that card's text added to the spell:
 * the question names the card ("Glacial Ray, spliced onto Desperate Ritual"), which is revealed, so the player can tell it from the spell's own target.
 */
function splicedWhat(g: Game, specId: string, what: string): string {
  const m = /~splice\.([^.~]+)\.\d+$/.exec(specId);
  const card = m ? g.s.objects[m[1]! as ObjectId] : undefined;
  if (card === undefined) return what;
  return `${shownName(charsOfObject(g.s, card), card)}, spliced onto ${what}`;
}

/** CR 700.2, 601.2c: with two or more chosen modes that have targets, the question names the mode the target is for (`AnnounceEnv.modeTexts`). */
function modeWhat(aenv: AnnounceEnv, specId: string, what: string, shown: (text: string) => string): string {
  const text = aenv.modeTexts?.get(specId);
  return text === undefined ? what : `${what}, mode "${shown(text).trim().replace(/\.$/, '')}"`;
}

/**
 * The question of a targets decision: how many targets (the decision's own range: "for each player, up to one target ..." takes up to one for each player, CR 115.1,
 * 601.2c) and the rule of the set that says one for each player, opponent, card type or color.
 */
function targetsPrompt(spec: TargetSpec, range: { min: number; max: number }, specMax: number, what: string): string {
  if (spec.perOpponent === true) { // "for each opponent, up to one target ...": the whole decision's range, and the limit for each opponent
    const total = range.min === range.max ? `${range.min}` : `${range.min} to ${range.max}`;
    const noun = range.max === 1 ? 'target' : 'targets';
    if (!Number.isFinite(specMax)) return `Choose ${total} ${noun}, any number for each opponent: ${spec.text} (for ${what}).`;
    return `Choose ${total} ${noun}, ${range.min === range.max ? '' : 'at most '}${specMax === 1 ? 'one' : specMax} for each opponent: ${spec.text} (for ${what}).`;
  }
  const max = Number.isFinite(specMax) ? Math.max(specMax, range.max) : null;
  const count = max !== null && range.min === max ? `${max}` : `${range.min} to ${max ?? 'any number of'}`;
  const each = spec.perPlayer === true ? ' (one for each player)'
    : spec.perQuality === 'color' ? ' (one of each color)' : spec.perCardType === true ? ' (one of each card type)' : '';
  return `Choose ${count} ${max === 1 ? 'target' : 'targets'}${each}: ${spec.text} (for ${what}).`;
}

/**
 * CR 115.1, 601.2c: "up to three target creature cards with total mana value 3 or less": an object whose own value already breaks an upper limit can't be in any
 * legal set, so it is not offered (only when no candidate has a negative value, which could bring a total back under the limit).
 */
function withinGroupLimit(s: GameState, spec: TargetSpec, opts: TargetOptions, x: number): TargetOptions {
  const gl = spec.groupLimit;
  if (gl === undefined || (gl.cmp.op !== '<=' && gl.cmp.op !== '<') || opts.objects.length === 0) return opts;
  if (opts.objects.some((id) => groupStat(s, { kind: 'object', id }, gl.stat) < 0)) return opts;
  return { ...opts, objects: opts.objects.filter((id) => groupLimitHolds(s, spec, [{ kind: 'object', id }], x)) };
}

/** The targets chosen so far for the earlier specs of this announcement (CR 601.2c), with each spec's words, for the decision's `chosenEarlier`; nothing when none. */
function chosenEarlierField(raw: readonly TargetSpec[], chosen: ReadonlyMap<string, readonly TargetChoice[]>, shown: (text: string) => string): { chosenEarlier?: { text: string; targets: TargetChoice[] }[] } {
  const earlier = [...chosen].filter(([, ts]) => ts.length > 0).map(([id, ts]) => ({ text: shown(raw.find((r) => r.id === id)?.text ?? 'target'), targets: [...ts] }));
  return earlier.length > 0 ? { chosenEarlier: earlier } : {};
}

/** Is `t` an object of the filters a flash permission's set of targets must include (AnnounceEnv.targetsMustInclude)? */
function mustIncludeHit(s: GameState, aenv: AnnounceEnv, t: TargetChoice): boolean {
  const o = t.kind === 'object' ? s.objects[t.id] : undefined;
  if (o === undefined) return false;
  const fctx = filterCtxOutside(s, { controller: aenv.player, sourceId: aenv.sourceId });
  return aenv.targetsMustInclude!.some((f) => matchesFilter(s, o, f, fctx));
}

/** Does `ref` (the player of a spec, its chooser) name the targets of the spec `id`? */
function refersTo(ref: PlayerPred | undefined, id: string): boolean {
  if (ref === undefined || typeof ref === 'string') return false;
  if (ref.ref === 'target') return ref.id === id;
  return (ref.ref === 'controllerOf' || ref.ref === 'ownerOf') && ref.object.ref === 'target' && ref.object.id === id;
}

/** Does `later` depend on what `spec` chooses ("another target", "target player who controls it")? Only those specs can make an earlier choice a dead end. */
const dependsOn = (later: TargetSpec, id: string): boolean => (later.distinctFrom?.includes(id) ?? false) || refersTo(later.players?.who, id) || refersTo(later.chooser, id) || refersTo(later.filter?.controller, id) /* edh-c-85: and a controller named through an earlier target (Mutiny) */ || readsTarget(later, id);

/** CR 601.2c, 115.1: does the spec read the target `id` anywhere (`{ref:'target', id}`: its owner, a power or mana value compared with it, a quality it shares)? */
function readsTarget(later: TargetSpec, id: string): boolean {
  if (later.id === id) return false;
  for (const m of JSON.stringify(later).matchAll(/"ref":"target","id":"([^"]+)"|"id":"([^"]+)","ref":"target"/g)) if ((m[1] ?? m[2]) === id) return true;
  return false;
}

/**
 * CR 601.2c: choose targets for every spec of the effective programs. See the file comment. `aenv.x` is the announced X (0 when there is none).
 * Returns the targets and the announced division.
 */
/** No set of targets leaves the total cost of a spell cast during a resolution payable (CR 601.2c, 601.2f-h): the spell can't be cast (actions/cast.ts reverses it). */
export class NoPayableTargets extends IllegalAction {}

export function announceTargets(g: Game, player: PlayerId, programs: EffectProgram[], sourceId: ObjectId, stackId: ObjectId, what: string, aenv: AnnounceEnv): AnnouncedTargets {
  // the target text as the player reads it: the card's name for "~" (the decision's targetText keeps the card's own text)
  const src = g.s.objects[sourceId] ?? g.s.lki[sourceId]?.object;
  const selfName = src !== undefined ? shownName(charsOfObject(g.s, src), src) : 'this';
  const shown = (text: string): string => withName(text, selfName);
  const raw = programs.flatMap((p) => p.targets);
  const specs = raw.map((sp) => withFixedCounts(aenv, sp));
  // edh-e-146 (CR 601.2c, 608.2h; Reap): a spec whose count names another target is chosen after the targets it names, and its count is read then
  const dependent = raw.map((sp) => [...namedTargets(sp.min), ...namedTargets(sp.max)].filter((id) => id !== sp.id));
  const order: number[] = [];
  const todo = raw.map((_, i) => i);
  while (todo.length > 0) {
    const k = todo.findIndex((i) => dependent[i]!.every((id) => !todo.some((j) => raw[j]!.id === id)));
    order.push(...todo.splice(k < 0 ? 0 : k, 1)); // (a cycle can't be satisfied: take the next in order)
  }
  const placed: StackTargetChoice[][] = raw.map(() => []);
  const x = aenv.x ?? 0;
  // edh-d-97 (CR 107.3f, 603.3d; Relentless Dead): a triggered ability whose X its controller chooses as it resolves ("you may pay {X}. If you do, return another target Zombie creature
  // card with mana value X") has no X yet as its targets are chosen: a comparison with X is relaxed (`'unannounced'`), so any card that some X allows can be chosen
  const xs: AnnouncedX | undefined = aenv.xOnResolution === true ? 'unannounced' : aenv.x; // the filters read the announced X (rules/targets.ts#AnnouncedX); a caller without one reads X as the resolution will
  const chosen = new Map<string, TargetChoice[]>();
  const out: AnnouncedTargets = { targets: [], division: {} };
  const required = (r: TargetSpec): boolean => specRequired(aenv, r);
  // AF1 review (CR 601.2c, 603.3d, 115.3): when a later spec depends on an earlier one ("another target"), each candidate can be legal alone while no legal
  // SET of targets exists (two target creatures, then another target creature, with two creatures). That is "no legal choice", found before anyone is asked:
  // a spell is not offered then (actions/announce.ts#programsDenial), and a triggered ability is removed (triggers/stack.ts), never asked a question every
  // answer to which is rejected.
  if (specs.some((sp, i) => specs.slice(i + 1).some((r) => dependsOn(r, sp.id))) && specsFeasibility(g.s, specs, required, player, sourceId, stackId, xs) === 'no') {
    // a required target with no candidate at all is the reason, whatever the later targets would have to differ from (CR 601.2c, 603.3d)
    const empty = specs.find((sp) => required(sp) && !specs.some((o) => o !== sp && dependsOn(sp, o.id)) && specsFeasibility(g.s, [sp], required, player, sourceId, stackId, xs) === 'no');
    if (empty !== undefined) throw new IllegalAction(`There is no legal target for "${shown(empty.text)}", so ${what} can't be put on the stack.`, ['CR 601.2c', 'CR 115.1']);
    throw new IllegalAction(`There is no legal set of targets for ${what} (each "another target" must differ), so it can't be put on the stack.`, ['CR 601.2c', 'CR 115.3']);
  }
  /**
   * An answer broke a rule of the whole set (`groupLimit`, or no legal completion): it is rejected and asked again (`IllegalAnswer`, CR 601.2c, 734) only when
   * a legal answer to this same decision provably exists; otherwise there is no legal choice (an `IllegalAction`: a triggered ability is removed, CR 603.3d),
   * so a non-cancellable decision can never re-ask forever (the leaf cap of the search, a limit it can't settle).
   */
  const reject = (spec: TargetSpec, rest: readonly TargetSpec[], before: ReadonlyMap<string, readonly TargetChoice[]>, message: string, rules: string[]): never => {
    const f = specsFeasibility(g.s, [spec, ...rest], required, player, sourceId, stackId, xs, before);
    if (f === 'yes') throw new IllegalAnswer(message, rules);
    throw new IllegalAction(`${message} No legal set of targets for ${what} ${f === 'no' ? 'exists' : 'could be found (the search gave up)'}.`, rules);
  };
  for (const [pos, i] of order.entries()) {
    const spec = dependent[i]!.length > 0 ? withFixedCounts({ ...aenv, chosen }, raw[i]!) : specs[i]!;
    if (specUnreadable(aenv, spec)) throw new IllegalAction(`This engine build can't read the condition under which "${shown(spec.text)}" is a target of ${what}.`, ['CR 601.2c', 'CR 700.2c']);
    if (!specRequired(aenv, spec)) { chosen.set(spec.id, []); continue; }
    const rest = order.slice(pos + 1).map((j) => specs[j]!);
    let opts = candidatesFor(g.s, spec, player, sourceId, stackId, chosen, xs);
    if (rest.some((r) => dependsOn(r, spec.id))) opts = offerable(g, opts, spec, rest, aenv, player, sourceId, stackId, chosen, xs);
    opts = withinGroupLimit(g.s, spec, opts, x);
    // CR 601.3b, 601.2c: the set must include an object the flash permission names: the last target, when it is a single one and none chosen before is such an object, is one
    if (aenv.targetsMustInclude !== undefined && rest.length === 0 && evalCount(spec.max, { x }) === 1 && ![...chosen.values()].flat().some((t) => mustIncludeHit(g.s, aenv, t))) {
      opts = { objects: opts.objects.filter((id) => mustIncludeHit(g.s, aenv, { kind: 'object', id })), players: [] };
    }
    let range = targetRange(g.s, spec, opts, x);
    if (!range) throw new IllegalAction(`There is no legal target for "${shown(spec.text)}", so ${what} can't be put on the stack.`, ['CR 601.2c', 'CR 115.1']);
    if (range.max === 0) { chosen.set(spec.id, []); continue; }
    // edh-next-146 (CR 601.7, 601.7a; Arena): "target creature of an opponent's choice they control": the opponent who chooses is one who controls a candidate (the controller decides
    // which when several could), and they choose among the objects they control
    let chooser: PlayerId;
    if (spec.chooserControls === true) {
      const able = [...new Set(opts.objects.map((id) => controllerOf(g.s, id)))].filter((p) => p !== player);
      const named = announcedPlayers(g.s, spec.chooser ?? { ref: 'you' }, player, sourceId, { chosen }) ?? [];
      const eligible = named.filter((p) => able.includes(p));
      if (eligible.length === 0) throw new IllegalAction(`There is no legal target for "${shown(spec.text)}", so ${what} can't be put on the stack.`, ['CR 601.2c', 'CR 601.7a']);
      chooser = eligible.length === 1 ? eligible[0]! : g.choose({
        kind: 'chooseOption', player, min: 1, max: 1, cancellable: true, rules: ['CR 601.7a'], prompt: 'Choose which of your opponents makes this choice.',
        options: eligible.map((id) => ({ id, label: g.player(id).name })),
      }).ids[0]! as PlayerId;
      opts = { objects: opts.objects.filter((id) => controllerOf(g.s, id) === chooser), players: [] };
      range = targetRange(g.s, spec, opts, x)!;
    } else chooser = chooserOf(g, player, spec.chooser, sourceId, chosen, stackId, spec.chooserElse);
    if (spec.sameOwner === true) {
      // FAST3 T14 ("from a single graveyard", CR 115.1, 601.2c): whose cards are chosen first, among the owners with enough candidates, so every answer to the
      // targets decision keeps the restriction (no answer has to be rejected)
      const owned = sameOwnerOptions(g, opts, range.min);
      if (owned.length === 0) throw new IllegalAction(`There is no legal set of targets for "${shown(spec.text)}", so ${what} can't be put on the stack.`, ['CR 601.2c', 'CR 115.1']);
      let owner = owned[0]!.owner;
      if (owned.length > 1) {
        const pick = g.choose({
          kind: 'chooseOption', player: chooser, prompt: `Choose whose cards to target: ${shown(spec.text)} (for ${what}).`,
          options: owned.map((o) => ({ id: o.owner, label: `${g.player(o.owner).name}'s cards` })), min: 1, max: 1, cancellable: chooser === player,
          rules: ['CR 601.2c', 'CR 115.1'],
        });
        const id = pick.ids[0];
        owner = owned.find((o) => o.owner === id)?.owner ?? owner;
      }
      opts = { objects: opts.objects.filter((id) => g.s.objects[id]?.owner === owner), players: [] };
      range = targetRange(g.s, spec, opts, x)!;
    }
    // CR 601.2f, 601.2h, 608.2g: a spell cast during a resolution (its decisions can't be cancelled) is offered only targets that leave its total cost payable,
    // judged over the whole set of candidates: a candidate is offered when some payable set of the fewest targets the spec takes includes it (it with the cheapest
    // others), and the most targets offered is the size of the largest payable set built from the cheapest candidates up. No payable set: the spell can't be cast.
    // The answer is checked again below.
    let pool: TargetChoice[] = [...opts.objects.map((id): TargetChoice => ({ kind: 'object', id })), ...opts.players.map((id): TargetChoice => ({ kind: 'player', id }))];
    if (aenv.targetsPayable !== undefined && range.max > 0 && spec.random !== true) {
      const withSet = (t: readonly TargetChoice[]): TargetChoice[][] => placed.map((p, j) => (j === i ? [...t] : p));
      const payableSet = (t: readonly TargetChoice[]): boolean => aenv.targetsPayable!(withSet(t));
      const cost = (t: TargetChoice): number => (aenv.targetsCost !== undefined ? aenv.targetsCost(withSet([t])) : 0);
      const costs = new Map(pool.map((t) => [t, cost(t)] as const));
      const cheapest = [...pool].sort((a, b) => costs.get(a)! - costs.get(b)!); // stable: equal costs keep the list order
      const need = Math.max(1, range.min);
      const offered = pool.filter((t) => payableSet([t, ...cheapest.filter((o) => o !== t).slice(0, need - 1)]));
      // "up to" (no fewest): with no candidate payable, choosing none is the payable choice
      if (offered.length === 0 && range.min === 0) { chosen.set(spec.id, []); continue; }
      if (offered.length < need) {
        throw new NoPayableTargets(`There is no set of targets for "${shown(spec.text)}" with which the total cost of ${what} can be paid, so it can't be cast.`, ['CR 601.2c', 'CR 601.2f', 'CR 601.2h']);
      }
      if (offered.length < pool.length) {
        const keep = new Set(offered.map((t) => `${t.kind}:${t.id}`));
        const narrowed = { objects: opts.objects.filter((id) => keep.has(`object:${id}`)), players: opts.players.filter((id) => keep.has(`player:${id}`)) };
        const r = targetRange(g.s, spec, narrowed, x);
        if (r !== null) { opts = narrowed; range = r; pool = offered; }
      }
      if (range.max > range.min) {
        const set: TargetChoice[] = [];
        for (const t of cheapest) {
          if (set.length >= range.max) break;
          if (pool.includes(t) && payableSet([...set, t])) set.push(t);
        }
        range = { ...range, max: Math.max(range.min, set.length) };
      }
    }
    const specMax = evalCount(spec.max, { x });
    // CR 601.2b-c: the value of X is announced before the targets are chosen: "X target artifacts" reads "2 target artifacts"
    const shownSpec = { ...spec, text: shown(typeof spec.max === 'number' && typeof spec.min === 'number' ? spec.text : spec.text.replace(/\b[xX](?= (?:other |another )?target\b)/g, String(x))) };
    // p2-damage-2 (CR 601.2c, 603.3d): "chosen at random": nobody chooses; the game's random generator picks as many as the spec takes among the legal candidates
    // (design 8.8 rule 2), and the rules of the set below still hold
    if (spec.random === true) noteRandom(g, chooser);
    const ans = spec.random === true ? { targets: randomTargets(g, opts, range.max) } : g.choose({
      kind: 'chooseTargets',
      player: chooser,
      prompt: targetsPrompt(shownSpec, range, specMax, modeWhat(aenv, spec.id, splicedWhat(g, spec.id, what), shown)),
      targetText: spec.text,
      objects: opts.objects,
      players: opts.players,
      min: range.min,
      max: range.max,
      cancellable: chooser === player,
      rules: ['CR 601.2c', 'CR 115.1', ...(chooser === player ? [] : ['CR 601.7'])],
      ...untargetableField([...untargetablePermanents(g.s, spec, player, sourceId, stackId, chosen), ...untargetablePlayers(g.s, spec, player, sourceId)]),
      ...chosenEarlierField(raw, chosen, shown),
      ...targetCostField(targetCostNotes(g.s, opts.objects, player, stackId, what)),
      ...targetCounterField(firstTargetCounterNotes(g.s, opts.objects, stackId, what)),
    });
    const picked = ans.targets;
    const before = new Map(chosen);
    if (!sameOwnerHolds(g.s, spec, picked)) {
      reject(spec, rest, before, `The targets of "${shown(spec.text)}" must all be cards of one player.`, ['CR 115.1', 'CR 601.2c']);
    }
    if (!differentNamesHold(g.s, spec, picked)) {
      reject(spec, rest, before, `The targets of "${shown(spec.text)}" must all have different names.`, ['CR 201.2', 'CR 115.1', 'CR 601.2c']);
    }
    if (!differentManaValuesHold(g.s, spec, picked)) { // edh-top-3: "any number of target creature cards that each have a different mana value X or less"
      reject(spec, rest, before, `The targets of "${shown(spec.text)}" must all have different mana values.`, ['CR 202.3', 'CR 115.1', 'CR 601.2c']);
    }
    // FAST5 T66 (CR 115.1, 601.2c): "for each opponent, ... up to one target ... that player controls" and "two target nonland permanents that share a card type"
    if (!perOpponentHolds(g.s, spec, picked)) {
      reject(spec, rest, before, spec.perPlayer === true ? `The targets of "${shown(spec.text)}" must be controlled by different players (one for each player).` : `The targets of "${shown(spec.text)}" must be controlled by different opponents (one for each opponent).`, ['CR 115.1', 'CR 601.2c']);
    }
    if (!sharedCardTypeHolds(g.s, spec, picked)) {
      reject(spec, rest, before, `The targets of "${shown(spec.text)}" must share a card type.`, ['CR 205.2a', 'CR 115.1', 'CR 601.2c']);
    }
    if (!sharedCreatureTypeHolds(g.s, spec, picked)) { // CLOUD std-ecl: "two target creature cards that share a creature type"
      reject(spec, rest, before, `The targets of "${shown(spec.text)}" must share a creature type.`, ['CR 205.3m', 'CR 702.73a', 'CR 115.1', 'CR 601.2c']);
    }
    if (!noSharedCreatureTypeHolds(g.s, spec, picked)) { // edh-j-13: "two target creatures that share no creature types" (Rivals' Duel)
      reject(spec, rest, before, `The targets of "${shown(spec.text)}" must share no creature type.`, ['CR 205.3m', 'CR 702.73a', 'CR 115.1', 'CR 601.2c']);
    }
    if (!equalToughnessHolds(g.s, spec, picked)) { // edh-next-126: "any number of target creatures with equal toughness" (V.A.T.S.)
      reject(spec, rest, before, `The targets of "${shown(spec.text)}" must all have the same toughness.`, ['CR 208.1', 'CR 115.1', 'CR 601.2c']);
    }
    // CLOUD std-tmt (CR 115.1, 601.2c): "two target creatures controlled by different players"
    if (!differentControllersHold(g.s, spec, picked)) {
      reject(spec, rest, before, `The targets of "${shown(spec.text)}" must be controlled by different players.`, ['CR 115.1', 'CR 601.2c']);
    }
    // std-cardcopy-7 (CR 115.1, 601.2c, 205.2a): "up to one target nonland card of each card type"
    if (!perCardTypeHolds(g.s, spec, picked, aenv.x ?? 0)) {
      reject(spec, rest, before, `The targets of "${shown(spec.text)}" must be one of each ${spec.perQuality === 'color' ? 'color' : 'card type'}.`, ['CR 115.1', 'CR 601.2c', spec.perQuality === 'color' ? 'CR 105.1' : 'CR 205.2a']);
    }
    // std-rx30 (CR 115.1, 601.2c): "two target creatures controlled by the same opponent"
    if (!sameControllerHolds(g.s, spec, picked)) {
      reject(spec, rest, before, `The targets of "${shown(spec.text)}" must be controlled by the same player.`, ['CR 115.1', 'CR 601.2c']);
    }
    // CR 601.2f, 601.2h, 608.2g: the targets chosen must leave the total cost payable when the set offered first would (a cost that reads which objects are targeted)
    if (aenv.targetsPayable !== undefined) {
      const payableWith = (t: readonly TargetChoice[]): boolean => aenv.targetsPayable!(placed.map((p, j) => (j === i ? t : p)));
      if (spec.random !== true && !payableWith(picked)) throw new IllegalAnswer(`You can't pay the total cost of ${what} with those targets; choose fewer or other targets.`, ['CR 601.2f', 'CR 601.2h']);
    }
    // CR 601.2f, 601.2h: an ordinary cast whose total cost grows with its targets: an answer with which the cost can't be paid even with no further target is refused now,
    // naming the cost, rather than at a later answer that can't change it
    if (aenv.targetsCostDenial !== undefined && spec.random !== true && chooser === player && picked.length > 0) {
      const why = aenv.targetsCostDenial(placed.map((p, j) => (j === i ? picked : p)));
      if (why !== null) {
        const names = picked.map((t) => (t.kind === 'object' ? g.nameOf(t.id) : g.player(t.id).name)).join(', ');
        throw new IllegalAnswer(`With ${names} targeted, the total cost of ${what} can't be paid. ${why} Choose fewer or other targets.`, ['CR 601.2f', 'CR 601.2h']);
      }
    }
    if (!groupLimitHolds(g.s, spec, picked, x)) {
      reject(spec, rest, before, `Those targets break the limit of "${shown(spec.text)}" (${spec.groupLimit!.stat} ${spec.groupLimit!.cmp.op} ${evalCount(spec.groupLimit!.cmp.value, { x })} in total).`, ['CR 115.1', 'CR 601.2c']);
    }
    // edh-d-83 (CR 115.1, 601.2c, 608.2b): each object of a per-player spec remembers the player it was chosen for (TargetChoice.for)
    // edh-next-146 review (CR 601.7a, 608.2b; Evangelize ruling 2006-09-25): a target "of an opponent's choice they control" remembers the opponent who chose it; it is an illegal
    // target as the ability resolves once that opponent no longer controls it (effects/ctx.ts#checkAll)
    // edh-e-148 (CR 601.2c, 602.2b, 115.1; Standard Bearer, Coalition Flag, Coalition Honor Guard; ruling 2004-10-04): "must choose at least one Flagbearer on the battlefield if able" while choosing the
    // targets of a spell cast or an ability activated: when none of the targets chosen so far is one, and this target word could take one but no later one can, this one must
    if (aenv.mustTarget === true) {
      const later = rest.flatMap((r) => (specRequired(aenv, r) ? candidatesFor(g.s, r, player, sourceId, stackId, chosen, xs).objects : []));
      const have = new Set([...[...chosen.values()].flat(), ...picked].filter((t) => t.kind === 'object').map((t) => t.id));
      for (const group of mustTargetGroups(g.s, player, opts.objects)) {
        if (group.some((id) => have.has(id)) || group.some((id) => later.includes(id))) continue;
        // review (edh-e-148): "if able" - only when some legal set of this target word includes a member of the group (a set rule such as "controlled by the same player" can rule every one out)
        const setHolds = (set: readonly TargetChoice[]): boolean => sameOwnerHolds(g.s, spec, set) && differentNamesHold(g.s, spec, set) && differentManaValuesHold(g.s, spec, set) && perOpponentHolds(g.s, spec, set)
          && sharedCardTypeHolds(g.s, spec, set) && sharedCreatureTypeHolds(g.s, spec, set) && equalToughnessHolds(g.s, spec, set) && noSharedCreatureTypeHolds(g.s, spec, set) && differentControllersHold(g.s, spec, set) && sameControllerHolds(g.s, spec, set)
          && groupLimitHolds(g.s, spec, set, x) && perCardTypeHolds(g.s, spec, set, aenv.x ?? 0);
        const ableSets = group.some((m) => {
          const objs = picked.filter((t) => t.kind === 'object');
          const variants: TargetChoice[][] = [[{ kind: 'object', id: m }], ...objs.map((_, k) => picked.map((t, j) => (j === k ? ({ kind: 'object', id: m } as TargetChoice) : t))), ...(picked.length < range.max ? [[...picked, { kind: 'object', id: m } as TargetChoice]] : [])];
          return variants.some((v) => v.length >= range.min && v.length <= range.max && new Set(v.map((t) => `${t.kind}:${t.id}`)).size === v.length && setHolds(v));
        });
        if (!ableSets) continue;
        reject(spec, rest, before, `While you are choosing targets, you must choose at least one of ${group.map((id) => g.nameOf(id)).join(', ')} if able.`, ['CR 601.2c', 'CR 602.2b', 'CR 115.1']);
      }
    }
    const stamped = spec.perPlayer === true || spec.perOpponent === true ? picked.map((t): StackTargetChoice => (t.kind === 'object' ? { kind: 'object', id: t.id, for: perPlayerKey(g.s, spec, t.id) } : t))
      : spec.chooserControls === true ? picked.map((t): StackTargetChoice => (t.kind === 'object' ? { kind: 'object', id: t.id, for: chooser } : t)) : picked;
    chosen.set(spec.id, stamped);
    placed[i] = stamped;
    // A later spec that has to differ from this one (CR 115.3) must still be able to find its targets (a set of several targets is checked here; single candidates were filtered above).
    if (rest.some((r) => dependsOn(r, spec.id)) && !specsFeasible(g.s, rest, required, player, sourceId, stackId, xs, chosen)) {
      reject(spec, rest, before, `With those targets there is no legal way to choose the rest of the targets of ${what} (each "another target" must differ).`, ['CR 115.3', 'CR 601.2c']);
    }
    if (spec.divide && picked.length > 0) out.division[spec.id] = announceDivision(g, player, spec, picked, what, x);
  }
  out.targets = placed;
  return out;
}

/** FAST3 T14: the owners of a `sameOwner` spec's candidate objects that own at least `min` of them, in the order the candidates come. */
function sameOwnerOptions(g: Game, opts: TargetOptions, min: number): { owner: PlayerId; count: number }[] {
  const out: { owner: PlayerId; count: number }[] = [];
  for (const id of opts.objects) {
    const owner = g.s.objects[id]?.owner;
    if (owner === undefined) continue;
    const e = out.find((o) => o.owner === owner);
    if (e) e.count++;
    else out.push({ owner, count: 1 });
  }
  return out.filter((o) => o.count >= Math.max(1, min));
}

/** The candidates of `spec` that leave the later specs satisfiable when chosen alone (CR 601.2c): a target that can never be completed is not offered. */
function offerable(
  g: Game, opts: TargetOptions, spec: TargetSpec, rest: readonly TargetSpec[], aenv: AnnounceEnv, player: PlayerId, sourceId: ObjectId, stackId: ObjectId,
  chosen: ReadonlyMap<string, readonly TargetChoice[]>, x: AnnouncedX | undefined,
): TargetOptions {
  const completes = (t: TargetChoice): boolean => specsFeasible(g.s, rest, (r) => specRequired(aenv, r), player, sourceId, stackId, x, new Map([...chosen, [spec.id, [t]]]));
  return {
    objects: opts.objects.filter((id) => completes({ kind: 'object', id })),
    players: opts.players.filter((id) => completes({ kind: 'player', id })),
  };
}

/**
 * The same, for callers that announce with just the value of X (triggered abilities, CR 603.3d: "the same functions" as a spell): returns one list of chosen targets
 * per spec. It can't carry a division (CR 601.2d), so a spec with `divide` is refused loudly here; use `announceTargets`, which returns it.
 * With an `AnnounceEnv` it is `announceTargets`.
 */
export function chooseTargets(g: Game, player: PlayerId, programs: EffectProgram[], sourceId: ObjectId, stackId: ObjectId, what: string, x: number): TargetChoice[][];
export function chooseTargets(g: Game, player: PlayerId, programs: EffectProgram[], sourceId: ObjectId, stackId: ObjectId, what: string, aenv: AnnounceEnv): AnnouncedTargets;
export function chooseTargets(g: Game, player: PlayerId, programs: EffectProgram[], sourceId: ObjectId, stackId: ObjectId, what: string, xOrEnv: number | AnnounceEnv): TargetChoice[][] | AnnouncedTargets {
  if (typeof xOrEnv !== 'number') return announceTargets(g, player, programs, sourceId, stackId, what, xOrEnv);
  if (programs.some((p) => p.targets.some((sp) => sp.divide))) {
    throw new Error('chooseTargets(..., x) returns only the targets and would lose the division of CR 601.2d; call announceTargets, which returns the division too');
  }
  return announceTargets(g, player, programs, sourceId, stackId, what, { s: g.s, player, sourceId, costsPaid: {}, x: xOrEnv }).targets;
}

/** CR 601.2d: announce how damage or counters are divided among the targets of `spec`; each target gets at least one. */
function announceDivision(g: Game, player: PlayerId, spec: TargetSpec, picked: readonly TargetChoice[], what: string, x: number): number[] {
  const total = evalCount(spec.divide!.total, { x });
  const upTo = spec.divide!.upTo === true; // edh-perms-22: "distribute up to that many" asks even for one target (any amount from 1 to the total)
  if (picked.length === 1 && !upTo) return [total];
  const ans = g.choose({
    kind: 'chooseDivision',
    player,
    prompt: `Divide ${upTo ? 'up to ' : ''}${total} ${spec.divide!.what} among ${picked.map((t) => labelOf(g, t)).join(', ')} for ${what}; each gets at least 1.`,
    what: spec.divide!.what,
    total,
    ...(upTo ? { upTo: true as const } : {}),
    targets: picked.map((t) => ({ id: t.id, label: labelOf(g, t) })),
    cancellable: true,
    rules: ['CR 601.2d'],
  });
  return ans.amounts;
}

/**
 * The text of chosen targets for the log (targets are public, CR 601.2c, 115.1): a permanent or spell is followed by " (Bob's)" when another player
 * controls an object of the same name in that zone too, and always in a game of three or more players, so the log says whose it is.
 */
export function describeTargets(g: Game, targets: TargetChoice[][], division?: Record<string, number[]>, specs?: readonly TargetSpec[]): string {
  const names = targets.flatMap((group, i) => {
    const spec = specs?.[i];
    const shares = spec?.divide !== undefined ? division?.[spec.id] : undefined;
    return group.map((t, j) => labelOf(g, t) + (t.kind === 'object' ? whoseTarget(g, t.id) : '') + (shares?.length === group.length ? ` (${shareWords(shares[j]!, spec!.divide!.what)})` : ''));
  });
  return names.length ? ` targeting ${names.join(', ')}` : '';
}

/** The share of a division announced for one target (CR 601.2d: the division is announced with the targets, so all players know it): "2 damage", "1 counter". */
function shareWords(n: number, what: 'damage' | 'counters' | 'other'): string {
  return what === 'damage' ? `${n} damage` : what === 'counters' ? `${n} counter${n === 1 ? '' : 's'}` : String(n);
}

/**
 * CR 603.2, 601.2i: an object or player becomes the target of a spell or ability once it is put on the stack with it. Emitted once per distinct target (an
 * object chosen by two instances of the word "target" becomes a target once for the triggers that look for it).
 */
export function emitBecameTarget(g: Game, stackId: ObjectId, controller: PlayerId, targets: readonly (readonly TargetChoice[])[]): void {
  const seen = new Set<string>();
  for (const t of targets.flat()) {
    if (seen.has(`${t.kind}:${t.id}`)) continue;
    seen.add(`${t.kind}:${t.id}`);
    g.emit({ type: 'becameTarget', objectId: t.id, byStackId: stackId, byController: controller });
  }
  if (seen.size > 0) g.emit({ type: 'targetsChosen', player: controller, stackId }); // edh-n-37 (CR 601.2c, 603.3d): the controller chose the targets
}

export { targetsById };

/** p2-damage-2 (CR 601.2c, 603.3d): `n` different candidates of a spec "chosen at random", picked with the game's random generator (design 8.8 rule 2). */
function randomTargets(g: Game, opts: TargetOptions, n: number): TargetChoice[] {
  const left: TargetChoice[] = [...opts.objects.map((id) => ({ kind: 'object' as const, id })), ...opts.players.map((id) => ({ kind: 'player' as const, id }))];
  const out: TargetChoice[] = [];
  for (let i = 0; i < n && left.length > 0; i++) out.push(left.splice(randomIndex(g, left.length), 1)[0]!);
  if (out.length > 0) g.log(`Chosen at random: ${out.map((t) => (t.kind === 'object' ? g.nameOf(t.id) : g.player(t.id).name)).join(', ')}.`, { rules: ['CR 601.2c'], level: 'action' });
  return out;
}
