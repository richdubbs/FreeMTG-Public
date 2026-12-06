/**
 * edhk21 (Commander group E, part K=1): the fold of its template eff.edhk21.mayGiveControl.joinAttack (parser/templates/zz-cloud/edh-k-21.json), called from
 * render/fold.ts#foldAt.
 *
 * `mayGiveControl.joinAttack` (CR 508.4, 613.1b; Tahngarth, First Mate): "You may have that opponent gain control of ~ until end of combat. If you do, choose a player or planeswalker that
 * opponent is attacking. ~ is attacking that player or planeswalker." Exactly the two steps the template builds: the may with its result, and the "if you do" joinAttack.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const SELF = { ref: 'self' };
const WHO = { ref: 'event', role: 'player' };
const GIVE = [{ op: 'effect', duration: { d: 'endOfCombat' }, effects: [{ s: 'continuous', affects: SELF, mods: [{ layer: 2, controller: WHO }] }] }];

export function foldEdhK21(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'may' || b?.op !== 'if' || !same(a.who, { ref: 'you' }) || a.as !== 'did' || !same(a.do, GIVE)) return null;
  if (!same(b.cond, { cond: 'did', step: 'did' }) || b.else !== undefined || b.then.length !== 1 || !same(b.then[0], { op: 'joinAttack', what: SELF, whom: WHO })) return null;
  const who = K.player(WHO as never, st, 'subject').text;
  const self = K.obj(SELF as never, st, 'object').text;
  return { clauses: [plain(`you may have ${who} gain control of ${self} until end of combat. if you do, choose a player or planeswalker ${who} is attacking. ${self} is attacking that player or planeswalker`, { standalone: true })], consumed: 2 };
}
