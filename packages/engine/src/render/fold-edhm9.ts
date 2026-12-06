/**
 * edh-m-9 (Commander group E): the fold of its template (parser/templates/zz-cloud/edh-m-9.json), called from render/fold.ts#foldAt. It applies only when every part is
 * exactly what the idiom says, with no guard, name, duration or link on any step.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { alt } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `attachAllAurasToAnother` (CR 701.3a-b, 303.4a, 608.2d, 109.4; Glamer Spinners, eff.edhm9.attach.allAuras.toAnotherSameController): "attach all Auras attached to <permanent> to another
 * permanent with the same controller": its controller chooses, as the instruction is carried out, one permanent that every one of those Auras could enchant, that is controlled by
 * the player who controls the first permanent and that none of them is attached to now, and attaches all of them to it. With no such permanent the Auras don't move. Only those two steps.
 */
function attachAllAurasToAnother(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, a] = [list[i], list[i + 1]];
  if (c?.op !== 'chooseObjects' || a?.op !== 'attach' || c.as === undefined) return null;
  if (c.guard !== undefined || a.guard !== undefined || a.as !== undefined || a.hostAs !== undefined || a.asCreature !== undefined) return null;
  if (!same(c.who, { ref: 'you' }) || c.min !== 1 || c.max !== 1 || c.random !== undefined || c.distinct !== undefined || c.groupLimit !== undefined || c.perPlayer !== undefined || c.startingWith !== undefined) return null;
  if (c.from.ref !== 'each' || !same(a.to, { ref: 'bound', name: c.as }) || a.what.ref !== 'each') return null;
  const host = a.what.filter.attachedToObject;
  if (host === undefined || !same(a.what.filter, { subtypes: ['Aura'], attachedToObject: host })) return null;
  if (!same(c.from.filter, { attachableFromAll: a.what, controller: { ref: 'controllerOf', object: host } })) return null;
  const h = K.obj(host, st, 'object').text;
  return { clauses: [plain(alt(`attach all auras attached to ${h} to another permanent with the same controller`, `attach all auras enchanting ${h} to another permanent with the same controller`), { standalone: true })], consumed: 2 };
}

/**
 * `chooseThenPreventFromSpellsTargetingIt` (CR 115.1, 120.3, 614.1a, 615.1a, 611.2a; Silhouette, eff.edhm9.choose.preventDamageFromSpellsTargetingIt): "Choose target creature. If a spell or
 * ability that targets that creature would cause a source to deal damage to that creature this turn, prevent that damage.": one lasting effect that prevents all damage to the chosen creature
 * that a spell or ability targeting it causes. The target must be a creature (the second sentence says "that creature").
 */
function preventFromSpellsTargetingIt(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const b = list[i];
  if (b?.op !== 'effect' || b.guard !== undefined || b.as !== undefined || b.effects.length !== 1 || Object.keys(b).some((k) => !['op', 'duration', 'effects'].includes(k))) return null;
  const e = b.effects[0] as unknown as Record<string, any>;
  if (e['s'] !== 'replace' || !same(e['body'], { b: 'prevent', amount: 'all' }) || Object.keys(e).some((k) => !['s', 'replaces', 'body'].includes(k))) return null;
  const r = e['replaces'] as Record<string, any>;
  const target = r['recipient']?.object?.is;
  if (r['ev'] !== 'damage' || r['byTargeting'] !== true || Object.keys(r).length !== 3 || !same(r['recipient'], { object: { is: target } }) || target?.ref !== 'target') return null;
  const spec = st.specs.get(target.id);
  if (spec === undefined || spec.kind !== 'object' || !(spec.filter?.types ?? []).includes('Creature') || (spec.filter?.types ?? []).length !== 1) return null;
  const dur = K.dur(b.duration, st);
  if (!dur) return null;
  const to = K.obj(target, st, 'object').text;
  return { clauses: [plain(`choose ${to}. if a spell or ability that targets that creature would cause a source to deal damage to that creature ${dur}, prevent that damage`, { standalone: true })], consumed: 1 };
}

export function foldEdhM9(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return attachAllAurasToAnother(list, i, st) ?? preventFromSpellsTargetingIt(list, i, st);
}
