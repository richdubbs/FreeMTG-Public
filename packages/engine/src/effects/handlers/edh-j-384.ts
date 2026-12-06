/**
 * edh-j-384: op handlers in a table of their own (design 5.2: `op:<op>` is a capability because it has a handler here AND a renderer).
 * Ops: exileTopContest (CR 701.20, 202.3; Timesifter).
 */
import type { PlayerId } from '../../types/ids';
import type { OpHandlers } from '../api';
import { charsOfObject } from '../../rules/characteristics';
import { showCards } from '../../core/zones';
import { performAction } from '../perform';
import { allPlayers, logAction, moveAsAction, playerName, playersOf } from './cards-util';
import { bindAs, NOTHING } from './zones-util';

/** edh-n-37: the forms of `exileTopContest` this handler runs (model/cap-walk.ts). */
export const OP_FORMS: readonly string[] = ['op:exileTopContest.reveal' /* Psychic Battle, CR 701.20a, 202.3 */];

export const EDH_J384_HANDLERS: OpHandlers = {
  /**
   * "Each player exiles the top card of their library. The player who exiled the card with the greatest mana value ... If two or more players' cards are tied for greatest, the tied players
   * repeat this process until the tie is broken." (Timesifter; CR 701.20, 202.3, ruling 2004-10-04): every player of `who` exiles the top card of their library; a player with no card to
   * exile is out (they can't be the one with the greatest). The players whose card has the greatest mana value (a land is 0) go on; when two or more are tied, only they exile again, until
   * one is left. `as` binds that player (nobody when no card was exiled at all).
   */
  exileTopContest: (cx, st) => {
    const g = cx.g;
    if (st.reveal === true) {
      // edh-n-37 (CR 701.20a, 202.3, 608.2c; Psychic Battle): everyone reveals the top card of their library (it stays there); one round, a tie leaves no winner
      const value = new Map<PlayerId, number>();
      for (const p of playersOf(cx, st.who).filter((x) => !g.player(x).hasLost)) {
        const top = g.s.zones.library[p]?.[0];
        if (top === undefined) { logAction(cx, `${playerName(g, p)} has no card to reveal.`, ['CR 701.20a'], undefined); continue; }
        showCards(g, [top], allPlayers(g));
        performAction(g, { verb: 'reveal', actor: p, objectId: top });
        const o = g.s.objects[top];
        if (o === undefined) continue;
        value.set(p, charsOfObject(g.s, o).manaValue);
        logAction(cx, `${playerName(g, p)} reveals ${g.nameOf(top)} (mana value ${value.get(p)}).`, ['CR 701.20a', 'CR 202.3']);
      }
      const best = value.size === 0 ? undefined : Math.max(...value.values());
      const top = [...value].filter(([, v]) => v === best).map(([p]) => p);
      if (top.length > 1) logAction(cx, `${top.map((p) => playerName(g, p)).join(' and ')} are tied for the greatest mana value (${best}).`, ['CR 608.2c']);
      bindAs(cx, st.as, [], top.length === 1 ? top : []);
      return top.length === 1 ? { performed: true, count: 1 } : NOTHING;
    }
    let contenders: PlayerId[] = playersOf(cx, st.who).filter((p) => !g.player(p).hasLost);
    let winner: PlayerId | undefined;
    for (let round = 0; round < 500 && contenders.length > 0; round++) {
      const value = new Map<PlayerId, number>();
      for (const p of contenders) {
        const top = g.s.zones.library[p]?.[0];
        if (top === undefined) { logAction(cx, `${playerName(g, p)} has no card to exile.`, ['CR 701.20'], undefined); continue; }
        const moved = moveAsAction(cx, { id: top, zone: 'library' }, 'exile', 'exile', p);
        if (moved === null) continue;
        const o = g.s.objects[moved.id];
        if (o === undefined) continue;
        value.set(p, charsOfObject(g.s, o).manaValue);
        logAction(cx, `${playerName(g, p)} exiles ${g.nameOf(moved.id)} (mana value ${value.get(p)}).`, ['CR 701.20', 'CR 202.3']);
      }
      if (value.size === 0) break;
      const best = Math.max(...value.values());
      const tied = contenders.filter((p) => value.get(p) === best);
      if (tied.length === 1) { winner = tied[0]; break; }
      contenders = tied;
      logAction(cx, `${tied.map((p) => playerName(g, p)).join(' and ')} are tied for the greatest mana value (${best}) and repeat the process.`, ['CR 701.20']);
    }
    bindAs(cx, st.as, [], winner === undefined ? [] : [winner]);
    return winner === undefined ? NOTHING : { performed: true, count: 1 };
  },
};
