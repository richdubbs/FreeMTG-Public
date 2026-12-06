/**
 * edh-h-5 (Commander group F, third wave, round edh-h-5): the fold of its template (parser/templates/zz-cloud/edh-h-5.json), called from render/fold.ts#foldAt.
 *
 * `soleMostGainsControl` (CR 109.4, 613.1b, 611.2a, 608.2c; Wild Mammoth, eff.edhh5.playerWhoControlsTheMost.gainsControl): "the player who controls the most creatures gains
 * control of ~": when exactly one player controls the most permanents of a plain description, that player gains control of the object, with no end; with a tie for the most there
 * is no such player and nothing happens. Only that exact shape.
 */
import type { EffectStep, ObjectFilter, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function soleMostGainsControl(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || s.else !== undefined || s.then.length !== 1) return null;
  const c = s.cond as { left?: { of?: { ref?: string; filter?: ObjectFilter } } };
  const f = c.left?.of?.filter;
  const e = s.then[0] as { effects?: { affects?: ObjRef }[] };
  const what = e.effects?.[0]?.affects;
  if (f === undefined || what === undefined || c.left?.of?.ref !== 'controlsMost') return null;
  if (f.controller !== undefined || f.owner !== undefined || f.zone !== undefined || f.other !== undefined) return null;
  const most = { ref: 'controlsMost', filter: f };
  if (!same(s, {
    op: 'if', cond: { cond: 'compare', left: { q: 'countPlayers', of: most }, op: '==', right: 1 },
    then: [{ op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: what, mods: [{ layer: 2, controller: most }] }] }],
  })) return null;
  if ((what as { ref?: string }).ref === 'each' || (what as { ref?: string }).ref === 'target') return null; // one named object only: the object itself, or a pronoun for it
  return { clauses: [plain(`the player who controls the most ${K.np(f, st, { det: 'none', plural: true })} gains control of ${K.obj(what, st, 'object').text}`)], consumed: 1 };
}

/** The fold of edh-h-5 (render/fold.ts#foldAt). */
export function foldEdhH5(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return soleMostGainsControl(list, i, st);
}
