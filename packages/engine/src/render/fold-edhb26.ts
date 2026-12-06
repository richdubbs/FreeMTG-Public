/**
 * edh-b-26 (Commander group B): the fold of its template eff.edhb26.linked.returnOthers.battlefield (parser/templates/zz-cloud/edh-b-26.json), called from render/fold.ts#foldAt.
 *
 * `linkedReturnOthersBattlefield` (CR 607.2a, 610.3, 110.2a, 400.7; Mysterious Limousine): "return each other card exiled with ~ to the battlefield under its owner's control." after
 * an exile of one object by the same ability: every card the linked exile instruction exiled that is still in exile, except the objects the instruction right before exiled (named by
 * that exile's own bound name, the objects as they are in exile), each onto the battlefield under its owner's control. Only that exact
 * shape: one move with no guard, name, duration or link.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { alt } from './text';

function linkedReturnOthersBattlefield(list: EffectStep[], i: number): Folded | null {
  const m = list[i];
  if (m?.op !== 'move' || m.guard !== undefined || m.as !== undefined || m.until !== undefined || m.link !== undefined || m.remember !== undefined) return null;
  if (m.what.ref !== 'each' || !('filter' in m.what)) return null;
  const f = m.what.filter;
  const one = f.not?.is;
  // review: only the exile's own bound name (parser/lower/that-turn-edhb26.ts#lowerOthersThanJustExiled wrote it); a target would no longer name the card in exile, so that form has no words
  if (one === undefined || one.ref !== 'bound' || Object.keys(f.not ?? {}).length !== 1) return null;
  const want = { is: { ref: 'linked', link: 'exiled' }, zone: 'exile', not: { is: one } };
  if (JSON.stringify(f) !== JSON.stringify(want) || JSON.stringify(m.to) !== JSON.stringify({ zone: 'battlefield', controller: 'owner' })) return null;
  return { clauses: [plain(`return each other card exiled with ${alt('~', 'it')} to the battlefield under its owner's control`)], consumed: 1 };
}

/** The steps of `list` at `i` that one of this round's templates built, rendered as one clause; called by fold.ts#foldAt. */
export function foldEdhB26(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  return linkedReturnOthersBattlefield(list, i);
}
