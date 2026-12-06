/**
 * Destroying permanents (CR 701.8) and regeneration shields (CR 701.19). Destruction comes only from effects that say "destroy" and from the
 * state-based actions for lethal damage and deathtouch (CR 701.8b); putting a permanent into a graveyard any other way (sacrifice, toughness 0,
 * legend rule) is not destruction, so neither indestructible nor regeneration applies to it.
 *
 * Transition T1 (design 4.5, WP11): a regeneration shield is a typed `ContinuousEffectRec` holding a shielded replacement effect (CR 614.8, 701.19a):
 * `{s:'replace', replaces:{ev:'action', verb:'destroy', object:{is:{ref:'fixed', objects:[handle]}}}, body:{b:'regeneration'}, shield:{uses:1}}` with the
 * duration `{d:'endOfTurn'}`. `destroy()` keeps owning indestructible and regeneration (design 8.5): the same code serves destruction by an effect (through the
 * proposal pipeline, effects/propose.ts) and by a state-based action.
 */
import type { ObjectFilter, ReplacementDef } from '../types/ability';
import type { ObjectId, PlayerId } from '../types/ids';
import { type ContinuousEffectRec, type GameState } from '../types/state';
import { EngineBug, type Game } from '../core/game';
import { moveObject } from '../core/zones';
import { charsOfObject, controllerOf, hasKeyword } from './characteristics';
import type { GameObject } from '../types/state';
import { removeFromCombat } from './combat-state';
import { matchesFilter } from './filter';
import { filterCtxOutside } from './filter-env';
import { cantDo } from './cant';
import { turnUpMasked } from './face-down'; // edh-j-675
import { whoseTarget } from './whose';

/** The replacement body of a regeneration shield (capability `body:regeneration`). Milestone 4's legacy `effect.kind` record is gone (T1). */
export const REGENERATION_SHIELD = 'regeneration';

/** "Regenerate [permanent]" as the effect of a resolving spell or ability: create a shield that lasts until end of turn (CR 701.19a, 701.19c). */
export function addRegenerationShield(g: Game, id: ObjectId, sourceId?: ObjectId, rider?: NonNullable<ContinuousEffectRec['regenRider']>): void {
  const o = g.obj(id);
  const src = sourceId ? g.maybeObj(sourceId) ?? g.s.lki[sourceId]?.object : undefined;
  const rec: ContinuousEffectRec = {
    id: g.newEffectId(),
    source: src ? { id: src.id, zone: src.zone } : null,
    sourceName: g.nameOf(src ? src.id : id),
    controller: src?.controller ?? o.controller,
    timestamp: g.newTimestamp(),
    startedTurn: g.s.turn.number,
    duration: { d: 'endOfTurn' },
    effect: {
      s: 'replace',
      replaces: { ev: 'action', verb: 'destroy', object: { is: { ref: 'fixed', objects: [{ id, zone: o.zone }] } } },
      body: { b: 'regeneration' },
      shield: { uses: 1 },
    },
    usesLeft: 1,
    ...(rider !== undefined ? { regenRider: rider } : {}), // edhe145 (CR 701.19a, 603.7): "When it regenerates this way, ..."
  };
  g.s.continuousEffects.push(rec);
  g.log(`${g.nameOf(id)} gets a regeneration shield until end of turn.`, { rules: ['CR 701.19a'], level: 'info' });
}


/** Is the shield still in force? `whileSource` durations end with the source (CR 611.2b); the others are removed by the turn structure (CR 514.2). */
function shieldAlive(s: GameState, rec: ContinuousEffectRec): boolean {
  if (rec.duration.d !== 'whileSource') return true;
  const src = rec.source ? s.objects[rec.source.id] : undefined;
  return src !== undefined && src.zone === rec.source!.zone;
}

/** Does this shield's "would be destroyed" pattern cover the permanent? Every field is evaluated or the shield does not apply (design 3.3: never approximately). */
function shieldCovers(s: GameState, rec: ContinuousEffectRec, def: ReplacementDef, id: ObjectId): boolean {
  const p = def.replaces;
  if (p.ev !== 'action' || p.verb !== 'destroy' || p.actor !== undefined) return false;
  const o = s.objects[id];
  if (!o) return false;
  const f: ObjectFilter = p.object ?? {};
  // A shield made by a resolved effect holds a `{ref:'fixed'}` set (CR 611.2c); references are read through WP30's environment outside a resolution.
  return matchesFilter(s, o, f, filterCtxOutside(s, { controller: rec.controller, ...(rec.source ? { sourceId: rec.source.id } : {}) }));
}

