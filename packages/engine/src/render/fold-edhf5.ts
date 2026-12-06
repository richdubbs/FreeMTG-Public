/**
 * edh-f-5 (Commander group F, round edh-f-5): the folds of its readings, called from render/fold.ts#foldAt.
 *
 * `ifTopGraveyardCardPutOnLibrary` (CR 404.1, 404.2, 401.4, 608.2c; Guiding Spirit): "If the top card of target player's graveyard is a creature card, put that card on top of that
 * player's library.": an `if` on the one top card of one player's graveyard whose branch moves that very card (the same reference, lower/anaphora.ts#topGraveyardCondMention) on top
 * of its owner's library. A card in a player's graveyard is owned by that player (CR 404.2), so "that player's library" is its owner's library. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function ifTopGraveyardCardPutOnLibrary(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || s.guard !== undefined || s.else !== undefined || s.then.length !== 1 || Object.keys(s).some((k) => !['op', 'cond', 'then'].includes(k))) return null;
  const c = s.cond;
  if (c.cond !== 'matches' || c.object.ref !== 'topCards' || c.object.count !== 1 || c.object.zone !== 'graveyard' || c.object.fromBottom !== undefined) return null;
  const who = c.object.player.ref === 'you' ? 'your' : c.object.player.ref === 'target' ? "that player's" : null;
  if (who === null || Object.keys(c.object).some((k) => !['ref', 'player', 'count', 'zone'].includes(k))) return null;
  const m = s.then[0]!;
  if (m.op !== 'move' || !same(m.what, c.object) || !same(m.to, { zone: 'library', position: 'top' }) || Object.keys(m).some((k) => !['op', 'what', 'to'].includes(k))) return null;
  return { clauses: [plain(`if ${K.cond(c, st)}, put that card on top of ${who} library`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-f-5 (render/fold.ts#foldAt). */
export function foldEdhF5(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return ifTopGraveyardCardPutOnLibrary(list, i, st);
}
