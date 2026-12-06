/**
 * edh-b-49 (Commander group B): op handlers in a table of their own (design 5.2: `op:<op>` is a capability because it has a handler here AND a renderer).
 * Ops: bid (CR 608.2d, 101.4, 119.3; Illicit Auction, Mages' Contest, Pain's Reward); redistributeLife (CR 119.5, 608.2d; Reverse the Sands).
 */
import { seatsInTurnOrder } from '../../statics/seats';
import type { PlayerId } from '../../types/ids';
import type { OpHandlers } from '../api';
import { notesOf } from '../manual';
import { resolvePlayers } from '../refs';
import { proposeLifeChange, recordActed } from './lifedamage';
import { NOTHING } from './zones-util';

/** The highest number a player may bid (a bid is no payment, so it is not limited by a life total: rulings 2004-10-04, 2005-06-01). */
const MAX_BID = 1000000;

export const EDH_B49_HANDLERS: OpHandlers = {
  /**
   * CR 608.2d, 101.4 (Illicit Auction: "Each player may bid life for control of target creature. You start the bidding with a bid of 0. In turn order, each player may top the high bid. The
   * bidding ends if the high bid stands."; Pain's Reward ruling 2005-06-01: "Bidding continues until all players except the one with the current high bid have declined to top that bid.";
   * Illicit Auction ruling 2004-10-04: "This is a life loss and not a life payment so you can bid more life than you have."): the controller opens with `start` (a number of their choice
   * for 'any'); then, in turn order from the player after the opener, each bidder other than the high bidder may name a higher number; the bidding ends when every other bidder in a row
   * has declined. The high bidder is bound under `as`, the high bid is the variable `amountAs` and the step's count. Players who left the game take no part (CR 800.4a).
   */
  bid: (cx, st) => {
    const g = cx.g;
    const alive = (p: PlayerId): boolean => g.s.players.find((x) => x.id === p)?.hasLost === false;
    const opener = cx.controller;
    if (!alive(opener)) return NOTHING;
    const named = new Set<PlayerId>([opener, ...resolvePlayers(cx, st.who)]);
    const seats = seatsInTurnOrder(g.s);
    const at = Math.max(0, seats.indexOf(opener));
    const order = [...seats.slice(at + 1), ...seats.slice(0, at + 1)].filter((p) => named.has(p) && alive(p)); // turn order from the player after the opener; the opener last
    const source = notesOf(cx).sourceName;
    let high = st.start === 'any' ? g.choose({ kind: 'chooseNumber', player: opener, prompt: `${source}: choose your opening bid of life.`, min: 0, max: MAX_BID, rules: ['CR 608.2d'] }).n : st.start;
    let bidder = opener;
    g.log(`${g.player(opener).name} starts the bidding with a bid of ${high}.`, { rules: ['CR 608.2d'], level: 'action' });
    let declined = 0;
    for (let i = 0, guard = 0; order.length > 1 && declined < order.length - 1 && guard < 100000; i = (i + 1) % order.length, guard++) {
      const p = order[i]!;
      if (p === bidder) continue;
      const tops = high < MAX_BID && g.choose({ kind: 'yesNo', player: p, prompt: `${source}: the high bid is ${high} life (${g.player(bidder).name}). Top it?`, yesLabel: 'Top the bid', noLabel: 'Decline', rules: ['CR 608.2d', 'CR 101.4'] }).yes;
      if (!tops) {
        declined++;
        g.log(`${g.player(p).name} does not top the bid.`, { rules: ['CR 608.2d'], level: 'action' });
        continue;
      }
      high = g.choose({ kind: 'chooseNumber', player: p, prompt: `${source}: bid more than ${high} life.`, min: high + 1, max: MAX_BID, rules: ['CR 608.2d'] }).n;
      bidder = p;
      declined = 0;
      g.log(`${g.player(p).name} bids ${high}.`, { rules: ['CR 608.2d'], level: 'action' });
    }
    g.log(`The high bid stands: ${g.player(bidder).name} is the high bidder with ${high}.`, { rules: ['CR 608.2d'], level: 'action' });
    cx.bindings.set(st.as, { objects: [], players: [bidder], snapshots: {} });
    cx.vars.set(st.amountAs, high);
    return { performed: true, count: high };
  },
  /**
   * CR 119.5, 608.2d (Reverse the Sands; rulings 2004-12-01: "You choose which player gets which life total when the spell resolves."; "You can't split up a life total when you
   * redistribute it."): the chooser names any number of the players still in the game, then, player by player in turn order from the active player, which of the totals not yet given
   * out that player gets (the last one gets what is left). Every total is read before any changes, and all change at once: each player gains or loses the difference (CR 119.5), so "can't
   * gain life" and the like apply to each change. Fewer than two players chosen, or every player keeping their own total, changes nothing.
   */
  redistributeLife: (cx, st) => {
    const g = cx.g;
    const [chooser] = resolvePlayers(cx, st.who);
    if (chooser === undefined) return NOTHING;
    const source = notesOf(cx).sourceName;
    const everyone = g.apnap().filter((p) => g.s.players.find((x) => x.id === p)?.hasLost === false);
    if (everyone.length < 2) return NOTHING;
    const picked = g.choose({ kind: 'chooseOption', player: chooser, prompt: `${source}: choose any number of players whose life totals to redistribute.`, min: 0, max: everyone.length, options: everyone.map((p) => ({ id: p, label: `${g.player(p).name} (${g.player(p).life})` })), rules: ['CR 608.2d'] }).ids as PlayerId[];
    const players = everyone.filter((p) => picked.includes(p));
    if (players.length < 2) return NOTHING;
    const before = new Map(players.map((p) => [p, g.player(p).life] as const));
    const left = players.map((p) => before.get(p)!);
    const after = new Map<PlayerId, number>();
    for (const p of players) {
      const distinct = [...new Set(left)];
      const total = distinct.length === 1 ? distinct[0]! : Number(g.choose({ kind: 'chooseOption', player: chooser, prompt: `${source}: choose the life total ${g.player(p).name} gets.`, min: 1, max: 1, options: distinct.map((n) => ({ id: String(n), label: String(n) })), rules: ['CR 608.2d', 'CR 119.5'] }).ids[0]);
      after.set(p, total);
      left.splice(left.indexOf(total), 1);
    }
    const acted: PlayerId[] = [];
    for (const p of players) {
      const delta = after.get(p)! - before.get(p)!;
      if (delta !== 0) acted.push(...proposeLifeChange(cx, [p], delta > 0 ? 'gain' : 'loss', Math.abs(delta)));
    }
    g.log(`Life totals redistributed: ${players.map((p) => `${g.player(p).name} ${before.get(p)} -> ${after.get(p)}`).join(', ')}.`, { rules: ['CR 119.5'], level: 'action' });
    return { ...recordActed(cx, st.as, acted), performed: true };
  },
};
