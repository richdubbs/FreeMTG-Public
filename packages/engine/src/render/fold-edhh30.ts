/**
 * edh-h-30 (group F, third wave, round edh-h-30): the fold of its template eff.edhh30.grantorController.sacrificesIt.drawsACard (parser/templates/zz-cloud/edh-h-30.json),
 * called from render/fold.ts#foldAt. It compares the whole step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const GRANTOR = { ref: 'grantor' };
const ITS_CONTROLLER = { ref: 'controllerOf', object: GRANTOR };

/**
 * `grantorControllerSacrificesAndDraws` (CR 701.21a, 109.4, 113.6, 121.1; Hold for Ransom): inside an ability a static ability grants, "¤'s controller sacrifices it and draws a
 * card": the controller of the object that grants the ability (the Aura) sacrifices that object, then that same player draws a card (whether or not it was sacrificed).
 */
function grantorControllerSacrificesAndDraws(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 2);
  if (steps.length !== 2 || !same(steps, [
    { op: 'sacrificeChoice', who: ITS_CONTROLLER, filter: { is: GRANTOR }, count: 1 },
    { op: 'draw', who: ITS_CONTROLLER, count: 1 },
  ])) return null;
  st.mentioned.add('grantor');
  return { clauses: [plain("¤'s controller sacrifices it and draws a card", { standalone: true })], consumed: 2 };
}

export function foldEdhH30(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return grantorControllerSacrificesAndDraws(list, i, st);
}
