/**
 * edh-h-7 (CR 305.1, 101.2, 601.2a, 400.7; Rock Jockey): the static ability "You can't play lands if ~ was cast this turn.", in its one exact form: while the permanent was cast
 * (not put onto the battlefield another way) and entered the battlefield this turn (a spell cast this turn has resolved this turn; a new object after a zone change was not cast),
 * the named player (the card's controller on Rock Jockey) can't play lands. Null for any other static ability. CR cites from memory: unverified.
 */
import type { PlayerRef, StaticAbilityDef } from '../types/ability';
import { K } from './kernel';
import type { RenderState } from './state';

const canon = (v: unknown): string => JSON.stringify(v);

export function cantPlayLandsIfSelfCastThisTurn(def: StaticAbilityDef, st: RenderState): string | null {
  if (def.zone !== undefined || def.otherwise !== undefined || def.keyword !== undefined || def.chosenMode !== undefined || def.effects.length !== 1) return null;
  if (canon(def.condition) !== canon({ cond: 'all', of: [{ cond: 'wasCast' }, { cond: 'matches', object: { ref: 'self' }, filter: { enteredThisTurn: true } }] })) return null;
  const e = def.effects[0]!;
  if (e.s !== 'restrict' || canon({ ...e, subject: null }) !== canon({ s: 'restrict', subject: null, mode: 'cant', action: 'playLand' })) return null;
  return `${K.player(e.subject as PlayerRef, st, 'subject').text} can't play lands if ~ was cast this turn.`;
}