/** edh-c-45 (CR 616.1, 701.19a-b): does a regeneration shield OR a static regeneration cover the permanent? The replacement effects that ask which applies first (shield counters, umbra armor) offer it. */
export function regenerationAvailable(s: GameState, id: ObjectId): boolean {
  return regenerationShieldIndex(s, id) >= 0 || staticRegenerationCovers(s, id);
}

/**
 * Indexes in `continuousEffects` of every regeneration shield that covers the permanent, oldest first, those without a rider ahead of those with one (CR 701.19a).
 * edh-e-146 (CR 616.1, 701.19a): with several, the permanent's controller chooses which one is used (`destroy`, below); a shield that carries a triggered ability ("When it regenerates
 * this way, ...", edhe145, Debt of Loyalty) triggers only when it is the one used (Debt of Loyalty ruling 2008-04-01).
 */
export function regenerationShieldIndexes(s: GameState, id: ObjectId): number[] {
  const covers = (e: ContinuousEffectRec): boolean => {
    if (e.effect.s !== 'replace') return false;
    const def = e.effect;
    return def.body.b === 'regeneration' && def.shield !== undefined && def.condition === undefined && shieldAlive(s, e) && shieldCovers(s, e, def, id);
  };
  const all = s.continuousEffects.flatMap((e, i) => (covers(e) ? [i] : []));
  return [...all.filter((i) => s.continuousEffects[i]!.regenRider === undefined), ...all.filter((i) => s.continuousEffects[i]!.regenRider !== undefined)];
}

/** The shield index `regenerationAvailable` and the callers that only ask "is there one" read: the first of `regenerationShieldIndexes`, or -1. */
export function regenerationShieldIndex(s: GameState, id: ObjectId): number {
  return regenerationShieldIndexes(s, id)[0] ?? -1;
}

/**
 * edh-e-146 (CR 616.1, 701.19a): the shield a destruction uses. One shield, or several that do the same (no rider, or the same rider source twice): the first. A plain shield and one
 * that triggers, or two that trigger different things: the controller of the permanent being destroyed chooses (the bot's default is the first offer, the plain shield).
 */
function chosenShieldIndex(g: Game, id: ObjectId): number {
  const idx = regenerationShieldIndexes(g.s, id);
  if (idx.length <= 1) return idx[0] ?? -1;
  const recs = idx.map((i) => g.s.continuousEffects[i]!);
  const distinct = recs.filter((r, k) => recs.findIndex((q) => (q.regenRider === undefined) === (r.regenRider === undefined) && (r.regenRider === undefined || (q.controller === r.controller && JSON.stringify(q.regenRider?.do) === JSON.stringify(r.regenRider.do)))) === k);
  if (distinct.length <= 1) return idx[0]!;
  const options = distinct.map((r) => ({
    id: String(idx[recs.indexOf(r)]!),
    label: r.regenRider === undefined ? `Use a regeneration shield with no further effect` : `Use the regeneration shield of ${r.sourceName}: it triggers when ${g.nameOf(id)} regenerates this way`,
  }));
  const ans = g.choose({
    kind: 'chooseOption', player: controllerOf(g.s, id), prompt: `Which regeneration shield replaces the destruction of ${g.nameOf(id)}?`, min: 1, max: 1,
    options, rules: ['CR 616.1', 'CR 701.19a'],
  });
  const picked = Number(ans.ids[0]);
  return options.some((o) => o.id === String(picked)) ? picked : Number(options[0]!.id);
}

/**
 * edh-c-45 (CR 614.1a, 701.19b, 701.19c; Mossbridge Troll): a permanent's own static "If ~ would be destroyed, regenerate it" is no shield: it is there whenever the permanent is
 * destroyed, as often as that happens (the Mossbridge Troll rulings), until it can't be regenerated. effects/funnels.ts installs the finder of the static replacement effects of
 * the battlefield whose body is `regeneration`, with no `shield`, about `{ev:'action', verb:'destroy'}`; this file judges whom each covers, like a shield.
 */
