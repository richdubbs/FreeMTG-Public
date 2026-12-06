/**
 * "Start again from the start of turn N" for a game against the computer that broke (its game worker failed or stopped answering): found by its
 * connection, sealed or not, as the game screen holds it. A leaf module, so the game screen does not load the worker's code for it.
 */
import type { GameConnection } from './GameConnection';

export interface RestartOffer {
  /** Where starting again would take the game now (the turn, the moves kept and lost), or null when it cannot (it plays on normally, or is over). */
  point(): { readonly turn: number; readonly keep: number; readonly lost: number } | null;
  /** Stop this game and start it again from that point: the new game's sealed connection, and whether its worker started. */
  restart(): { connection: GameConnection; ready: Promise<boolean> };
}

const offers = new WeakMap<object, RestartOffer>();

/** Register the offer on each form of the game's connection. */
export function registerRestart(connections: readonly object[], offer: RestartOffer): void {
  for (const c of connections) offers.set(c, offer);
}

/** The offer for the game on `connection`, or null for a game that cannot start again (hot-seat, online, a replay). */
export function restartOfferFor(connection: object): RestartOffer | null {
  return offers.get(connection) ?? null;
}
