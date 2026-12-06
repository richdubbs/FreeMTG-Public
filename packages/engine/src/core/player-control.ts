/**
 * std-control-3: controlling another player (CR 724, "Controlling Another Player"; earlier editions numbered it 722.).
 *
 * "You control target opponent during their next turn" (Mindslaver, Construct a Cosmic Cube, The Dominion Bracelet) and "... during their next combat phase"
 * (Secret of Bloodbending) create a record in `GameState.playerControl` (op `controlPlayer`, effects/handlers/game.ts). The record waits for the next turn
 * that player actually takes (CR 724.1b: a skipped turn does not count; the turn the effect was created in does not either, it has already begun), or for
 * the next combat phase of a turn of theirs, and is active from its beginning:
 *  - a turn: from the moment that turn begins until the next turn begins (CR 724.1: the effect lasts the entire turn, its cleanup steps included);
 *  - a combat phase: from its beginning of combat step until the combat phase ends (CR 500.5a; also when an effect ends the turn, CR 725.1d).
 * While a record is active, every decision of the controlled player (priority, targets, attacks, payments, the choices of spells and abilities) is made by
 * the controller (CR 724.5): the engine still asks the controlled player (`Decision.player`: they are the active player, they cast the spells and pay with
 * their own resources, CR 724.3, 724.5a) and names who answers (`Decision.decidedBy`). Two active records for one player: the most recently created one
 * works (CR 724.1a). The controller sees what the controlled player can see (CR 724.4, core/view.ts). The controller can't make choices for that player that
 * no rule or object asks for (CR 724.5b): a concession and the player's own auto-pass stops stay the controlled player's (`mayActAs`).
 *
 * The engine's actions stay in game terms (`Action.player` is the player who acts in the game); who may send an action for that player is `mayActAs`,
 * which a transport (the net host, a local session, a bot driver) asks with the seat that sent it.
 */
import type { Action } from '../types/actions';
import type { Decision } from '../types/decisions';
import type { PlayerId } from '../types/ids';
import type { GameState, PlayerControlRec } from '../types/state';

/** What the questions below read: a game state, or a player's view of it (core/view.ts keeps both fields). */
type Seen = Pick<GameState, 'players' | 'playerControl'> & Partial<Pick<GameState, 'pending'>>;
import type { Game } from './game';

const RULES_TURN = ['CR 724.1'];
const RULES_COMBAT = ['CR 724.1', 'CR 506.1'];

/**
 * The player whose effect controls `player` directly: the controller of the most recently created active record that controls them (CR 724.1a), while that
 * controller is still in the game (CR 800.4a; `ignoreLeft`: also a controller who has lost, for the state just before they leave); otherwise the player.
 */
function directController(state: Seen, player: PlayerId, ignoreLeft = false): PlayerId {
  const recs = state.playerControl;
  if (recs === undefined || recs.length === 0) return player;
  return workingRecord(state, player, ignoreLeft)?.controller ?? player;
}

/** The active record that works for `player` now (CR 724.1a), or undefined (see `directController`). */
function workingRecord(state: Seen, player: PlayerId, ignoreLeft = false): PlayerControlRec | undefined {
  let best: PlayerControlRec | undefined;
  for (const r of state.playerControl ?? []) {
    if (!r.active || r.player !== player || r.controller === player) continue;
    if (!ignoreLeft && state.players.find((p) => p.id === r.controller)?.hasLost === true) continue;
    if (best === undefined || r.timestamp > best.timestamp) best = r;
  }
  return best;
}

/**
 * The player who makes `player`'s decisions now (CR 724.5). The controller's own decisions are made by whoever controls them in turn, and those include the
 * decisions they make for the players they control (CR 724.5, 724.8): the chain of controllers is followed to a player nobody else controls. A chain that
 * loops (Alice controls Carol's turn, and Carol, playing for Alice, casts Word of Command on Alice) has no such player: the newer effects of the loop were
 * made while their controllers were already controlled, so the controller of the oldest effect of the loop decides for every player in it.
 */