export interface StaticRegeneration { source: ObjectId; controller: PlayerId; filter: ObjectFilter }
export type StaticRegenerationFinder = (s: GameState) => readonly StaticRegeneration[];
let staticRegenerations: StaticRegenerationFinder | null = null;
export function installStaticRegenerations(f: StaticRegenerationFinder | null): void {
  staticRegenerations = f;
}
/** Does a static regeneration effect cover the permanent (every field evaluated, or it does not, design 3.3)? */
export function staticRegenerationCovers(s: GameState, id: ObjectId): boolean {
  const o = s.objects[id];
  if (!o || staticRegenerations === null) return false;
  return staticRegenerations(s).some((r) => matchesFilter(s, o, r.filter, filterCtxOutside(s, { controller: r.controller, sourceId: r.source })));
}

/** Use up one use of a shield (CR 614.8, 615.8: "the next time"); a shield whose uses are spent is gone. */
function spendShield(g: Game, index: number): ContinuousEffectRec | undefined {
  const rec = g.s.continuousEffects[index];
  if (!rec || rec.effect.s !== 'replace' || !rec.effect.shield) return undefined;
  const uses = rec.effect.shield.uses;
  if (uses === 'all') return rec;
  const left = (rec.usesLeft ?? uses) - 1;
  if (left <= 0) g.s.continuousEffects.splice(index, 1);
  else rec.usesLeft = left;
  return rec;
}

/**
 * edhe145 (CR 701.19a, 603.7, 603.3; Matopi Golem, Debt of Loyalty; rulings of Debt of Loyalty 2008-04-01): "When it regenerates this way, ..." is a triggered ability of the shield that was used (not of any
 * other shield on the permanent); it triggers as that shield replaces the destruction and goes on the stack the next time a player would receive priority. Its controller is the shield's.
 */
function regenerationRiderTrigger(g: Game, rec: ContinuousEffectRec, id: ObjectId): void {
  if (rec.regenRider === undefined || rec.regenRider.do.length === 0) return;
  const sourceId = rec.source?.id ?? id;
  const name = g.nameOf(sourceId);
  g.s.pendingTriggers.push({
    id: `t${g.s.counters.effect++}`,
    sourceId,
    sourceName: name,
    controller: rec.controller,
    abilityRef: { source: 'rule', face: 0, index: -1, key: `regenerates:${rec.id}` },
    context: { ev: 'state', roles: {}, before: {} },
    inline: { kind: 'triggered', text: `When ${g.nameOf(id)} regenerates this way, ...`, trigger: { on: [] }, effect: { targets: [], steps: rec.regenRider.do } },
  });
  g.log(`${name}'s triggered ability triggers: the regeneration shield was used.`, { rules: ['CR 701.19a', 'CR 603.7'], level: 'info' });
}

/** CR 701.19a: "Regenerate": remove all damage marked on it, tap it, remove it from combat. */
export function regenerate(g: Game, id: ObjectId, reason?: string, rules: string[] = [], by?: PlayerId): void {
  const o = g.obj(id);
  o.damage = 0; // CR 120.6, 701.19a: all damage marked on it is removed
  delete o.damageFrom;
  o.deathtouchDamaged = false;
  if (!o.tapped) {
    turnUpMasked(g, id); // edh-j-675
    o.tapped = true;
    g.emit({ type: 'tapped', objectId: id });
    // FAST5X E20 (CR 701.19a, 701.26a): `by` is the player who taps it, the regenerated permanent's controller ("its controller taps it")
    if (by !== undefined) g.emit({ type: 'actionPerformed', verb: 'tap', actor: by, objectId: id, zone: 'battlefield' });
  }
  removeFromCombat(g.s, id);
  // edh-f-5 (CR 701.19a, 603.4; Spiny Starfish): the regeneration is an action of the turn's history ("if ~ regenerated this turn", "for each time it regenerated this turn"):
  // one entry each time a destruction is replaced by it, with the regenerated permanent as its object and the permanent's controller as the actor
  g.emit({ type: 'actionPerformed', verb: 'regenerate', actor: by ?? controllerOf(g.s, id), objectId: id, zone: 'battlefield' });
  g.log(`${g.nameOf(id)} regenerates${reason ? ` instead of being destroyed (${reason})` : ''}: damage is removed, it becomes tapped and is removed from combat.`, { rules: [...rules, 'CR 701.19a', 'CR 701.8c', 'CR 506.4'], level: 'action' });
}

