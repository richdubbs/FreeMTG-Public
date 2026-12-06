/**
 * edh-j-388 (code edhj388): the folds of its templates (parser/templates/zz-cloud/edh-j-388.json), called from render/fold.ts#foldAt. As every fold, one applies only
 * when every part is exactly what the idiom says. CR cites from memory, unverified.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * "Prevent all damage that would be dealt to you this turn by a source of your choice that shares a color with the mana spent on this activation cost." (Protective Sphere;
 * CR 609.7a, 615.1a, 105.4, 602.2b): the source is chosen as the ability resolves among the sources that share a color with the mana spent to activate it
 * (`sharesColorWithActivationMana`), then all the damage it would deal to you is prevented for the duration; the chosen source is named nowhere else.
 */
function preventAllFromSourceSharingActivationColor(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const c = list[i];
  const e = list[i + 1];
  if (c?.op !== 'chooseObjects' || c.who.ref !== 'you' || c.guard !== undefined || c.as === undefined || c.min !== 1 || c.max !== 1 || c.random !== undefined || c.damageSource !== true) return null;
  if (c.perPlayer !== undefined || c.startingWith !== undefined) return null;
  if (!same(c.from, { ref: 'each', filter: { zone: ['battlefield', 'stack', 'command'], sharesColorWithActivationMana: true } })) return null;
  if (e?.op !== 'effect' || e.guard !== undefined || e.as !== undefined || e.effects.length !== 1 || e.duration === undefined) return null;
  const r = e.effects[0]!;
  if (r.s !== 'replace' || r.condition !== undefined || r.optional !== undefined || r.selfReplacement !== undefined || r.shield !== undefined) return null;
  if (!same(r.body, { b: 'prevent', amount: 'all' }) || !same(r.replaces, { ev: 'damage', source: { is: { ref: 'bound', name: c.as } }, recipient: { player: 'you' } })) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"name":${JSON.stringify(c.as)}`))) return null;
  const dur = K.dur(e.duration, st);
  return { clauses: [plain(`prevent all damage that would be dealt to you${dur ? ` ${dur}` : ''} by a source of your choice that shares a color with the mana spent on this activation cost`)], consumed: 2 };
}

/** The folds of edh-j-388 (render/fold.ts#foldAt). */
export function foldEdhJ388(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return preventAllFromSourceSharingActivationColor(list, i, st);
}
