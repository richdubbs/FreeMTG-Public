/**
 * Why a creature can't attack or block now, for a click on it while attackers or blockers are declared (CR 508.1a-c, 509.1a-b). The engine's own checks
 * (`attackDenial`, `blockDenial`) are asked through the view, so the words are the engine's: summoning sickness (CR 302.6), defender (CR 702.3b), tapped,
 * "can't attack" / "can't block" effects, flying and the other evasion abilities.
 */
import { attackDenial, blockDenial, charsOfObject, type GameView, type ObjectId, type PlayerId } from '@openmtg/engine';
import { defOf, stateOfView } from '../board/model';
import { crewAmount, faceUp, stationThresholds } from '../cards/objectStatus';
import { isPlayer, objectName, playerName } from './names';

const cite = (_rules: readonly string[]): string => '';

/** The player's creatures on the battlefield that are not among `offered`: a click on one only says why it can't be chosen. */
export function unofferedCreatures(view: GameView, player: PlayerId, offered: readonly ObjectId[]): ObjectId[] {
  const s = stateOfView(view);
  return view.zones.battlefield.filter((id) => {
    const o = view.objects[id];
    if (!o || o.controller !== player || offered.includes(id)) return false;
    try {
      const c = charsOfObject(s, o);
      return c.types.includes('Creature') || c.subtypes.includes('Vehicle') || c.subtypes.includes('Spacecraft'); // a Vehicle or Spacecraft that is no creature now says why (notCreature)
    } catch {
      return false;
    }
  });
}

/**
 * Why a Vehicle or Spacecraft that is not a creature now can't attack or block (CR 508.1a, 509.1a): a Vehicle becomes an artifact creature only when it is
 * crewed (CR 702.122a), a Spacecraft only once it has enough charge counters (CR 702.184a). Null for anything else.
 */
export function notCreature(view: GameView, id: ObjectId, verb: 'attack' | 'block'): string | null {
  const o = view.objects[id];
  if (!o) return null;
  let c;
  try {
    c = charsOfObject(stateOfView(view), o);
  } catch {
    return null;
  }
  if (c.types.includes('Creature')) return null;
  const def = defOf(view, o);
  const face = def ? faceUp(def, o) : 0;
  const before = verb === 'attack' ? 'before attackers are declared, in a main phase or at the beginning of combat' : 'before blockers are declared';
  if (c.subtypes.includes('Vehicle')) {
    const n = def ? crewAmount(def, face) : null;
    return `It isn't a creature, so it can't ${verb}: crew it ${n !== null ? `(Crew ${n}: tap creatures you control with total power ${n} or more) ` : ''}${before}.`;
  }
  if (c.subtypes.includes('Spacecraft')) {
    const at = def ? stationThresholds(def, face)?.creatureAt ?? null : null;
    const has = o.counters['charge'] ?? 0;
    return at !== null
      ? `It isn't a creature yet, so it can't ${verb}: it becomes an artifact creature at ${at} charge counters and has ${has} (station).`
      : `It isn't a creature, so it can't ${verb}.`;
  }
  return null;
}

/** Why `id` can't attack now, in the engine's words; a generic line when the engine finds nothing against the creature itself. */
export function attackRefusal(view: GameView, id: ObjectId): string {
  const s = stateOfView(view);
  const o = view.objects[id];
  const vehicle = notCreature(view, id, 'attack');
  if (vehicle !== null) return vehicle;
  try {
    if (o) {
      const d = attackDenial(s, o, charsOfObject(s, o));
      if (d) return `${d.message}${cite(d.rules)}`;
    }
  } catch {
    // the view lacks something the check reads: the generic line
  }
  return 'It can\'t attack in this combat.';
}

/**
 * Why `blocker` can't block `attacker` (or, without an attacker, any of `attackers`), in the engine's words. A pair the engine allows by itself but does not
 * offer is one an attacker needs more blockers for than can block it (menace, CR 702.111b; "except by three or more", CR 509.1b).
 */
export function blockRefusal(view: GameView, blocker: ObjectId, attackers: readonly ObjectId[]): string {
  const s = stateOfView(view);
  const b = view.objects[blocker];
  const vehicle = notCreature(view, blocker, 'block');
  if (vehicle !== null) return vehicle;
  try {
    if (b) {
      const bc = charsOfObject(s, b);
      for (const a of attackers) {
        const ao = view.objects[a];
        if (!ao) continue;
        const d = blockDenial(s, b, bc, ao, charsOfObject(s, ao), b.controller);
        if (d) return `${d.message}${cite(d.rules)}`;
      }
      if (attackers.length === 1) return 'That attacker needs more blockers than can block it.';
    }
  } catch {
    // the view lacks something the check reads: the generic line
  }
  return 'It can\'t block in this combat.';
}

/** A few words for why `id` can't attack now, for the list under the attackers question (CR 302.6, 702.3b, 508.1a); null when there is no short form. */
export function shortAttackReason(view: GameView, id: ObjectId): string | null {
  if (notCreature(view, id, 'attack') !== null) return 'not a creature now';
  const s = stateOfView(view);
  const o = view.objects[id];
  if (!o) return null;
  try {
    const d = attackDenial(s, o, charsOfObject(s, o));
    if (!d) return null;
    if (d.rules.includes('CR 302.6')) return 'summoning sick';
    if (d.rules.includes('CR 702.3b')) return 'defender';
    if (/tapped/i.test(d.message)) return 'tapped';
  } catch {
    // the view lacks something the check reads: no short form
  }
  return null;
}