export interface DestroyOptions {
  /** "It can't be regenerated" (CR 701.19c): shields are not applied. */
  cantRegenerate?: boolean;
  /** Why it is destroyed, for the log ("lethal damage"), and the rules that say so. */
  reason?: string;
  rules?: string[];
  /** The destruction has been through the proposal pipeline already (WP11 interface change, see `installDestroyFunnel`). */
  proposed?: boolean;
  /** FAST5X E28 INTERFACE CHANGE (additive): a state-based action destroys it (CR 704.5g-h), not an effect (CR 122.1c: shield counters don't apply). */
  stateBased?: boolean;
  /** edh-players-22 (CR 109.5, 701.8a): the controller of the spell or ability whose instruction destroys it, reported with the `destroy` action ("whenever a spell or ability an opponent controls destroys ..."). */
  by?: PlayerId;
}

/** What happened to a permanent that was to be destroyed. */
export type DestroyResult = 'destroyed' | 'regenerated' | 'indestructible' | 'none';

/**
 * WP11 INTERFACE CHANGE (design 8.5): every destruction, by an effect or by a state-based action, is proposed to the pipeline (effects/propose.ts) first, so a
 * "can't be destroyed" restriction (CR 614.17) is honored however it comes. effects/funnels.ts installs the funnel; it calls back with `proposed: true`.
 * A destruction with no funnel installed is an EngineBug.
 */
export type DestroyFunnel = (g: Game, id: ObjectId, opts: DestroyOptions) => DestroyResult;
let destroyFunnel: DestroyFunnel | null = null;
export function installDestroyFunnel(f: DestroyFunnel | null): void {
  destroyFunnel = f;
}

/**
 * trek-8 review (CR 608.2f, 704.3, 701.8a): permanents destroyed at the same time (an effect's "destroy all creatures", the lethal damage of one state-based action
 * check). Every destruction is proposed before any permanent leaves, so the replacement effects present when the events would happen apply to all of them, whatever
 * order the permanents are in (a Doctor McCoy destroyed with the creature he protects; the umbra armor ruling: "would destroy both an Aura with umbra armor and the
 * creature ... umbra armor's effect will save the enchanted creature"); then every event that is left is performed, in the order given. Returns each result, in order.
 */
export type DestroyManyFunnel = (g: Game, items: readonly { id: ObjectId; opts: DestroyOptions }[]) => DestroyResult[];
let destroyManyFunnel: DestroyManyFunnel | null = null;
export function installDestroyManyFunnel(f: DestroyManyFunnel | null): void {
  destroyManyFunnel = f;
}
export function destroyMany(g: Game, items: readonly { id: ObjectId; opts: DestroyOptions }[]): DestroyResult[] {
  if (items.length === 0) return [];
  if (!destroyManyFunnel) throw new EngineBug('destroyMany: the destroy funnel is not installed (effects/funnels.ts was not loaded)');
  return destroyManyFunnel(g, items);
}

/** Indestructible now (CR 702.12b), or as it was when the batch it is destroyed in was proposed (Game.indestructibleAtProposal). */
export function isIndestructible(g: Game, o: GameObject): boolean {
  return g.indestructibleAtProposal?.get(o.id) ?? hasKeyword(charsOfObject(g.s, o), 'indestructible');
}

/**
 * " It goes to its owner's graveyard (Bob).": the words a death line adds when a card that another player controlled is put into a graveyard, which is always
 * its owner's (CR 400.3), so the log says where the stolen card went. Empty for a card its owner controlled, for a token, or when it went elsewhere.
 */
export function ownerGraveyardNote(g: Game, before: GameObject, controller: PlayerId, newId: ObjectId | null | undefined): string {
  if (before.kind !== 'card' || before.owner === controller || newId == null) return '';
  if (g.s.objects[newId]?.zone !== 'graveyard') return '';
  return ` It goes to its owner's graveyard (${g.player(before.owner).name}).`;
}

/** Move the newest log line to position `at` (the lines after it keep their order); the sequence numbers stay in log order. */
function putLastLineAt(g: Game, at: number): void {
  const log = g.s.log;
  if (at >= log.length - 1) return;
  const seq0 = log[at]!.seq;
  const line = log.pop()!;
  log.splice(at, 0, line);
  for (let i = at; i < log.length; i++) log[i] = { ...log[i]!, seq: seq0 + (i - at) };
}

