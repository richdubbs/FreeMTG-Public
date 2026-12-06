/**
 * RPL-0 (replays design 4, "Digests, not state hashes"): a short digest of what a game IS, for the checkpoints of a replay. A hash of the whole state
 * changes whenever a state field is added, so it would fail on every other engine build even when the game plays the same; this digest covers only the
 * facts of the game, so a replay made on another build is checked against what happened, not against how the state was written down.
 *
 * The digest is cyrb128 (rng.ts) over a canonical summary:
 *  - the turn: its number, the step, the active player and the game's stage;
 *  - each player in seat order: life, poison, counters (CR 122.1), whether they lost (CR 104.3) and whether they left (CR 800.4a), and the mana in
 *    their pool (CR 106.4: its types, snow, whether it is restricted and how long it stays);
 *  - every zone's cards in order (libraries top first, graveyards bottom first, CR 401.1, 404.1), each by its definition, with owner, controller,
 *    tapped, flipped (CR 710), face down, phased out (CR 702.26), the face up (CR 712), counters, damage and what it is attached to; a permanent also
 *    with its name, colors, power, toughness and types after the layers (CR 613, through the characteristics function, rules/characteristics.ts);
 *  - the stack's objects bottom first, with the ability they are, their targets by position (CR 405.2, 601.2c);
 *  - combat: each attacker with what it attacks and whether it is blocked, each blocker with what it blocks, by position (CR 506.4, 508.1, 509.1);
 *  - the result: over or not, and the winner (CR 104);
 *  - the game's designations (the monarch CR 726, the initiative CR 727, day and night CR 732, the city's blessing CR 702.131, the Ring CR 701.54, speed,
 *    dungeons), each player's land plays this turn (CR 305.2), mulligans (CR 103.5) and other counts of the turn (spells cast, life gained and lost,
 *    cards drawn: `turnStats`), each permanent's chosen values (a named card, a color, a type,
 *    CR 607.2) and the turn since which its controller has controlled it (CR 302.6), the delayed triggered abilities waiting for their event (CR 603.7),
 *    the activations and resolutions counted this turn (CR 602.5b), and what the game waits for: the kind of the pending decision and who makes it.
 *
 * Object ids are left out: renumbering them (a build that hands ids out in another order) changes no fact of the game. Where one object refers to
 * another (an attachment, a target, an attacker), the summary names the other by its position: its zone, its owner for a zone each player has, and its
 * index there. The same goes for the other numbers the engine hands out as it goes, effect ids and timestamps (`counters.effect`,
 * `counters.timestamp`): an ability on the stack is named by what it is, not by the ids in its key (RPL-0 review: a granted ability's key held the
 * granting Equipment's object id, a delayed trigger's its effect id and timestamp). A card's definition is its definition id (the config carries the
 * definitions, so the ids are the same under every build); a token's or an emblem's is its name, since the engine makes those definitions and their ids
 * come from their JSON, which a build may write differently. Text that is only wording (a log line, the reason of a loss) is left out too.
 *
 * Pure: the same state gives the same digest on every build that reads it the same way. A digest that is too strict only makes a replay fall back to
 * its recording sooner, which is safe (design 14.3).
 */
import { cyrb128 } from '../rng';
import type { AbilityRef, GameObject, GameState, ManaUnit } from '../types/state';
import type { ObjectId, PlayerId } from '../types/ids';
import { getChars, hasKeyword, readingStable } from '../rules/characteristics';
import { gameMentions } from '../statics/mentions';

/** The version of the summary below; it begins every digest ("d3:..."), so a digest of another version is never mistaken for a different game. */
export const DIGEST_VERSION = 3;

/** A replay takes a checkpoint at every 20th action (design 4). */
export const CHECKPOINT_EVERY = 20;

type Json = string | number | boolean | null | Json[];

const PER_PLAYER_ZONES = ['library', 'hand', 'graveyard'] as const;
const SHARED_ZONES = ['battlefield', 'stack', 'exile', 'command'] as const;