export function controllerOfPlayer(state: Seen, player: PlayerId, ignoreLeft = false): PlayerId {
  if (state.playerControl === undefined || state.playerControl.length === 0) return player;
  const chain: PlayerId[] = [player];
  for (;;) {
    const cur = chain[chain.length - 1]!;
    const next = directController(state, cur, ignoreLeft);
    if (next === cur) return cur;
    const at = chain.indexOf(next);
    if (at < 0) {
      chain.push(next);
      continue;
    }
    let oldest: PlayerControlRec | undefined;
    for (const p of chain.slice(at)) {
      const r = workingRecord(state, p, ignoreLeft)!;
      if (oldest === undefined || r.timestamp < oldest.timestamp) oldest = r;
    }
    return oldest!.controller;
  }
}

/**
 * The other players `controller` controls now (CR 724.4: the controller sees what they can see): those whose decisions they make, and those an effect of
 * theirs controls directly while someone else decides for them.
 */
export function playersControlledBy(state: Seen, controller: PlayerId): PlayerId[] {
  if (state.playerControl === undefined) return [];
  return state.players.filter((p) => p.id !== controller && (controllerOfPlayer(state, p.id) === controller || directController(state, p.id) === controller)).map((p) => p.id);
}

/** Who answers a decision: its `decidedBy` (CR 724.5), else the player asked. */
export function decidingPlayer(d: Decision): PlayerId {
  return d.decidedBy ?? d.player;
}

/** The decision with `decidedBy` set when its player is controlled now (CR 724.5); unchanged otherwise. */
export function withDecider<D extends Decision>(state: Seen, d: D): D {
  if (state.playerControl === undefined) return d;
  const by = controllerOfPlayer(state, d.player);
  return by === d.player ? d : { ...d, decidedBy: by };
}

/**
 * May the seat of `from` send `action`? Its own player's actions, while nobody else makes that player's decisions; and, while `from` controls another player
 * (CR 724.5), that player's priority actions, answers and cancellations. A concession and the auto-pass stops are always the player's own (CR 724.5b, 104.3a).
 */
export function mayActAs(state: Seen, from: PlayerId, action: Action): boolean {
  if (action.type === 'startGame' || !('player' in action)) return false;
  if (action.type === 'concede' || action.type === 'setStops') return action.player === from;
  // edh-combat-7 (CR 509.1, 724.1; Odric, Master Tactician): a decision that names who answers it (`Decision.decidedBy`) is answered from that player's seat only
  if (action.type === 'answer' && state.pending != null && state.pending.id === action.decisionId && state.pending.decidedBy !== undefined) return state.pending.decidedBy === from;
  return controllerOfPlayer(state, action.player) === from;
}

/**
 * edh-next-119 (CR 724.2, 724.5): `controller` controls `player` while one search of their own library goes on (effects/handlers/search-control.ts): an active record `during: 'search'`, the newest
 * one (CR 724.1a). Returns its id, for endSearchControl.
 */
export function beginSearchControlRecord(g: Game, controller: PlayerId, player: PlayerId, sourceName: string): string {
  const rec: PlayerControlRec = { id: `pc${g.newEffectId()}`, controller, player, during: 'search', timestamp: g.newTimestamp(), active: true, sourceName };
  g.s.playerControl = [...(g.s.playerControl ?? []), rec];
  return rec.id;
}

/** edh-next-119: the search is over: its record ends (no other record is touched). */
export function endSearchControl(g: Game, id: string): void {
  const kept = (g.s.playerControl ?? []).filter((r) => r.id !== id);
  if (kept.length > 0) g.s.playerControl = kept;
  else delete g.s.playerControl;
}

