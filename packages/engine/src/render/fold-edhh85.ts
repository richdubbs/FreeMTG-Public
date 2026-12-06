/**
 * edh-h-85 (Commander group F, third wave, round edh-h-85): the folds of its templates (parser/templates/zz-cloud/edh-h-85.json), called from render/fold.ts#foldAt. Every fold
 * compares the whole step JSON, so the card's words are printed for that program only.
 *
 * `attacksSelfDuringNextTurn` (CR 508.1d, 306.2, 611.2a; Gideon, Battle-Forged, eff.edhh85.obj.attacksSelf.duringControllersNextTurn): "Up to one target creature an opponent controls
 * attacks ~ during its controller's next turn if able.": one lasting requirement on that creature to attack the source planeswalker (`other: {self: true}`) through the creature's
 * controller's next turn.
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

function attacksSelfDuringNextTurn(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'effect' || s.guard !== undefined || s.as !== undefined || s.effects.length !== 1 || s.duration?.d !== 'duringNextTurn' || s.duration.turn !== undefined || s.duration.whose === undefined) return null;
  const e = s.effects[0]!;
  if (e.s !== 'restrict' || e.mode !== 'mustIfAble' || e.action !== 'attack' || Object.keys(e).sort().join() !== 'action,mode,other,s,subject' || JSON.stringify(e.other) !== '{"self":true}') return null;
  const subject = e.subject as ObjRef;
  if (subject.ref !== 'target' || JSON.stringify(s.duration.whose) !== JSON.stringify({ ref: 'controllerOf', object: subject })) return null;
  return { clauses: [plain(`${K.obj(subject, st, 'subject').text} attacks ~ during its controller's next turn if able`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-h-85 (render/fold.ts#foldAt). */
export function foldEdhH85(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return attacksSelfDuringNextTurn(list, i, st);
}