/** Counters as sorted [name, amount] pairs, without zero amounts (an emptied counter and a removed key are the same fact). */
function countersOf(rec: Readonly<Record<string, number>> | undefined): Json[] {
  if (!rec) return [];
  return Object.keys(rec).filter((k) => rec[k] !== 0).sort().map((k) => [k, rec[k]!]);
}

/** Every object in a zone by its position (see the file comment). */
function positions(state: GameState): Map<ObjectId, string> {
  const at = new Map<ObjectId, string>();
  for (const zone of PER_PLAYER_ZONES) {
    for (const p of state.players) (state.zones[zone][p.id] ?? []).forEach((id, i) => at.set(id, `${zone}:${p.id}:${i}`));
  }
  for (const zone of SHARED_ZONES) state.zones[zone].forEach((id, i) => at.set(id, `${zone}:${i}`));
  return at;
}

/** A reference to an object or a player: a player by id, an object by position, anything else (an object that has left) as '?'. */
function refOf(state: GameState, at: ReadonlyMap<ObjectId, string>, id: ObjectId | PlayerId | undefined): Json {
  if (id === undefined) return null;
  const pos = at.get(id);
  if (pos !== undefined) return pos;
  return state.players.some((p) => p.id === id) ? `player:${id}` : '?';
}

/** An id the engine hands out from a counter as the game goes (an effect `e17`, a trigger `t23`, a delayed trigger `d4`): not a fact of the game. */
const COUNTER_ID = /^[etd][0-9]+$/;

/**
 * A key the engine wrote (an ability's key, `g:live:o176:p:0:0:0:0`) with every object id in it named by its position and every id handed out from a
 * counter left out, so two builds that number differently write the same key.
 */
function keyOf(state: GameState, at: ReadonlyMap<ObjectId, string>, key: string): string {
  return key
    .split(':')
    .map((t) => (Object.hasOwn(state.objects, t) || Object.hasOwn(state.lki, t) ? String(refOf(state, at, t)) : COUNTER_ID.test(t) ? '#' : t))
    .join(':');
}

/**
 * The ability a stack object is (CR 113.3), without what numbering left in its reference: a printed, keyword, rule or emblem ability by its face, index and
 * key; a granted or copied one by its key with ids replaced (`keyOf`); a delayed trigger (index: when it was created; key: its effect id, CR 603.7) and
 * a reflexive or miracle trigger (key: `reflexive:<n>`, `miracle:<n>`, CR 603.12, 702.94) by what kind it is. Its source is in the summary already.
 */
function abilityOf(state: GameState, at: ReadonlyMap<ObjectId, string>, ref: AbilityRef): Json {
  switch (ref.source) {
    case 'delayed':
      return [ref.source, ref.face];
    case 'reflexive':
      return [ref.source, ref.face, ref.index, (ref.key ?? '').split(':')[0]!];
    default:
      return [ref.source, ref.face, ref.index, ref.key === undefined ? null : keyOf(state, at, ref.key)];
  }
}

/** A key of `turnActivations` (`<objectId>|<abilityKey>`, `costTapped:<id>|<id>`) with its ids named as `keyOf` names them. */
function countKeyOf(state: GameState, at: ReadonlyMap<ObjectId, string>, key: string): string {
  return key.split('|').map((part) => keyOf(state, at, part)).join('|');
}

/**
 * Any recorded value (a designation, a chosen value, a delayed trigger) without what numbering left in it: object ids by position, ids handed out from a
 * counter as '#', record keys sorted, timestamps left out (`timestamp`, `createdAt`: the game's counter, `counters.timestamp`).
 */