/** Op `controlPlayer`: `controller` controls `player` during their next turn or their next combat phase (CR 724.1). */
export function addPlayerControl(g: Game, controller: PlayerId, player: PlayerId, during: PlayerControlRec['during'], sourceName: string, thenExtraTurn = false): void {
  const rec: PlayerControlRec = { id: `pc${g.newEffectId()}`, controller, player, during, timestamp: g.newTimestamp(), sourceName, ...(thenExtraTurn ? { thenExtraTurn: true as const } : {}) };
  g.s.playerControl = [...(g.s.playerControl ?? []), rec];
  const when = during === 'turn' ? 'their next turn' : 'their next combat phase';
  g.log(`${g.player(controller).name} will control ${g.player(player).name} during ${when} (${sourceName}).`, { rules: during === 'turn' ? RULES_TURN : RULES_COMBAT, level: 'action' });
}

function drop(g: Game, gone: (r: PlayerControlRec) => boolean): void {
  const recs = g.s.playerControl;
  if (recs === undefined) return;
  const kept = recs.filter((r) => !gone(r));
  if (kept.length === recs.length) return;
  // a line for the effect that worked only (CR 724.1a), and none for a player who has left the game (that control ended as they left, CR 800.4a)
  const worked = new Set(g.s.players.map((p) => workingRecord(g.s, p.id)?.id).filter((id): id is string => id !== undefined));
  for (const r of recs) {
    if (!gone(r) || !worked.has(r.id) || g.player(r.controller).hasLost === true || g.player(r.player).hasLost === true) continue;
    g.log(`${g.player(r.controller).name} no longer controls ${g.player(r.player).name} (${r.sourceName}).`, { rules: ['CR 724.1'], level: 'info' });
  }
  if (kept.length > 0) g.s.playerControl = kept;
  else delete g.s.playerControl;
}

/**
 * A turn begins (core/turn.ts#beginNextTurn, after the turn number and active player are set): the records active in the previous turn end (CR 724.1: the
 * effect doesn't end until the beginning of the next turn), and the waiting turn records of the new active player begin (a skipped turn never begins, so
 * they wait for the next one, CR 724.1b).
 */
export function playerControlAtTurnStart(g: Game, active: PlayerId): void {
  if (g.s.playerControl === undefined) return;
  drop(g, (r) => r.active === true);
  // CR 800.4a: a record whose controller or player has left the game does nothing more
  drop(g, (r) => g.player(r.player).hasLost === true || g.player(r.controller).hasLost === true);
  let begun = false;
  for (const r of g.s.playerControl ?? []) {
    if (r.during !== 'turn' || r.player !== active) continue;
    r.active = true;
    begun = true;
  }
  // CR 724.1a: of several effects, the most recently created one works: the line names that one
  const w = begun ? workingRecord(g.s, active) : undefined;
  if (w !== undefined) g.log(`${g.player(w.controller).name} controls ${g.player(w.player).name} during this turn (${w.sourceName}).`, { rules: ['CR 724.1', 'CR 724.1a'], level: 'info' });
}

/**
 * CR 800.4a: players leave the game (core/leave.ts#leaveGame): the effects that give them control of a player, and those that control them, end at once.
 * Only the control ends: an active record's "After that turn, that player takes an extra turn." (Emrakul, the Promised End) is not an effect that gives
 * control, so the record stays as the player's control of themselves (CR 724.9: nothing changes for them) and the extra turn still comes as the turn ends.
 * When the decisions of a player still in the game pass to someone else (the older effect's controller, or the player themselves), the log says so and
 * names who left.
 */
