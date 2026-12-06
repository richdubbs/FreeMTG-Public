/**
 * edh-g-13 (Commander group B/D, part 13): the folds of its templates (parser/templates/zz-cloud/edh-g-13.json), called from render/fold.ts#foldAt. Each applies only when
 * every part is exactly what the idiom says.
 *
 * `returnAttachedSharing` (CR 303.4f, 303.4g, 205.3m, 608.2d; Reins of the Vinesteed, eff.edhg13.returnSelf.fromGraveyard.attachedTo.sharesTypeWithThat): "return ~ from your graveyard to
 * the battlefield attached to a creature that shares a creature type with that creature": the choice of the host (a battlefield object that shares a creature type with the event's
 * subject) and the move of the source onto it, said as one return.
 *
 * `powerThenToughnessBecomes` (CR 613.4b, 611.2a, 208.1; Sworn Defender, eff.edhg13.obj.powerBecomes.thenToughnessBecomes): "This creature's power becomes <value> until end of turn, and its toughness
 * becomes <value> until end of turn.": two effects of the same object, the first a layer 7b power, the second a layer 7b toughness, each with its duration. Said with the possessive for the
 * first and "its" for the second.
 */
import type { EffectStep, ObjRef, Quantity } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function returnAttachedSharing(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'chooseObjects' || b?.op !== 'move' || a.as === undefined || a.guard !== undefined || b.guard !== undefined) return null;
  if (!same(a.who, { ref: 'you' }) || a.min !== 1 || a.max !== 1 || a.from.ref !== 'each') return null;
  const f = a.from.filter as { anyOf?: unknown[]; sharesWith?: unknown; zone?: unknown } & Record<string, unknown>;
  if (Object.keys(f).sort().join() !== 'anyOf,sharesWith,zone' || f.zone !== 'battlefield' || f.anyOf?.length !== 1) return null;
  if (!same(f.sharesWith, { with: { ref: 'event', role: 'subject' }, quality: 'creatureType' })) return null;
  if (!same(b.what, { ref: 'self', moved: true }) || !same(b.to, { zone: 'battlefield', controller: { ref: 'you' }, attachedTo: { ref: 'bound', name: a.as } }) || Object.keys(b).sort().join() !== 'op,to,what') return null;
  const np = K.np(f.anyOf[0] as never, st, { det: 'a', noController: true });
  return { clauses: [plain(`return ~ from your graveyard to the battlefield attached to ${np} that shares a creature type with that creature`, { standalone: false })], consumed: 2 };
}

const unlive = (q: Quantity): Quantity => (typeof q === 'object' && q.q === 'live' ? unlive(q.value) : q);

function powerThenToughnessBecomes(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (list.length !== 2 || i !== 0 || a?.op !== 'effect' || b?.op !== 'effect' || a.duration === undefined || b.duration === undefined || a.guard !== undefined || b.guard !== undefined) return null;
  if (a.effects.length !== 1 || b.effects.length !== 1) return null;
  const [ea, eb] = [a.effects[0]!, b.effects[0]!];
  if (ea.s !== 'continuous' || eb.s !== 'continuous' || !same(ea.affects, eb.affects) || ea.affects.ref === 'each') return null;
  if (ea.mods.length !== 1 || eb.mods.length !== 1 || ea.mods[0]!.layer !== '7b' || eb.mods[0]!.layer !== '7b') return null;
  const [ma, mb] = [ea.mods[0] as { power?: Quantity; toughness?: Quantity }, eb.mods[0] as { power?: Quantity; toughness?: Quantity }];
  if (Object.keys(ma).sort().join() !== 'layer,power' || Object.keys(mb).sort().join() !== 'layer,toughness') return null;
  if (ea.cda === true || eb.cda === true || Object.keys(ea).sort().join() !== 'affects,mods,s' || Object.keys(eb).sort().join() !== 'affects,mods,s') return null;
  // a value that reads the object being changed would be read after the first change: not this idiom (CR 608.2h)
  const own = JSON.stringify(ea.affects);
  if (JSON.stringify(ma.power).includes(own) || JSON.stringify(mb.toughness).includes(own)) return null;
  const val = (q: Quantity): string => { const u = unlive(q); return typeof u === 'number' ? `${u}` : K.qty(u, st); };
  const poss = K.obj(ea.affects as ObjRef, st, 'possessive').text;
  const first = `${poss} power becomes ${val(ma.power!)} ${K.dur(a.duration, st)}`;
  const second = `its toughness becomes ${val(mb.toughness!)} ${K.dur(b.duration, st)}`;
  return { clauses: [plain(`${first}, and ${second}`, { standalone: true })], consumed: 2 };
}

export function foldEdhG13(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return returnAttachedSharing(list, i, st) ?? powerThenToughnessBecomes(list, i, st);
}