/**
 * The line under the attackers question naming the player's creatures that are not offered, each with a short reason, e.g. "Can't attack now: Grizzly Bears
 * (summoning sick), Wall of Wood ×2 (defender). Click one on the table to see why." Null when every creature is offered.
 */
export function cantAttackLine(view: GameView, player: PlayerId, offered: readonly ObjectId[]): string | null {
  const ids = unofferedCreatures(view, player, offered);
  if (ids.length === 0) return null;
  const groups = new Map<string, number>();
  for (const id of ids) {
    const r = shortAttackReason(view, id);
    const key = `${objectName(view, id)}\u0000${r ?? ''}`;
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  const parts = [...groups].map(([key, n]) => {
    const [name, r] = key.split('\u0000');
    return `${name}${n > 1 ? ` ×${n}` : ''}${r ? ` (${r})` : ''}`;
  });
  return `Can't attack now: ${parts.join(', ')}. Click one on the table to see why.`;
}

/**
 * In the player's own first main phase with nothing on the stack, the way to combat when one of their creatures could attack: passing priority moves the game
 * on to the beginning of combat and the declare attackers step (CR 117.4, 500.2, 506.1, 508.1). Null otherwise.
 */
export function attackRouteLine(view: GameView, player: PlayerId): string | null {
  if (view.viewer !== player || view.turn.activePlayer !== player || view.turn.step !== 'main1' || view.zones.stack.length > 0) return null;
  const s = stateOfView(view);
  const ready = view.zones.battlefield.some((id) => {
    const o = view.objects[id];
    if (!o || o.controller !== player) return false;
    try {
      const c = charsOfObject(s, o);
      return c.types.includes('Creature') && attackDenial(s, o, c) === null;
    } catch {
      return false;
    }
  });
  return ready ? 'To attack, press Pass priority: the game moves on to combat and asks which creatures attack.' : null;
}

/**
 * In the player's own declare blockers step with an empty stack (after the other players declared blockers, CR 509.1, 509.1h): each attacker of theirs, what
 * it attacks, and whether it was blocked and by what, e.g. "Your attack: Grizzly Bears (attacking Bob, blocked by Wall of Wood); 2 Grizzly Bears (attacking
 * Bob, not blocked)." Null otherwise.
 */
export function ownAttackLine(view: GameView, player: PlayerId): string | null {
  if (view.viewer !== player || view.turn.step !== 'declareBlockers' || view.turn.activePlayer !== player || view.zones.stack.length > 0) return null;
  const attackers = view.combat?.attackers ?? [];
  if (attackers.length === 0) return null;
  const name = (id: ObjectId) => (isPlayer(view, id) ? playerName(view, id) : objectName(view, id));
  const parts = attackers.map((a) => {
    const at = a.defender === null ? 'removed from combat' : `attacking ${name(a.defender)}`;
    const by = a.blockedBy.map((b) => objectName(view, b));
    const blocked = by.length > 0 ? `blocked by ${by.join(' and ')}` : a.blocked ? 'blocked' : 'not blocked';
    return `${objectName(view, a.id)} (${at}, ${blocked})`;
  });
  const counts = new Map<string, number>();
  for (const p of parts) counts.set(p, (counts.get(p) ?? 0) + 1);
  return `Your attack: ${[...counts].map(([p, n]) => (n > 1 ? `${n} ${p}` : p)).join('; ')}.`;
}

/**
 * The player's creatures that another card's rule keeps from attacking now (CR 508.1c: Ensnaring Bridge, Moat, Peacekeeper, Pacifism), said under the
 * chips without a click, grouped by the card: "Ensnaring Bridge keeps Hill Giant from attacking: "Creatures with power greater than the number of cards
 * in your hand can't attack." (Bob has 2 cards in hand.)". A rule that speaks of "your hand" counts its controller's hand, which is public (CR 402.3).
 * Tapped, summoning-sick and defender creatures are left to the click (their reason is not another card). Null when no card holds one back.
 */
export function heldBackLine(view: GameView, player: PlayerId, offered: readonly ObjectId[]): string | null {
  const s = stateOfView(view);
  const bySource = new Map<string, { text: string; names: string[] }>();
  for (const id of unofferedCreatures(view, player, offered)) {
    const o = view.objects[id];
    if (!o) continue;
    let message: string | undefined;
    try {
      message = attackDenial(s, o, charsOfObject(s, o))?.message;
    } catch {
      continue;
    }
    const m = /^Not allowed: "(.+)" \((.+)\)\.?$/.exec(message ?? '');
    if (!m) continue;
    const key = `${m[2]}\u0000${m[1]}`;
    const e = bySource.get(key) ?? { text: m[1]!, names: [] };
    e.names.push(objectName(view, id));
    bySource.set(key, e);
  }
  if (bySource.size === 0) return null;
  const parts: string[] = [];
  for (const [key, e] of bySource) {
    const source = key.split('\u0000')[0]!;
    let hand = '';
    if (/\byour hand\b/i.test(e.text)) {
      const owner = view.zones.battlefield.map((id) => view.objects[id]).find((x) => x && objectName(view, x.id) === source)?.controller;
      if (owner !== undefined) {
        const n = (view.zones.hand[owner] ?? []).length;
        hand = ` (${owner === player ? 'You have' : `${playerName(view, owner)} has`} ${n} card${n === 1 ? '' : 's'} in hand.)`;
      }
    }
    parts.push(`${source} keeps ${e.names.join(', ')} from attacking: "${e.text}"${hand}`);
  }
  return `${parts.join(' ')}`;
}