export function playerControlAtLeave(g: Game, leaving: ReadonlySet<PlayerId>): void {
  const recs = g.s.playerControl;
  if (recs === undefined) return;
  const staying = g.s.players.filter((p) => !leaving.has(p.id) && p.hasLost !== true).map((p) => p.id);
  const before = new Map(staying.map((p) => [p, { was: controllerOfPlayer(g.s, p, true), left: leaversOnChain(g.s, p, leaving) }] as const));
  const kept: PlayerControlRec[] = [];
  let changed = false;
  for (const r of recs) {
    if (!leaving.has(r.controller) && !leaving.has(r.player)) { kept.push(r); continue; }
    changed = true;
    if (r.thenExtraTurn === true && r.active === true && r.during === 'turn' && !leaving.has(r.player)) kept.push({ ...r, controller: r.player });
  }
  if (!changed) return;
  if (kept.length > 0) g.s.playerControl = kept;
  else delete g.s.playerControl;
  for (const p of staying) {
    const { was, left } = before.get(p)!;
    const now = controllerOfPlayer(g.s, p);
    if (now === was || left.length === 0) continue;
    const who = left.map((x) => g.player(x).name).join(' and ');
    const w = workingRecord(g.s, p);
    if (now !== p) g.log(`${g.player(now).name} now controls ${g.player(p).name}${w !== undefined && w.controller === now ? ` (${w.sourceName})` : ''}: ${who} left the game.`, { rules: ['CR 800.4a', 'CR 724.1a'], level: 'info' });
    else g.log(`${g.player(p).name} makes their own decisions again: ${who} left the game.`, { rules: ['CR 800.4a'], level: 'info' });
  }
}

/** The leaving players on the chain of controllers of `player` just before they leave (see `controllerOfPlayer`). */
function leaversOnChain(state: Seen, player: PlayerId, leaving: ReadonlySet<PlayerId>): PlayerId[] {
  const chain: PlayerId[] = [player];
  for (;;) {
    const next = directController(state, chain[chain.length - 1]!, true);
    if (next === chain[chain.length - 1] || chain.includes(next)) break;
    chain.push(next);
  }
  return chain.slice(1).filter((x) => leaving.has(x));
}

/** A combat phase begins (its beginning of combat step, CR 506.1): the waiting combat records of the active player begin. */
export function playerControlAtCombatStart(g: Game): void {
  if (g.s.playerControl === undefined) return;
  const active = g.s.turn.activePlayer;
  const begun = new Set<string>();
  for (const r of g.s.playerControl) {
    if (r.during !== 'combat' || r.active || r.player !== active) continue;
    r.active = true;
    begun.add(r.id);
  }
  // CR 724.1a: one line, for the effect that works now, when it is one of those that just began
  const w = begun.size > 0 ? workingRecord(g.s, active) : undefined;
  if (w !== undefined && begun.has(w.id)) g.log(`${g.player(w.controller).name} controls ${g.player(w.player).name} during this combat phase (${w.sourceName}).`, { rules: RULES_COMBAT, level: 'info' });
}

/** The combat phase ends (CR 500.5a, core/steps.ts#endCombatPhase): the active combat records end. */
export function playerControlAtCombatEnd(g: Game): void {
  drop(g, (r) => r.during === 'combat' && r.active === true);
}

/**
 * edh-k-42 (CR 724.1, 724.5, 608.2; Word of Command: "You control that player until ~ finishes resolving."): `controller` controls `player` from now until the spell or ability `stack`
 * finishes resolving (core/resolve.ts#resolveTopOfStack calls endResolutionControl): an active record `during: 'resolving'`, the newest one working (CR 724.1a).
 */
export function addResolutionControl(g: Game, controller: PlayerId, player: PlayerId, stack: string, sourceName: string): void {
  const rec: PlayerControlRec = { id: `pc${g.newEffectId()}`, controller, player, during: 'resolving', stack, timestamp: g.newTimestamp(), active: true, sourceName };
  g.s.playerControl = [...(g.s.playerControl ?? []), rec];
  g.log(`${g.player(controller).name} controls ${g.player(player).name} until ${sourceName} finishes resolving.`, { rules: ['CR 724.1', 'CR 724.5'], level: 'action' });
}

/** edh-k-42: the stack object `stack` finished resolving: the control it gave ends (no other record is touched). Not called when a decision is pending (the record stays in the suspended state). */
export function endResolutionControl(g: Game, stack: string): void {
  drop(g, (r) => r.during === 'resolving' && r.stack === stack);
}