function factsOf(state: GameState, at: ReadonlyMap<ObjectId, string>, v: unknown): Json {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') return Object.hasOwn(state.objects, v) || Object.hasOwn(state.lki, v) ? refOf(state, at, v) : COUNTER_ID.test(v) ? '#' : v;
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  if (Array.isArray(v)) return v.map((x) => factsOf(state, at, x));
  if (typeof v === 'object') {
    const rec = v as Record<string, unknown>;
    return Object.keys(rec).filter((k) => k !== 'timestamp' && k !== 'createdAt' && rec[k] !== undefined).sort().map((k) => [k, factsOf(state, at, rec[k])]);
  }
  return null;
}

/**
 * A player's counts of the turn (`turnStats`: spells cast, life gained and lost, cards drawn, ... read by storm, CR 702.40a, spectacle, CR 702.137a, and "the
 * second card you draw each turn"), by fact: a count of 0, false and an empty list are the same fact as an absent one (the fields are absent = 0), objects by position.
 */
function turnStatsOf(state: GameState, at: ReadonlyMap<ObjectId, string>, stats: GameState['players'][number]['turnStats'] | undefined): Json {
  if (!stats) return null;
  const rec = stats as unknown as Record<string, unknown>;
  const empty = (v: unknown): boolean => v === undefined || v === 0 || v === false || (Array.isArray(v) && v.length === 0) || (v !== null && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(empty));
  const prune = (v: unknown): unknown => (v !== null && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => !empty(x)).map(([k, x]) => [k, prune(x)])) : v);
  return Object.keys(rec).filter((k) => !empty(rec[k])).sort().map((k) => [k, factsOf(state, at, prune(rec[k]))]);
}

/** A player's mana pool (CR 106.4), in a canonical order: each unit's type, snow, whether it is restricted and how long it stays. */
function poolOf(units: readonly ManaUnit[] | undefined): Json[] {
  return (units ?? []).map((u) => JSON.stringify([u.type, u.snow === true, u.restriction !== undefined, u.keep ?? null])).sort();
}

/** Combat (CR 506-511) by position: each attacker with what it attacks, the player it attacks and whether it is blocked; each blocker with what it blocks. */
function combatOf(state: GameState, at: ReadonlyMap<ObjectId, string>): Json {
  const c = state.combat;
  if (!c) return null;
  const attackers: Json[] = c.attackers.map((a) => [refOf(state, at, a.id), a.defender === null ? null : refOf(state, at, a.defender), a.defendingPlayer, a.blocked, a.blockedBy.map((b) => refOf(state, at, b))]);
  const blockers: Json[] = c.blockers.map((b) => [refOf(state, at, b.id), b.blocking.map((x) => refOf(state, at, x)), b.defendingPlayer]);
  return [c.number, c.attacked, attackers, blockers, c.damageSteps];
}

/** The definition of an object, as the summary names it: a card's definition id, a token's or an emblem's name. */
function defOf(state: GameState, o: GameObject): Json {
  const def = Object.hasOwn(state.defs, o.defId) ? state.defs[o.defId] : undefined;
  if (o.kind === 'token' || o.kind === 'emblem' || def?.isToken) return `${o.kind}:${def?.name ?? o.defId}`;
  return o.defId;
}

/**
 * The name, colors, power, toughness and type line of a permanent after the layers (CR 613); '!' when the characteristics can't be computed (the same
 * on every run).
 */
function layered(state: GameState, o: GameObject): Json {
  if (o.kind === 'ability' || o.kind === 'emblem') return null;
  try {
    const c = getChars(state, o.id);
    return [c.name, [...c.colors], c.power ?? null, c.toughness ?? null, [...c.supertypes], [...c.types], [...c.subtypes]];
  } catch {
    return '!';
  }
}

/**
 * The damage of a permanent as a loop summary reads it: on an indestructible permanent with lethal damage (as much as its toughness or more), only that it
 * has lethal damage (lethal damage never destroys it, CR 702.12b), so a loop that deals it damage again and again repeats (core/turn.ts, CR 104.4b); the
 * amount otherwise (below its toughness the amount still says how much more is lethal, CR 120.4a, 702.2c).
 */
