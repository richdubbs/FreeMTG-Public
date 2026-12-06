/**
 * edh-f-10 (Commander group F, round edh-f-10): the fold of its template eff.edhf10.chooseOne.copy.targetsChosen (parser/templates/zz-cloud/edh-f-10.json), called from
 * render/fold.ts#foldAt.
 *
 * `chooseOneCopyTargetsChosen` (CR 707.10c, 115.1, 608.2d; Beamsplitter Mage, Exterminator Magmarch): "choose one of those creatures. Copy that spell. The copy targets the chosen
 * creature.": one copy of the spell of the cast event, whose only target its controller chooses among the objects the intervening "if" named (`copy.retargetOne`, written by
 * lower/ability.ts from that condition). "Those creatures" when the group is of creatures, "those permanents" otherwise. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function chooseOneCopyTargetsChosen(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'copy' || s.retargetOne === undefined) return null;
  if (!same({ ...s, retargetOne: undefined }, { op: 'copy', what: { ref: 'event', role: 'spell' }, result: 'spell', who: { ref: 'you' } })) return null;
  const t = st.trigger ?? [];
  const a = s.retargetOne.among;
  if (t.length !== 1 || t[0]!.ev !== 'cast' || a.ref !== 'each' || !('filter' in a)) return null;
  const noun = same(a.filter.types, ['Creature']) ? 'creature' : 'permanent';
  return { clauses: [plain(`choose one of those ${noun}s. copy that spell. the copy targets the chosen ${noun}`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-f-10 (render/fold.ts#foldAt). */
export function foldEdhF10(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooseOneCopyTargetsChosen(list, i, st);
}
