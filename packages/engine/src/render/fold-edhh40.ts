/**
 * edh-h-40 (Commander group F, third wave, part 20, second round): the fold of its template (parser/templates/zz-cloud/edh-h-40.json), called from render/fold.ts#foldAt.
 *
 * `returnExiledCardNamed` (CR 201.2, 406.1, 110.2a, 608.2d; Sengir Nosferatu, eff.edhh40.return.exiledCardNamed.battlefield.owner): "return an exiled card named <name> to the
 * battlefield under its owner's control": the controller chooses one card in exile with that name as the ability resolves (no target) and it is put onto the battlefield under its
 * owner's control. Only that exact shape, with the template's own binding name.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function returnExiledCardNamed(list: EffectStep[], i: number): Folded | null {
  const [c, m] = [list[i], list[i + 1]];
  if (c?.op !== 'chooseObjects' || m?.op !== 'move' || c.as !== 'exiledNamed') return null;
  if (Object.keys(c).some((k) => !['op', 'who', 'from', 'min', 'max', 'as'].includes(k)) || c.min !== 1 || c.max !== 1 || c.from.ref !== 'each' || !same(c.who, { ref: 'you' })) return null;
  const { zone, isCard, name, ...rest } = c.from.filter;
  if (zone !== 'exile' || isCard !== true || typeof name !== 'string' || Object.keys(rest).length !== 0) return null;
  if (!same(m, { op: 'move', what: { ref: 'bound', name: c.as }, to: { zone: 'battlefield', controller: 'owner' } })) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes('"name":"exiledNamed"'))) return null;
  return { clauses: [plain(`return an exiled card named ${name.toLowerCase()} to the battlefield under its owner's control`)], consumed: 2 };
}

/** The folds of edh-h-40 (render/fold.ts#foldAt). */
export function foldEdhH40(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  return returnExiledCardNamed(list, i);
}