function loopDamage(state: GameState, o: GameObject): number | string {
  if (o.damage === 0 || o.zone !== 'battlefield') return o.damage;
  try {
    const c = getChars(state, o.id);
    const toughness = Number(c.toughness ?? NaN);
    return hasKeyword(c, 'indestructible') && Number.isFinite(toughness) && o.damage >= toughness ? 'lethal' : o.damage;
  } catch {
    return o.damage;
  }
}

function objectOf(state: GameState, at: ReadonlyMap<ObjectId, string>, id: ObjectId, zone: string, full = true): Json {
  const o = Object.hasOwn(state.objects, id) ? state.objects[id] : undefined;
  if (!o) return '?';
  const facts: Json[] = [
    defOf(state, o), o.owner, o.controller, o.tapped, o.flipped === true, o.faceDown, o.phasedOut === true, o.face ?? 0, countersOf(o.counters), full ? o.damage : loopDamage(state, o),
    refOf(state, at, o.attachedTo),
  ];
  if (zone === 'battlefield') facts.push(layered(state, o), o.controlledSinceTurn, factsOf(state, at, o.chosen));
  if (zone === 'stack' && o.stack) {
    const st = o.stack;
    const source = st.sourceId === undefined ? null : at.get(st.sourceId) ?? `name:${st.sourceName ?? ''}`;
    const ability = st.abilityRef ? abilityOf(state, at, st.abilityRef) : null;
    const targets = st.targets.map((spec) => spec.map((t) => refOf(state, at, t.id)));
    facts.push([st.kind, source, ability, st.face ?? null, st.modes ? [...st.modes] : null, st.x ?? null, targets]);
  }
  return facts;
}

/** The canonical summary of a game (see the file comment), as JSON text. Exported for tests and for diagnosing a difference. */
export function digestSummary(state: GameState): string {
  return summaryOf(state, true);
}

/**
 * The summary without the players' life totals, without what the game waits for, without the amount of damage on an indestructible permanent (`loopDamage`)
 * and without the count of resolutions this turn (unless a card of the game reads it, `{q:'resolvedThisTurn'}`), with who holds priority, how many passed in a row and the random
 * generator's state: two moments of a loop of mandatory actions that only moves life totals read the same, at the same point of a round of passes, and a
 * loop a random event may end (a coin flip) never does (core/turn.ts, CR 104.4b).
 */
export function loopSummary(state: GameState): string {
  return JSON.stringify([summaryOf(state, false), state.priority.player, state.priority.passes, state.rng]);
}

/**
 * `loopSummary` for the start of a turn: also without the turn's number and the players' poison counters, so the same point of two rounds of turns in which
 * only life totals and poison counters moved reads the same (core/turn.ts, CR 104.4b); with what is queued for later turns (extra turns, the rest of the turn
 * record), the continuous effects and the players' turn counts, so rounds that differ in what is still to come never read the same.
 */
export function turnLoopSummary(state: GameState): string {
  return readingStable(state, () => {
    const at = positions(state);
    const { number: _number, ...turn } = state.turn; // what is queued (extra turns, skipped steps, added phases) and what this turn counted so far
    const counted = gameMentions(state, 'turnsBegun'); // "during your first N turns": the count of turns begun matters only to a card that reads it
    const players: Json = state.players.map((p) => [p.extraTurnsBegun ?? 0, counted ? p.turnsBegun ?? 0 : null, factsOf(state, at, p.stickers ?? null), factsOf(state, at, p.commanderDamage ?? null)]);
    const lasting: Json = state.continuousEffects.map((e) => factsOf(state, at, e));
    return JSON.stringify([summaryOf(state, false, true), factsOf(state, at, turn), players, lasting, state.priority.player, state.priority.passes, state.rng]);
  });
}

