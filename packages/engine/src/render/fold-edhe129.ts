/**
 * edh-e-129 (Commander group E; code edhe129): the folds of its templates (parser/templates/zz-cloud/edh-e-129.json), called from render/fold.ts#foldAt. Each applies only when every
 * part is exactly what the idiom says.
 */
import type { EffectStep } from '../types/ability';
import { acting } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { restOfGroup } from './refs';
import type { RenderState } from './state';
import { alt } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `playerPutsHitRestGraveyard` (CR 701.20a, 608.2c, 110.2a, 400.3, 404.1; Oath of Druids, eff.edhe129.player.putsHit.bf.restGraveyard): after "The first player may reveal cards from the top of
 * their library until they reveal a creature card. If the first player does, ...": "that player puts that card onto the battlefield and all other cards revealed this way into their
 * graveyard." The card the reveal stopped at goes onto the battlefield under its owner's control (the library is its owner's) and the other revealed cards, still in that library, go into
 * their owner's graveyard. Only the two moves, only in the Oath wording (the state flag the Oath program sets, render/program.ts#chosenOath).
 */
function playerPutsHitRestGraveyard(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (st.firstPlayer !== true || a?.op !== 'move' || b?.op !== 'move' || a.what.ref !== 'bound' || b.what.ref !== 'each') return null;
  if ([a, b].some((s) => s.guard !== undefined || s.as !== undefined || s.until !== undefined || s.link !== undefined || s.remember !== undefined)) return null;
  if (!same(a.to, { zone: 'battlefield', controller: 'owner' }) || !same(b.to, { zone: 'graveyard' })) return null;
  const rest = restOfGroup(b.what.filter);
  if (rest === null || rest.chosen !== a.what.name) return null;
  const that = K.obj(a.what, st, 'object');
  if (that.plural) return null;
  const restText = K.obj(b.what, st, 'object').text;
  const text = `puts ${alt(that.text, 'that card')} onto the battlefield and ${alt(restText, 'all other cards revealed this way')} into their graveyard`;
  const sub = alt(`that player ${text}`, `the player ${text}`);
  return { clauses: [acting('x', sub, sub, { standalone: true })], consumed: 2 };
}

/** The folds of edh-e-129 (render/fold.ts#foldAt). */
export function foldEdhE129(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return playerPutsHitRestGraveyard(list, i, st);
}
