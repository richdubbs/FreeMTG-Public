/**
 * edh-b-54 (Commander group B): op handlers in a table of their own (design 5.2: `op:<op>` is a capability because it has a handler here AND a renderer).
 * Ops: putInTurn (CR 101.4, 608.2c, 110.2a; Eureka, Hypergenesis).
 */
import type { ObjectId, PlayerId } from '../../types/ids';
import { auraCanEnchantPlayer, enchantRestriction } from '../../rules/attachment';
import { charsOfObject } from '../../rules/characteristics';
import type { OpHandlers } from '../api';
import { notesOf } from '../manual';
import { currentObjs, resolveObjs, resolvePlayers } from '../refs';
import { runSteps } from '../run';
import { NOTHING } from './zones-util';
import type { Game } from '../../core/game';
import { cardLine, seenPublicly, seersOf } from '../../core/view';

/** A card that could not be put stays in the hand, a hidden zone: it is named only to the players who can see it there (CR 400.2, 402.3). */
function stayLine(g: Game, pick: ObjectId, p: PlayerId, source: string): void {
  const o = g.s.objects[pick];
  const stays = (what: string): string => `${what} can't be put onto the battlefield; it stays in ${g.player(p).name}'s hand (${source}).`;
  const line = cardLine(g.s, o ? seersOf(g.s, o) : [], stays(g.nameOf(pick)), stays('A card'), o !== undefined && seenPublicly(g.s, o));
  g.log(line.text, { ...(line.privateText ? { privateText: line.privateText } : {}), rules: ['CR 303.4f', 'CR 608.2c'], level: 'info' });
}

export const EDH_B54_HANDLERS: OpHandlers = {
  /**
   * CR 101.4, 608.2c, 110.2a (Eureka: "Starting with you, each player may put a permanent card from their hand onto the battlefield. Repeat this process until no one puts a card onto the
   * battlefield."; rulings 2004-10-04: the process ends when all players in sequence, starting with you, choose not to put a card; a player who declined may put a card the next time
   * round; Hypergenesis ruling 2021-03-19: the permanents enter one after another): the players in turn order from `startingWith` (players who left are skipped, CR 800.4a), round after
   * round, each may put one card of the description from their own hand onto the battlefield under their control (one move each: an Aura is attached as it enters, CR 303.4f; nothing is
   * cast). A card that could not be put stays in the hand and is not offered again in that round. A whole round in which no card was put ends it. The count is the number of cards put.
   */
  putInTurn: (cx, st) => {
    const g = cx.g;
    const [start] = resolvePlayers(cx, st.startingWith);
    if (start === undefined) return NOTHING;
    const seats = g.s.players.map((p) => p.id);
    const at = Math.max(0, seats.indexOf(start));
    const order: PlayerId[] = [...seats.slice(at), ...seats.slice(0, at)];
    const source = notesOf(cx).sourceName;
    const before = cx.iterating;
    let put = 0;
    try {
      for (let round = 0; round < 10000; round++) {
        let progress = false;
        for (const p of order) {
          if (g.s.players.find((x) => x.id === p)?.hasLost !== false) continue;
          cx.iterating = p;
          const stuck = new Set<ObjectId>();
          for (;;) {
            const ids = currentObjs(cx, resolveObjs(cx, { ref: 'each', filter: { ...st.filter, zone: 'hand', owner: { ref: 'iterating' } } })).map((h) => h.id).filter((id) => g.s.objects[id]?.zone === 'hand' && !stuck.has(id));
            if (ids.length === 0) break;
            const [pick] = g.choose({ kind: 'chooseObjects', player: p, prompt: `${source}: you may put a card from your hand onto the battlefield.`, options: ids, min: 0, max: 1, rules: ['CR 608.2c', 'CR 101.4'] }).ids;
            if (pick === undefined) break;
            // (review; CR 303.4f, as effects/handlers/control.ts#auctionHandler): an Aura that enchants a player (a Curse) is put attached to a player its controller chooses among those it
            // can enchant; with none, it can't be put
            const o = g.s.objects[pick];
            const kw = o === undefined ? undefined : enchantRestriction(charsOfObject(g.s, o));
            let enchanted: PlayerId | undefined;
            if (o !== undefined && kw?.player !== undefined) {
              const entering = { ...o, controller: p };
              const hosts = g.s.players.map((x) => x.id).filter((q) => auraCanEnchantPlayer(g.s, entering, kw, q));
              enchanted = hosts.length <= 1 ? hosts[0] : g.choose({ kind: 'chooseOption', player: p, prompt: `Choose the player ${g.nameOf(pick)} enchants as it enters the battlefield.`, min: 1, max: 1, options: hosts.map((q) => ({ id: q, label: g.player(q).name })), rules: ['CR 303.4f'] }).ids[0] as PlayerId;
              if (enchanted === undefined) {
                stuck.add(pick);
                stayLine(g, pick, p, source);
                continue;
              }
            }
            runSteps(cx, [{ op: 'move', what: { ref: 'fixed', objects: [{ id: pick, zone: 'hand' }] }, to: { zone: 'battlefield', controller: { ref: 'iterating' }, ...(enchanted !== undefined ? { attachedToPlayer: { ref: 'fixed', players: [enchanted] } } : {}) } }]);
            if (g.s.objects[pick]?.zone !== 'hand') {
              put++;
              progress = true;
              break;
            }
            stuck.add(pick); // it could not be put (an Aura with nothing to enchant): the player may put another card instead
            stayLine(g, pick, p, source);
          }
        }
        if (!progress) break;
      }
    } finally {
      if (before === undefined) delete cx.iterating;
      else cx.iterating = before;
    }
    return put > 0 ? { performed: true, count: put } : NOTHING;
  },
};
