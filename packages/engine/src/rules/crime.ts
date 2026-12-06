/**
 * FAST5X E20 (MX23): player-action events that are no keyword action of their own. Each one is reported as an `actionPerformed` event with a verb the trigger
 * normalizer turns into an `action` semantic event and the history records (triggers/normalize.ts, triggers/history.ts):
 *  - `commitCrime` (CR 700.13): a player commits a crime as they cast a spell, activate an ability or put a triggered ability on the stack and that spell or
 *    ability targets at least one opponent, a permanent, spell or ability an opponent controls, and/or a card in an opponent's graveyard. ONE crime per spell
 *    or ability, however many of its targets qualify. A copy is not cast, activated or put on the stack by a trigger (CR 707.10), so it commits no crime.
 *  - `expend` (CR 700.14): a player expends N if they pay a cost to cast a spell and the mana they spent this turn to cast spells was less than N before that
 *    payment and at least N after it. One event per payment carries both totals (`spent`); the `action` pattern's `n` is matched against them
 *    (triggers/match.ts), so each N is crossed once per turn at most. Mana spent on abilities does not count, and neither does a cost reduction (it is no mana).
 *  - `tap` (CR 701.26a): "you tap an untapped creature": a permanent became tapped by an effect or a cost of a player (`actor`): the tap op (the controller of the
 *    spell or ability) and the tap costs a player pays (rules/pay.ts). A creature tapped to attack is tapped by the game's turn-based action for its controller,
 *    not by "you"; that is no `tap` action. A mana ability's {T} cost, convoke and regeneration (CR 701.19a) do not report who tapped, so a `tap` pattern is
 *    supported only for a permanent an opponent controls (triggers/forms.ts), which none of them can tap.
 *  - `faceDilemma` (trek-2; CR 700.2, 601.2b, 602.2b, 603.3c; "face a dilemma" is a new term, its rule number unverified): "You face a dilemma as you choose one or
 *    more modes for a spell or ability" (Seven of Nine's reminder text): the player who chooses the modes of a spell being cast, an ability being activated or a
 *    triggered ability being put on the stack, once per such choice of one or more modes (actions/announce.ts#chooseModes). Modes picked at random are chosen by
 *    nobody, and a copy's modes are copied, not chosen (CR 707.10): neither is a dilemma.
 */
import type { Game } from '../core/game';
import type { ObjectId, PlayerId } from '../types/ids';
import type { GameState, TargetChoice } from '../types/state';
import { controllerOf } from './characteristics';

/** CR 700.13: does one target make its spell or ability, controlled by `controller`, a crime? */
export function isCrimeTarget(g: Game, controller: PlayerId, t: TargetChoice): boolean {
  const s = g.s;
  const opponent = (p: PlayerId | undefined): boolean => p !== undefined && p !== controller && s.players.some((x) => x.id === p);
  if (t.kind === 'player') return opponent(t.id);
  const o = s.objects[t.id];
  if (!o) return false;
  // CR 700.13: a permanent, spell or ability an opponent controls (CR 108.4a: a card in a graveyard has no controller; its owner is whose graveyard it is in)
  if (o.zone === 'battlefield' || o.zone === 'stack') return opponent(controllerOf(s, o));
  if (o.zone === 'graveyard') return opponent(o.owner);
  return false; // a card in exile, a hand or a library is none of the three
}

/**
 * CR 700.13: report the crime committed by putting the spell or ability `stackId` (with its chosen targets) on the stack, if it is one. Called right after its
 * targets became targets (actions/cast.ts, actions/activate.ts, triggers/stack.ts), never for a copy (rules/stack-objects.ts).
 */
export function emitCrime(g: Game, stackId: ObjectId, controller: PlayerId, targets: readonly (readonly TargetChoice[])[]): void {
  if (g.s.objects[stackId]?.stack?.isCopy === true) return; // CR 707.10: a copy isn't cast
  if (!targets.flat().some((t) => isCrimeTarget(g, controller, t))) return;
  g.emit({ type: 'actionPerformed', verb: 'commitCrime', actor: controller });
  if (crimeMatters(g.s, controller)) g.log(`${g.player(controller).name} commits a crime.`, { rules: ['CR 700.13'], level: 'info' });
}

/**
 * Per definition: whose crimes it mentions ("whenever you commit a crime", "whenever an opponent commits a crime", "if you've committed a crime this turn"):
 * the `actor` of each `commitCrime` pattern ('you', 'opponent', or 'any' for any other player predicate). Empty when it mentions none. A memo of frozen data.
 */
const DEF_CRIME_ACTORS = new WeakMap<object, readonly string[]>();
function crimeActors(def: object): readonly string[] {
  let r = DEF_CRIME_ACTORS.get(def);
  if (r !== undefined) return r;
  const found = new Set<string>();
  if (JSON.stringify(def).includes('"commitCrime"')) {
    const walk = (x: unknown): void => {
      if (Array.isArray(x)) { for (const y of x) walk(y); return; }
      if (x === null || typeof x !== 'object') return;
      const o = x as Record<string, unknown>;
      if (o['verb'] === 'commitCrime') found.add(o['actor'] === 'you' || o['actor'] === 'opponent' ? o['actor'] : 'any');
      for (const v of Object.values(o)) walk(v);
    };
    walk(def);
  }
  DEF_CRIME_ACTORS.set(def, (r = [...found]));
  return r;
}

/**
 * Is the crime of `criminal` worth a log line: does a permanent, a spell or ability on the stack, a card in the command zone or a graveyard, or a delayed
 * trigger mention crimes by that player (from the point of view of its controller, or its owner for a card in a graveyard or the command zone)? Otherwise the
 * crime is only an event (the turn's history still records it), and the line would follow almost every targeted spell for nothing.
 */
export function crimeMatters(s: GameState, criminal: PlayerId): boolean {
  const cares = (def: object | undefined, holder: PlayerId): boolean => def !== undefined && crimeActors(def).some((a) => a === 'any' || (a === 'you') === (holder === criminal));
  for (const zone of ['battlefield', 'stack'] as const) {
    for (const id of s.zones[zone]) {
      const o = s.objects[id];
      if (o !== undefined && cares(s.defs[o.defId], controllerOf(s, o))) return true;
    }
  }
  const owned = [...s.zones.command, ...s.players.flatMap((p) => s.zones.graveyard[p.id] ?? [])]; // Forsaken Miner: "return this card from your graveyard"
  for (const id of owned) {
    const o = s.objects[id];
    if (o !== undefined && cares(s.defs[o.defId], o.owner)) return true;
  }
  return s.delayedTriggers.some((t) => cares(t, t.controller));
}

/** trek-2 (CR 700.2): `player` faced a dilemma: they chose one or more modes for a spell or ability (actions/announce.ts#chooseModes). */
export function emitDilemma(g: Game, player: PlayerId): void {
  // an event only: the chosen modes are said by the cast or trigger line itself (actions/cast.ts)
  g.emit({ type: 'actionPerformed', verb: 'faceDilemma', actor: player });
}

/**
 * CR 700.14: the mana `player` spent to cast a spell (`amount` mana units, paid now) is added to what they spent this turn to cast spells; the change is
 * reported for "whenever you expend N" (nothing when no mana was spent).
 */
export function recordSpellMana(g: Game, player: PlayerId, amount: number): void {
  const stats = g.player(player).turnStats;
  const before = stats.manaSpentOnSpells ?? 0;
  if (amount <= 0) return;
  const after = before + amount;
  stats.manaSpentOnSpells = after;
  g.emit({ type: 'actionPerformed', verb: 'expend', actor: player, spent: { before, after } });
}