/**
 * The summary a player's own repeated moves are watched by: `loopSummary`'s board, with the life totals and who holds priority, but without the turn's
 * counts of activations and resolutions and without the random generator, so each round of an optional loop that only taps, untaps and spends mana
 * (Basalt Monolith's "{3}: Untap" paid with its own mana) reads the same (CR 732.2a: an optional loop must be done a set number of times).
 */
export function repeatSummary(state: GameState): string {
  const plain: GameState = { ...state, turnActivations: {} };
  return JSON.stringify([summaryOf(plain, false), state.players.map((p) => p.life), state.priority.player, state.priority.passes]);
}

/** Does a definition of this game read how many times an ability resolved this turn (`{q:'resolvedThisTurn'}`)? Memoized per definitions map. */
const READS_RESOLUTIONS = new WeakMap<GameState['defs'], boolean>();
function readsResolutions(defs: GameState['defs']): boolean {
  let v = READS_RESOLUTIONS.get(defs);
  if (v === undefined) {
    v = Object.values(defs).some((d) => JSON.stringify(d).includes('"resolvedThisTurn"'));
    READS_RESOLUTIONS.set(defs, v);
  }
  return v;
}

function summaryOf(state: GameState, full: boolean, anyTurn = false): string {
  return readingStable(state, () => {
    const at = positions(state);
    const turn: Json = [anyTurn ? null : state.turn.number, state.turn.step, state.turn.activePlayer, state.stage];
    const players: Json = state.players.map((p) => [p.id, full ? p.life : null, anyTurn ? null : p.poison, countersOf(p.counters), p.hasLost, p.left !== undefined, poolOf(p.manaPool)]);
    const zones: Json[] = [];
    for (const zone of PER_PLAYER_ZONES) {
      for (const p of state.players) zones.push([zone, p.id, (state.zones[zone][p.id] ?? []).map((id) => objectOf(state, at, id, zone, full))]);
    }
    for (const zone of SHARED_ZONES) zones.push([zone, state.zones[zone].map((id) => objectOf(state, at, id, zone, full))]);
    const result: Json = state.result ? [true, state.result.winner] : [false, null];
    const designations = factsOf(state, at, state.designations);
    // the turn's counts move with life in a loop of mandatory actions (life gained and lost), so the loop summary leaves them out with the life totals
    const plays: Json = state.players.map((p) => [p.landsPlayedThisTurn, p.mulligans, full ? turnStatsOf(state, at, p.turnStats) : null]);
    const delayed: Json = state.delayedTriggers.map((d) => factsOf(state, at, d));
    const counts = full || readsResolutions(state.defs) ? (k: string) => state.turnActivations[k] !== 0 : (k: string) => state.turnActivations[k] !== 0 && !k.includes('|resolved:');
    const counted: Json = Object.keys(state.turnActivations).filter(counts).map((k) => [countKeyOf(state, at, k), state.turnActivations[k]!]).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
    const waiting: Json = full && state.pending ? [state.pending.kind, state.pending.player] : null;
    return JSON.stringify([DIGEST_VERSION, turn, players, zones, combatOf(state, at), result, designations, plays, delayed, counted, waiting]);
  });
}

const hex = (n: number): string => (n >>> 0).toString(16).padStart(8, '0');

/** The checkpoint digest of a game: "d3:" and 32 hexadecimal digits (cyrb128 of `digestSummary`). */
export function gameDigest(state: GameState): string {
  const h = cyrb128(digestSummary(state));
  return `d${DIGEST_VERSION}:${h.map(hex).join('')}`;
}

/**
 * The checkpoint rule (design 4): the state right after the action at `index` of the log (0 = the first action) gets a checkpoint when a turn began
 * during that action (CR 500: the turn number grew), at every 20th action, and at the last action of the log.
 */
export function checkpointDue(at: { index: number; turnBefore: number; turnAfter: number; last: boolean }): boolean {
  return at.last || at.turnAfter !== at.turnBefore || (at.index + 1) % CHECKPOINT_EVERY === 0;
}
