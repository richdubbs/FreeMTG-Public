/**
 * edh-j-324 (Commander replacement worker, round edh-j-324): the folds of its templates (parser/templates/zz-cloud/edh-j-324.json), called from render/fold.ts#foldAt. Each applies only
 * when every part is exactly what the idiom says.
 *
 * `returnThoseFromGraveyard` (CR 400.3, 603.2c, 701.9a; Pure Intentions, eff.edhj324.return.those.fromYourGraveyardToHand): "return those cards from your graveyard to your hand": the
 * cards of the batch that triggered the ability which are in their owner's graveyard, moved into the hand of their owner. Only a move of `each` card of the group in a graveyard.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function returnThoseFromGraveyard(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i];
  if (m?.op !== 'move' || m.what.ref !== 'each' || m.guard !== undefined || m.as !== undefined || m.until !== undefined || m.link !== undefined || m.remember !== undefined || !same(m.to, { zone: 'hand' })) return null;
  const { is, zone, ...others } = m.what.filter;
  if (zone !== 'graveyard' || is === undefined || Object.values(others).some((v) => v !== undefined)) return null;
  const them = K.obj(is, st, 'object');
  if (!them.plural) return null;
  return { clauses: [plain(`return ${them.text} from your graveyard to your hand`)], consumed: 1 };
}

export function foldEdhJ324(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return returnThoseFromGraveyard(list, i, st);
}
