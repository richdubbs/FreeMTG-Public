/**
 * edh-j-666: the fold of its template eff.edhj666.youMayEither (parser/templates/zz-cloud/edh-j-666.json), called from render/fold.ts#foldAt. No value is imported from render/fold.ts
 * (it imports this file).
 *
 * `youMayEither` (CR 608.2d, 101.4; Done for the Day): "you may A or B": the player takes the first, the second or neither. Only that exact shape: a `may` of "you" with `anyOne`, one
 * step of each option and nothing else.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const onlyKeys = (x: object, keys: readonly string[]): boolean => Object.entries(x).every(([k, v]) => v === undefined || keys.includes(k));

function youMayEither(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const may = list[i];
  if (may?.op !== 'may' || may.anyOne !== true || !same(may.who, { ref: 'you' }) || !onlyKeys(may, ['op', 'who', 'anyOne', 'do', 'orDo'])) return null;
  if (may.otherwise !== undefined || may.do.length === 0 || may.orDo === undefined || may.orDo.length === 0) return null;
  const first = K.steps([{ op: 'may', who: may.who, do: may.do }], st).replace(/\.$/, '');
  const second = K.steps(may.orDo, st).replace(/\.$/, '');
  return { clauses: [plain(`${first} or ${second}`)], consumed: 1 };
}

/** The steps of `list` at `i` that one of this round's templates built, rendered as clauses; called by fold.ts#foldAt. */
export function foldEdhJ666(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return youMayEither(list, i, st);
}
