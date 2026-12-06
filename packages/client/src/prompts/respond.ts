/**
 * Lines for the priority question when the player may answer something another player did: what is attacking in the declare attackers and declare
 * blockers steps (CR 508.1, 509.1), and what passing does to the other player's spell or ability on top of the stack (CR 117.4, 405.5).
 */
import type { GameView, ObjectId, PlayerId } from '@openmtg/engine';
import { isPlayer, objectName, playerName } from './names';
import { stackItems } from '../board/model';

/**
 * The attackers, what each attacks and, once blockers are declared, what blocks it, for a player other than the attacking one, in the declare attackers or
 * declare blockers step with an empty stack. "Nothing is attacking" when no creature attacked (CR 508.8) or every attacker has left combat (CR 506.4). Null otherwise (the top-of-stack line then says
 * what is being answered).
 */
export function attackersLine(view: GameView, player: PlayerId): string | null {
  const step = view.turn.step;
  if (step !== 'declareAttackers' && step !== 'declareBlockers') return null;
  if (view.turn.activePlayer === player || view.zones.stack.length > 0) return null;
  const attackers = view.combat?.attackers ?? [];
  if (attackers.length === 0) {
    return view.combat?.attacked ? 'Nothing is attacking any more: the attackers have left combat.' : `Nothing is attacking: ${playerName(view, view.turn.activePlayer)} attacked with no creatures.`;
  }
  const name = (id: ObjectId) => (id === player ? 'you' : isPlayer(view, id) ? playerName(view, id) : objectName(view, id));
  const parts = attackers.map((a) => {
    const at = a.defender === null ? 'removed from combat' : `attacking ${name(a.defender)}`;
    const by = a.blockedBy.map((b) => objectName(view, b));
    const blocked = step !== 'declareBlockers' ? '' : by.length > 0 ? `, blocked by ${by.join(' and ')}` : a.blocked ? ', blocked' : ', not blocked';
    return `${objectName(view, a.id)} (${at}${blocked})`;
  });
  // identical attackers (three Grizzly Bears attacking you, none blocked) are one entry with a count
  const counts = new Map<string, number>();
  for (const p of parts) counts.set(p, (counts.get(p) ?? 0) + 1);
  return `Attacking now: ${[...counts].map(([p, n]) => (n > 1 ? `${n} ${p}` : p)).join('; ')}.`;
}

/**
 * Who blocks whom, where attackersLine says nothing: for the attacking player once blockers are declared (the declare blockers step, CR 509.2), and for
 * every player in the combat damage step (CR 510). Each attacker with what it attacks and its blockers, or "not blocked" (CR 509.1h); an attacker whose
 * blockers have all left combat stays blocked (CR 506.4, 509.1h). Identical entries are counted once. Null outside those steps or with no attacker.
 */
export function blocksLine(view: GameView, player: PlayerId): string | null {
  const step = view.turn.step;
  const attacking = view.turn.activePlayer === player;
  if (!(step === 'combatDamage' || (step === 'declareBlockers' && attacking))) return null;
  const attackers = view.combat?.attackers ?? [];
  if (attackers.length === 0) return null;
  const name = (id: ObjectId) => (id === player ? 'you' : isPlayer(view, id) ? playerName(view, id) : objectName(view, id));
  const parts = attackers.map((a) => {
    const at = a.defender === null ? 'removed from combat' : `attacking ${name(a.defender)}`;
    const by = a.blockedBy.map((b) => objectName(view, b));
    const blocked = by.length > 0 ? `blocked by ${by.length > 1 ? `${by.slice(0, -1).join(', ')} and ${by[by.length - 1]}` : by[0]}` : a.blocked ? 'blocked, its blockers are gone' : 'not blocked';
    return `${objectName(view, a.id)} (${at}, ${blocked})`;
  });
  const counts = new Map<string, number>();
  for (const p of parts) counts.set(p, (counts.get(p) ?? 0) + 1);
  return `${attacking ? 'Your attackers' : 'Blocks'}: ${[...counts].map(([p, n]) => (n > 1 ? `${n} ${p}` : p)).join('; ')}.`;
}

/**
 * With another player's spell or ability on top of the stack: what the two choices are. Passing lets it resolve once everyone passes; responding is
 * choosing one of the listed cards. Null when the top object is the player's own or the stack is empty.
 */
export function respondLine(view: GameView, player: PlayerId, canRespond: boolean): string | null {
  const top = view.zones.stack[view.zones.stack.length - 1];
  if (top === undefined) return null;
  const item = stackItems(view).find((i) => i.id === top);
  if (!item || item.controller === player) return null;
  const name = objectName(view, top);
  return canRespond
    ? `To respond to ${name}, choose one of your cards below. To let it resolve, press Pass priority.`
    : `Nothing of yours can respond to ${name} now: press Pass priority to let it resolve.`;
}
