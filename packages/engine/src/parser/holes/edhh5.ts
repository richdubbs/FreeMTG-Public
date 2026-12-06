/**
 * edh-h-5 (Commander group F, third wave, template code edhh5): a reading of the `Cond` hole (parser/holes/cond.ts#atoms).
 *  - "a player controls more creatures than each other player" (CR 109.4, 603.4, 101.4; Wild Mammoth): exactly one player still in the game controls the greatest number of the
 *    permanents of a plain description (no controller, owner or zone of its own: "controls" says whose and where), so that player controls more of them than each other player. A
 *    tie for the most is false. Stated as the number of the players who control the most (`controlsMost`, effects/refs.ts) being one.
 */
import type { Condition } from '../../types/ability';
import type { Alt, HoleCtx } from './core';
import { P, phraseAt } from './core';
import { npAlts } from './filter';

const W_A_PLAYER_CONTROLS_MORE = P('a player controls more');
const W_THAN_EACH_OTHER_PLAYER = P('than each other player');

export function edhh5CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const m = phraseAt(ctx, pos, W_A_PLAYER_CONTROLS_MORE);
  if (m < 0) return [];
  const out: Alt[] = [];
  for (const n of npAlts(ctx, m)) {
    if (n.number !== 'plural' || n.head === 'card' || n.head === 'spell' || n.head === 'ability' || n.head === 'stackObject') continue;
    const f = n.filter;
    if (f.controller !== undefined || f.owner !== undefined || f.zone !== undefined || f.other !== undefined) continue;
    const e = phraseAt(ctx, n.end, W_THAN_EACH_OTHER_PLAYER);
    if (e < 0) continue;
    const value: Condition = { cond: 'compare', left: { q: 'countPlayers', of: { ref: 'controlsMost', filter: f } }, op: '==', right: 1 };
    out.push({ end: e, value });
  }
  return out;
}
