/**
 * edh-e-52 (Commander group E, type-change second batch): the folds of its templates (parser/templates/zz-cloud/edh-e-52.json), called from render/fold.ts#foldAt. Each applies only when every
 * part is exactly what the idiom says.
 *
 * `licid` (CR 205.1a, 303.4, 613.1d, 613.1f, 701.3a, 116.2c; Tempting Licid, eff.edhe52.licid.becomesAura.attach.payToEnd): the two steps of the Licid cycle's effect, the lasting effect that makes the
 * source lose the ability and become an Aura (`endCost` set) and the attach of the source to a target, said as three sentences: "~ loses this ability and becomes an Aura enchantment with enchant
 * creature. Attach it to target creature. You may pay {G} to end this effect."
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import { cost } from './costs';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function licid(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (list.length !== 2 || i !== 0 || a?.op !== 'effect' || a.endCost === undefined || b?.op !== 'attach' || b.to === null) return null;
  if (a.effects.length !== 1 || a.duration.d !== 'permanent' || a.as !== undefined || !same(b.what, { ref: 'self' })) return null;
  const e = a.effects[0]!;
  if (e.s !== 'continuous' || !same(e.affects, { ref: 'self' })) return null;
  const mods = e.mods;
  const l4 = mods.find((m) => m.layer === 4);
  const l6 = mods.find((m) => m.layer === 6);
  if (mods.length !== 2 || l4 === undefined || l6 === undefined || l6.layer !== 6 || l6.removeThisAbility !== true) return null;
  if (!same(l4, { layer: 4, types: { set: ['Enchantment'] }, subtypes: { set: ['Aura'] } })) return null;
  if (l6.add === undefined || l6.add.length !== 1 || l6.add[0]!.kind !== 'keyword' || l6.add[0]!.keyword !== 'enchant' || Object.keys(l6).sort().join() !== 'add,layer,removeThisAbility') return null;
  if (Object.keys(a.endCost).join() !== 'mana') return null;
  const self = K.obj({ ref: 'self' }, st, 'subject').text;
  const to = K.obj(b.to as never, st, 'object').text;
  const enchant = l6.add[0]!.filter?.types?.length === 1 && l6.add[0]!.filter.types[0] === 'Creature' && Object.keys(l6.add[0]!.filter).join() === 'types' ? 'enchant creature' : null;
  if (enchant === null) return null;
  return { clauses: [plain(`${self} loses this ability and becomes an aura enchantment with ${enchant}. attach it to ${to}. you may pay ${cost(a.endCost, st)} to end this effect`, { standalone: true })], consumed: 2 };
}

export function foldEdhE52(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return licid(list, i, st);
}
