/**
 * edh-j-363 folds, called from render/fold.ts#foldAtPlain: exact shapes only its own templates build (parser/templates/zz-cloud/edh-j-363.json).
 *
 * `ownerPutsChosenEnd` (CR 401.4, 400.3, 608.2c; Tolarian Contempt, eff.edhj363.eachOpp.chooseTarget.ownerEnd): after "For each opponent, choose up to one target creature they control ..."
 * (said by render/program.ts#chosenFirst), "That creature's owner puts it on their choice of the top or bottom of their library.": the move of the targets of every opponent, each owner
 * choosing the end of their own library.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function ownerPutsChosenEnd(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i];
  if (m?.op !== 'move' || m.what.ref !== 'target' || !same(m.to, { zone: 'library', ownerChoosesEnd: true })) return null;
  if (m.until !== undefined || m.as !== undefined || m.link !== undefined || m.guard !== undefined) return null;
  const spec = st.specs.get(m.what.id);
  if (spec === undefined || (spec as { perOpponent?: true }).perOpponent !== true || spec.max !== 1) return null;
  return { clauses: [plain("that creature's owner puts it on their choice of the top or bottom of their library", { standalone: true })], consumed: 1 };
}

export function foldEdhJ363(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return ownerPutsChosenEnd(list, i, st);
}
