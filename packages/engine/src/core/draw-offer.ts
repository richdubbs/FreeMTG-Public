/**
 * A draw by loop that the players agree on (CR 733.4, 104.4b). A loop in which
 * players keep choosing to pass (each could act, none does) is not a loop of mandatory actions, so the engine's own watch (core/turn.ts) never ends it while a
 * player is asked each round; when no player will break such a loop, the game is a draw. The player with priority proposes it (`Action` 'proposeDraw'); each
 * other player still in the game, in turn order, accepts or declines (a `drawOffer` decision). The game is a draw when every one of them accepts; the first
 * decline ends the proposal and the proposer has priority again, as before. A player proposes at most once a turn, and never while another player makes
 * their decisions (CR 724.5b, 724.6: the controller of a player can't make that player concede, nor agree to end the game).
 */
import { runMap } from './run-bookkeeping';
import { seatsInTurnOrder } from '../statics/seats';
import type { Action } from '../types/actions';
import type { PlayerId } from '../types/ids';
import type { Game } from './game';
import { IllegalAction } from './game';
import { drawGame } from './sba';
import { advance } from './turn';
import { controllerOfPlayer } from './player-control';

export const DRAW_OFFER_RULES: readonly string[] = ['CR 733.4', 'CR 104.4b'];

type ProposeDraw = Extract<Action, { type: 'proposeDraw' }>;

/** The other players still in the game, in turn order starting after `proposer`. */
function othersInTurnOrder(g: Game, proposer: PlayerId): PlayerId[] {
  const ids = seatsInTurnOrder(g.s);
  const at = ids.indexOf(proposer);
  return [...ids.slice(at + 1), ...ids.slice(0, at)].filter((p) => !g.player(p).hasLost);
}

/** Whether the proposal was made in a position the game had already been in at an earlier priority of the loop (core/loop-history.ts), by run. */
const EVIDENCE = runMap<boolean>();
export function noteDrawEvidence(g: Game, repeated: boolean): void {
  EVIDENCE.set(g, repeated);
}

/** Why `player` may not propose a draw now (the action is refused), or null. */
function drawOfferDenial(g: Game, player: PlayerId): string | null {
  if (g.player(player).turnStats.drawOffered === true) return 'You already proposed a draw this turn.';
  const others = othersInTurnOrder(g, player);
  if (others.length === 0) return 'There is no other player to agree.';
  // CR 724.5b: a player another player controls can't be made to agree to end the game by that player
  if ([player, ...others].some((p) => controllerOfPlayer(g.s, p) !== p)) return 'No draw can be agreed while a player controls another player.';
  return null;
}

/** Perform `proposeDraw` (core/apply.ts#perform): ask each other player in turn order; a draw when all accept, else the proposer has priority again. */
export function performDrawOffer(g: Game, action: ProposeDraw): void {
  const proposer = action.player;
  const why = drawOfferDenial(g, proposer);
  if (why !== null) throw new IllegalAction(why, [...DRAW_OFFER_RULES]);
  const name = (p: PlayerId): string => g.player(p).name;
  g.player(proposer).turnStats.drawOffered = true;
  g.log(`${name(proposer)} proposes a draw: the game is in a loop that no player will stop.`, { rules: [...DRAW_OFFER_RULES], level: 'action' });
  for (const p of othersInTurnOrder(g, proposer)) {
    const ans = g.choose({
      kind: 'drawOffer', player: p, proposer, repeated: EVIDENCE.get(g) === true, rules: [...DRAW_OFFER_RULES],
      prompt: `${name(proposer)} proposes a draw: the game is in a loop that no player will stop. Accept the draw, or decline and play on.`,
    });
    if (!ans.accept) {
      g.log(`${name(p)} declines the draw.`, { rules: [...DRAW_OFFER_RULES], level: 'action' });
      advance(g); // the run cleared `pending`: the proposer has priority again, in the state they proposed in
      return;
    }
    g.log(`${name(p)} accepts the draw.`, { rules: [...DRAW_OFFER_RULES], level: 'action' });
  }
  drawGame(g, 'the players agreed that the game is in a loop that no player will stop', [...DRAW_OFFER_RULES]);
  advance(g);
}
