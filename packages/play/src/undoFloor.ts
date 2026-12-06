/**
 * Which hot-seat actions can never be taken back (LocalConnection's undo floor). Undo exists to fix misclicks, so it may reverse only what CR 734.1
 * would let a player reverse: never an action that moved cards to or from a library, shuffled a library or revealed cards (CR 734.1, last sentence),
 * never an action that showed a player hidden cards (CR 400.2, 401.2), never a random result (a shuffle or a coin flip changes the RNG) and never
 * the end of the game (CR 104.1, 104.3a). M12: never a player leaving a multiplayer game that goes on (a concession or a
 * loss, CR 104.3a, 800.4a): the leave procedure removes what they owned and ends their effects, which no undo may give back.
 */
import { canSee, type GameObject, type GameState, type PlayerId } from '@openmtg/engine';

/** Objects in a hidden zone (CR 400.2) that `player` sees only because something showed them: a library card, another player's hand, a face-down card. */
function secretlySeen(state: GameState, player: PlayerId): Set<string> {
  const out = new Set<string>();
  for (const [id, o] of Object.entries(state.objects)) {
    if (!hiddenFrom(o, player)) continue;
    if (canSee(state, o, player)) out.add(id);
  }
  return out;
}

function hiddenFrom(o: GameObject, player: PlayerId): boolean {
  if (o.zone === 'library') return true;
  if (o.zone === 'hand') return o.owner !== player;
  return o.faceDown === true && o.controller !== player;
}

/** Who keeps a hidden card hidden from the others: a hand's owner, a face-down permanent's controller. */
function keeperOf(o: GameObject): PlayerId {
  return o.zone === 'hand' ? o.owner : o.controller;
}

/**
 * What `id` (an object of an earlier state) is in `next`: itself, or the object it became by moving (CR 400.7, `lki.newId`), or undefined once gone;
 * with the objects it was on the way there (each as it left its zone).
 */
function successorIn(next: GameState, id: string): { now: GameObject | undefined; between: GameObject[] } {
  const between: GameObject[] = [];
  let cur: string | undefined = id;
  for (let i = 0; cur !== undefined && i < 64; i++) {
    const o = next.objects[cur];
    if (o !== undefined) return { now: o, between };
    const lk: GameState['lki'][string] | undefined = next.lki[cur];
    if (i > 0 && lk !== undefined) between.push(lk.object);
    cur = lk?.newId;
  }
  return { now: undefined, between };
}

/**
 * Whether a card hidden from `player` in `prev` (another player's hand card or face-down permanent, not seen) became known to them in `next`: it moved
 * to a public zone, was turned face up, or left the battlefield face down (CR 708.9 reveals it), so they now know what it was (CR 400.2, 400.7). A card
 * the acting player kept hidden themselves (their own hand card cast or played, their own face-down permanent) is information they chose to give, so
 * it does not count; with no acting player known, every card counts.
 */
function hiddenCardBecameKnown(prev: GameState, next: GameState, player: PlayerId, actor: PlayerId | undefined): boolean {
  for (const o of Object.values(prev.objects)) {
    if (o.zone === 'library' || !hiddenFrom(o, player) || canSee(prev, o, player)) continue;
    if (actor !== undefined && keeperOf(o) === actor) continue;
    const { now, between } = successorIn(next, o.id);
    // a zone it passed through on the way, where it was not hidden from this player (a card discarded and returned in the same action)
    if (between.some((b) => !hiddenFrom(b, player))) return true;
    if (now === undefined) {
      if (o.kind === 'card' || o.faceDown === true) return true;
      continue;
    }
    // revealed as it left its zone, wherever it went (CR 708.9); only a face-down spell that resolves into a face-down permanent stays unknown
    if (o.faceDown === true && now.id !== o.id && !(o.zone === 'stack' && now.zone === 'battlefield' && now.faceDown === true)) return true;
    if (!hiddenFrom(now, player) || canSee(next, now, player)) return true;
  }
  return false;
}

function sameLibraries(prev: GameState, next: GameState): boolean {
  return prev.players.every((p) => {
    const a = prev.zones.library[p.id] ?? [];
    const b = next.zones.library[p.id] ?? [];
    return a.length === b.length && a.every((id, i) => b[i] === id);
  });
}

/**
 * Another player who passed priority inside the action with a spell or ability on the stack (the engine passes for a player who can do nothing, core/turn.ts
 * `shouldAutoPass`, and logs such a pass, `logPass`): the pass tells the actor that player had nothing to answer with (CR 400.2: their hand), and what
 * resolved after it happened because they passed (CR 117.4). Found from the log's pass lines, new or joined since `prev`.
 */
function passedWithStack(prev: GameState, next: GameState, actor: PlayerId): PlayerId | null {
  const last = prev.log.at(-1);
  const since = last?.seq ?? -1;
  for (let i = next.log.length - 1; i >= 0; i--) {
    const e = next.log[i]!;
    if (e.seq < since) break;
    const before = e.seq === since ? (last!.passes ?? []) : [];
    const other = e.passes?.find((q) => q !== actor && !before.includes(q));
    if (other !== undefined) return other;
  }
  return null;
}

/**
 * Why the action that turned `prev` into `next` can never be undone, with the rule; null when undo may reverse it. `actor` is the player who took the
 * action (the opponent's automatic passes run inside it). Conservative on purpose: when in doubt the action stays (a player can always play on; a
 * taken-back peek cannot be forgotten).
 */
export function irreversibleReason(prev: GameState, next: GameState, actor?: PlayerId): string | null {
  if (next.result) return 'The game is over (CR 104.1).';
  // M12 gaps (gap 6): explicit, not left to the library check below (the leave procedure takes the leaver's library out of the game too, CR 800.4a)
  const left = next.players.find((p) => p.hasLost && prev.players.some((q) => q.id === p.id && !q.hasLost));
  if (left) return `${left.name} left the game (CR 104.3a, CR 800.4a).`;
  if (prev.rng.some((w, i) => next.rng[i] !== w)) return 'A library was shuffled or a random result was decided (CR 734.1).';
  if (!sameLibraries(prev, next)) return 'Cards moved to or from a library (CR 734.1, CR 401.2).';
  for (const p of next.players) {
    const before = secretlySeen(prev, p.id);
    for (const id of secretlySeen(next, p.id)) if (!before.has(id)) return `${p.name} saw hidden cards (CR 734.1, CR 400.2).`;
    if (hiddenCardBecameKnown(prev, next, p.id, actor)) return `${p.name} saw hidden cards (CR 734.1, CR 400.2).`;
  }
  const passer = actor === undefined ? null : passedWithStack(prev, next, actor);
  if (passer !== null) return `${next.players.find((p) => p.id === passer)?.name ?? passer} passed priority with something on the stack (CR 117.3d, CR 734.1).`;
  return null;
}