/**
 * Destroy a permanent: it is put into its owner's graveyard (CR 701.8a) unless it is indestructible (CR 702.12b) or a regeneration shield
 * replaces the destruction (CR 701.19a: remove all damage, tap it, remove it from combat).
 */
export function destroy(g: Game, id: ObjectId, opts: DestroyOptions = {}): DestroyResult {
  const o = g.maybeObj(id);
  if (!o || o.zone !== 'battlefield') return 'none';
  if (!opts.proposed) {
    if (!destroyFunnel) throw new EngineBug('destroy: the destroy funnel is not installed (effects/funnels.ts was not loaded)');
    return destroyFunnel(g, id, opts);
  }
  const name = g.nameOf(id);
  const whose = whoseTarget(g, id); // " (Carol's)": in a game of three or more players, or when another player has one of that name
  if (isIndestructible(g, o)) {
    g.log(`${name}${whose} is indestructible and is not destroyed.`, { rules: ['CR 702.12b'], level: 'info' });
    return 'indestructible';
  }
  // WP31: "can't be regenerated" (CR 701.19c) is read here, so every destruction honors it (an effect's `destroy` proposal as well as the funnel's).
  const cantRegen = opts.cantRegenerate === true || cantDo(g.s, 'beRegenerated', id);
  const staticCovers = !cantRegen && staticRegenerationCovers(g.s, id);
  const i = cantRegen || staticCovers ? -1 : chosenShieldIndex(g, id); // (a static regeneration is used first and the shields are kept: no question)
  if (staticCovers) { // a static one is used before a shield (the shield is kept)
    regenerate(g, id, opts.reason, opts.rules, controllerOf(g.s, id)); // edh-c-45 (CR 614.1a, 701.19b): no shield to use up
    return 'regenerated';
  }
  if (i >= 0) {
    const used = spendShield(g, i); // the shield is used up
    // CR 701.19a: "its controller taps it": the regenerated permanent's own controller taps it, not the shield's controller, so a shield on an
    // opponent's creature is never "you tap an untapped creature an opponent controls" (CR 701.26a)
    regenerate(g, id, opts.reason, opts.rules, controllerOf(g.s, id));
    if (used !== undefined) regenerationRiderTrigger(g, used, id); // edhe145
    return 'regenerated';
  }
  // CR 701.19c: a regeneration shield left unused because the permanent "can't be regenerated" is named, so the player sees why it did nothing
  const unusedShield = cantRegen && (regenerationShieldIndexes(g.s, id).length > 0 || staticRegenerationCovers(g.s, id)) ? " It can't be regenerated, so its regeneration shield does nothing." : '';
  // edh-players-22 (CR 109.5): the move is proposed and performed inside this call, so the zoneChanged event it emits (core/zones.ts) reads who destroyed it from the game
  const outer = g.destroyedBy;
  g.destroyedBy = opts.by ?? null;
  const ctl = controllerOf(g.s, o);
  let moved: ObjectId | null = null;
  const logAt = g.s.log.length;
  try {
    moved = moveObject(g, id, 'graveyard', { cause: 'destroy' }); // CR 701.8a
  } finally {
    g.destroyedBy = outer;
  }
  // WP11 review: the move goes through the proposal pipeline, which may drop it (a "can't" effect, CR 614.17, 614.6). A permanent still on the battlefield
  // was not destroyed; one that went elsewhere instead (exile, CR 614.1a) was.
  if (g.s.objects[id]?.zone === 'battlefield') return 'none';
  const owner = ownerGraveyardNote(g, o, ctl, moved);
  g.log(`${name}${whose} is destroyed${opts.reason ? ` (${opts.reason})` : ''}.${unusedShield}${owner}`, { rules: [...(opts.rules ?? []), 'CR 701.8a', ...(unusedShield ? ['CR 701.19c'] : []), ...(owner ? ['CR 400.3'] : [])], level: 'action' });
  // CR 614.6: a replacement that sent it elsewhere ("is put into exile instead (unearth).") wrote its line during the move: the destruction is told first
  if (moved !== null && g.s.objects[moved]?.zone !== 'graveyard') putLastLineAt(g, logAt);
  return 'destroyed';
}
