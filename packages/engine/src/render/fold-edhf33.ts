/**
 * edh-f-33 (Commander group F; code edhf33): the fold of its template eff.edhf33.controllerSacrificesIt.atEndOfCombat.ifDoes.createsToken
 * (parser/templates/zz-cloud/edh-f-33.json), called from render/steps.ts#foldHere.
 *
 * `sacrificedAtEndOfCombatThenToken` (CR 603.7a, 701.21a, 608.2c, 111.1; Basalt Golem): "that creature's controller sacrifices it at end of combat. If the player does, they create a
 * 0/2 colorless Wall artifact creature token with defender.": ONE delayed instruction, the sacrifice of one named permanent by its controller and, when it was sacrificed, a token for
 * that player. Printed as the two sentences of the card. Exactly the `delay` of the template.
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { K } from './kernel';
import { tokenText } from './steps-zones';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function sacrificedAtEndOfCombatThenToken(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];

  if (s?.op !== 'delay' || !same(s.when, { at: 'endOfCombat' }) || Object.keys(s).sort().join() !== 'do,op,when' || s.do.length !== 2) return null;
  const [sac, then] = s.do as [EffectStep, EffectStep];
  if (sac.op !== 'sacrificeChoice' || Object.keys(sac).sort().join() !== 'as,count,filter,op,who' || sac.count !== 1 || sac.as !== 'did') return null;
  const who = sac.who as { ref?: string; object?: unknown };
  if (who.ref !== 'controllerOf' || Object.keys(who).sort().join() !== 'object,ref' || !same(sac.filter, { is: who.object })) return null;
  if (then.op !== 'if' || Object.keys(then).sort().join() !== 'cond,op,then' || !same(then.cond, { cond: 'did', step: 'did' }) || then.then.length !== 1) return null;
  const make = then.then[0]!;
  if (make.op !== 'createToken' || Object.keys(make).sort().join() !== 'count,op,token,who' || make.count !== 1 || !same(make.who, sac.who)) return null;
  const whose = K.obj(who.object as ObjRef, st, 'possessive').text;
  // the one permanent the ability already named, in the words that name it there ("that creature's")
  const first = `${whose} controller sacrifices it`;
  return { clauses: [plain(`${first} at end of combat. if the player does, they create ${tokenText(make.token, 1, false, st)}`, { standalone: true })], consumed: 1 };
}

export function foldEdhF33(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return sacrificedAtEndOfCombatThenToken(list, i, st);
}
