/**
 * @openmtg/ai: a heuristic AI opponent. Pure and deterministic: no I/O, no Math.random, no Date. It reads only the view the engine gives the bot's player
 * (`viewFor(state, player)`), so it never uses hidden information (CR 400.2), and it answers every decision the engine can pend with a legal action.
 *
 *   const view = viewFor(state, botPlayer);
 *   const action = chooseAction(view, view.pending!, 'bot-seed');
 *   state = applyAction(state, action).state;
 */
import { decidingPlayer, readingStable, type Action, type Decision, type GameState, type GameView, type StopSettings } from '@openmtg/engine';
import { answer } from './answers';
import { makeCtx } from './context';
import { withCounts } from './intent';
import { countOf } from './readings';
import { holdsNow } from './conditions';
import { choosePriority, rankedPlays } from './priority';

/** The energy counters a player has (CR 107.14, 122.1), the bot's own when `you` is unset. */
function energyOf(ctx: ReturnType<typeof makeCtx>, you: string | undefined): number {
  return ctx.view.players.find((p) => p.id === (you ?? ctx.me))?.counters?.energy ?? 0;
}

/**
 * The bot's action for `decision`, which must be the view's pending decision for the view's player. The same view, decision and seed always give the same
 * action. Throws if the decision is not the bot's to make.
 */
export function chooseAction(view: GameView, decision: Decision, seed: string): Action {
  // std-control-3 (CR 724.5): a bot that controls another player makes that player's decisions (the action names that player, `decision.player`)
  if (view.viewer !== decidingPlayer(decision)) throw new Error(`chooseAction: the decision belongs to ${decidingPlayer(decision)}, but the view is ${view.viewer ?? 'a spectator'}'s`);
  if (view.result) throw new Error('chooseAction: the game is over.');
  // A view never changes, so it is held still for the whole decision: the engine then works out characteristics, mana sources and what a triggered mana
  // ability adds (Wild Growth, read on a copy of the game) once, not once for every play the bot scores. On a large board that is a second, not a minute.
  return readingStable(view as unknown as GameState, () => chooseHeld(view, decision, seed));
}

/** `chooseAction`'s choice, made while the view is held still. */
function chooseHeld(view: GameView, decision: Decision, seed: string): Action {
  const ctx = makeCtx(view, decision, seed);
  return withCounts((you) => (of) => countOf(you === undefined ? ctx : { ...ctx, me: you }, of), (): Action => { // "equal to the number of ..." is read from the game (intent.ts#qty)
    if (decision.kind === 'priority') return choosePriority(ctx);
    const a = answer(ctx, decision);
    if (a === null) return { type: 'cancel', player: decision.player }; // CR 734.1
    return { type: 'answer', player: decision.player, decisionId: decision.id, answer: a };
  }, (you) => energyOf(ctx, you), (you) => (c) => holdsNow(you === undefined ? ctx : { ...ctx, me: you }, c));
}

/** For tests and debugging: the bot's ranked priority plays (highest score first), without choosing. */
export function explainPriority(view: GameView, seed: string): { label: string; score: number }[] {
  if (!view.pending || view.pending.kind !== 'priority' || view.viewer !== decidingPlayer(view.pending)) return [];
  const ctx = makeCtx(view, view.pending, seed);
  return withCounts((you) => (of) => countOf(you === undefined ? ctx : { ...ctx, me: you }, of), () => rankedPlays(ctx).map(({ label, score }) => ({ label, score })), (you) => energyOf(ctx, you), (you) => (c) => holdsNow(you === undefined ? ctx : { ...ctx, me: you }, c));
}

/**
 * Stops the bot wants (CR 117; the engine's Arena-style auto-pass skips any other step where it has nothing to do): its main phases and its combat after
 * blocks on its own turn; the opponent's upkeep, declare attackers and blockers steps and end step for instants.
 */
export const AI_STOPS: StopSettings = {
  ownTurn: ['main1', 'declareBlockers', 'main2'],
  opponentTurn: ['upkeep', 'declareAttackers', 'declareBlockers', 'end'],
  fullControl: false,
  // asked also when a sacrifice outlet that makes mana (Ashnod's Altar) is all it could use: `plays.ts#manaOutletUseful` decides whether it is worth it
  manaOutlets: true,
};
