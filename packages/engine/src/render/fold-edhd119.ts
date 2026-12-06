/**
 * edh-d-119 (Commander group D, own round 2026-11-10): the fold of its template eff.edhd119.forEachCostSacrificed.obj.getsAdditional.pt
 * (parser/templates/zz-cloud/edh-d-119.json), called from render/fold.ts#foldAt. As every fold, it applies only when every part is exactly what the idiom says.
 * No value import of render/fold.ts (an import cycle).
 */
import type { EffectStep, ObjectFilter, ObjRef, Quantity } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { cloneState, type RenderState } from './state';
import { alt, NoRenderer, pluralize } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const COUNT = { q: 'count', of: { ref: 'costSacrificed' } };
const signed = (n: number): string => (n < 0 || Object.is(n, -0) ? `-${Math.abs(n)}` : `+${n}`);

/** N of `N times the number of permanents sacrificed to pay the spell's additional cost` (an integer), or null. */
function perSacrificed(q: Quantity | number | undefined): number | null {
  if (typeof q !== 'object' || q === null || q.q !== 'math' || q.op !== '*' || q.args.length !== 2) return null;
  const [n, c] = q.args;
  return typeof n === 'number' && Number.isInteger(n) && same(c, COUNT) ? n : null;
}

/**
 * Devouring Rage (CR 601.2b, 608.2h, 611.2a, 613.4c): "For each Spirit sacrificed this way, that creature gets an additional +3/+0 until end of turn.": one object's power and
 * toughness changed for a duration by a fixed pair for each permanent sacrificed to pay the spell's optional additional cost; the noun is that cost's own description.
 */
function additionalForEachSacrificed(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'effect' || s.duration === undefined || s.effects.length !== 1 || !same(Object.keys(s).sort(), ['duration', 'effects', 'op'])) return null;
  const [e] = s.effects;
  if (e?.s !== 'continuous' || e.mods.length !== 1 || !same(Object.keys(e).sort(), ['affects', 'mods', 's'])) return null;
  const [m] = e.mods;
  if (m?.layer !== '7c' || !same(Object.keys(m).sort(), ['layer', 'power', 'toughness'])) return null;
  const p = perSacrificed(m.power);
  const t = perSacrificed(m.toughness);
  if (p === null || t === null) return null;
  // the cost's description, as the count of it is said: "the number of Spirits sacrificed this way"
  const said = /^the number of (.+) sacrificed this way$/.exec(K.qty(COUNT as Quantity, cloneState(st)));
  if (said === null) return null;
  const plural = said[1]!;
  const noun = [plural.replace(/ies$/, 'y'), plural.replace(/es$/, ''), plural.replace(/s$/, '')].find((n) => n !== plural && pluralize(n) === plural);
  if (noun === undefined) return null;
  const who = K.obj(e.affects as ObjRef, st, 'subject'); // a continuous change of power and toughness affects objects
  if (who.plural) return null;
  return { clauses: [plain(`for each ${noun} sacrificed this way, ${who.text} gets an additional ${signed(p)}/${signed(t)} ${K.dur(s.duration, st)}`, { standalone: true })], consumed: 1 };
}

/**
 * Flames of the Raze-Boar (CR 608.2c, 608.2h, 120.3; template eff.edhd119.thenDamage.ifCond; family then-damage-if): after an earlier instruction, damage the object itself deals
 * only if a condition holds is "If C, ~ deals 2 damage to ..." or, with the condition last, "Then ~ deals 2 damage to ... if C": the same test as the instruction is carried out.
 * Never the first instruction (the list of that one step alone renders the usual wording, which this fold reads on a copy of the state).
 */
function thenDamageIf(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (i === 0 || s?.op !== 'if' || !same(Object.keys(s).sort(), ['cond', 'op', 'then']) || s.then.length !== 1) return null;
  const [d] = s.then;
  if (d?.op !== 'damage' || !same(d.source, { ref: 'self' }) || !same(Object.keys(d).sort(), ['amount', 'op', 'source', 'to'])) return null;
  let usual: string;
  let last: string;
  try {
    usual = K.steps([s], cloneState(st));
    const v = cloneState(st);
    const deal = K.steps([d], v);
    last = `then ${deal} if ${K.cond(s.cond, v)}`;
  } catch (e) {
    if (e instanceof NoRenderer) return null;
    throw e;
  }
  K.steps([s], st); // the mentions of the usual wording
  return { clauses: [plain(alt(usual, last), { standalone: true })], consumed: 1 };
}

/** N and the description F of `N times the number of F you controlled as the spell became cast`, or null. */
function perControlledAsCast(q: Quantity | number | undefined): { n: number; filter: ObjectFilter } | null {
  if (typeof q !== 'object' || q === null || q.q !== 'math' || q.op !== '*' || q.args.length !== 2) return null;
  const [n, c] = q.args;
  if (typeof n !== 'number' || !Number.isInteger(n) || typeof c !== 'object' || c === null || c.q !== 'asCast') return null;
  const v = c.value;
  if (typeof v !== 'object' || v === null || v.q !== 'count' || v.of.ref !== 'each' || v.of.filter.controller !== 'you' || !same(Object.keys(v).sort(), ['of', 'q']) || !same(Object.keys(c).sort(), ['q', 'value'])) return null;
  const { controller: _you, ...rest } = v.of.filter;
  return { n, filter: rest };
}

/**
 * Lethal Exploit (CR 601.2i, 608.2h, 611.2a, 613.4c; template eff.edhd119.pump.additional.forEach.controlledAsCast): "It gets an additional -1/-1 until end of turn for each modified
 * creature you controlled as you cast this spell.": one object's power and toughness changed for a duration by a fixed pair for each permanent of a description that you controlled
 * as the spell became cast (the same description in both numbers).
 */
function additionalForEachControlledAsCast(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'effect' || s.duration === undefined || s.effects.length !== 1 || !same(Object.keys(s).sort(), ['duration', 'effects', 'op'])) return null;
  const [e] = s.effects;
  if (e?.s !== 'continuous' || e.mods.length !== 1 || !same(Object.keys(e).sort(), ['affects', 'mods', 's'])) return null;
  const [m] = e.mods;
  if (m?.layer !== '7c' || !same(Object.keys(m).sort(), ['layer', 'power', 'toughness'])) return null;
  const p = perControlledAsCast(m.power);
  const t = perControlledAsCast(m.toughness);
  if (p === null || t === null || !same(p.filter, t.filter)) return null;
  const who = K.obj(e.affects as ObjRef, st, 'subject'); // a continuous change of power and toughness affects objects
  if (who.plural) return null;
  const noun = K.np(p.filter, st, { det: 'none', plural: false, noController: true });
  return { clauses: [plain(`${who.text} gets an additional ${signed(p.n)}/${signed(t.n)} ${K.dur(s.duration, st)} for each ${noun} you controlled as you cast ${K.obj({ ref: 'self' }, st, 'object').text}`, { standalone: true })], consumed: 1 };
}

let inAdditionalGrant = false;

/**
 * Fistful of Force (CR 611.2a, 613.4c, 613.1f; template eff.edhd119.obj.getsAdditional.pt.andGains; family additional-pump-spell): a resolved change of ONE object's power and
 * toughness by a fixed pair together with abilities it gains is also "that creature gets an additional +2/+2 and gains trample until end of turn" (a resolved change adds to the
 * others, so "an additional" says nothing more). The usual wording is read on a copy of the state (never through this fold again).
 */
function additionalAndGains(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (inAdditionalGrant || s?.op !== 'effect' || s.duration === undefined || s.effects.length !== 1 || !same(Object.keys(s).sort(), ['duration', 'effects', 'op'])) return null;
  const [e] = s.effects;
  if (e?.s !== 'continuous' || e.mods.length !== 2 || !same(Object.keys(e).sort(), ['affects', 'mods', 's'])) return null;
  const [pt, grant] = e.mods;
  if (pt?.layer !== '7c' || typeof pt.power !== 'number' || typeof pt.toughness !== 'number' || !same(Object.keys(pt).sort(), ['layer', 'power', 'toughness'])) return null;
  if (grant?.layer !== 6 || grant.add === undefined || !same(Object.keys(grant).sort(), ['add', 'layer'])) return null;
  if (e.affects.ref === 'each' || e.affects.ref === 'union') return null; // one object only (a group keeps its own wordings, mods.ts)
  const said = `gets ${signed(pt.power)}/${signed(pt.toughness)} and `;
  inAdditionalGrant = true;
  try {
    const usual = K.steps([s], cloneState(st));
    if (!usual.includes(said)) return null; // one object ("gets"), the change said before the abilities
    K.steps([s], st);
    return { clauses: [plain(alt(usual, usual.split(said).join(`gets an additional ${signed(pt.power)}/${signed(pt.toughness)} and `)), { standalone: true })], consumed: 1 };
  } catch (e2) {
    if (e2 instanceof NoRenderer) return null;
    throw e2;
  } finally {
    inAdditionalGrant = false;
  }
}

/** The folds of edh-d-119 (render/fold.ts#foldAt). */
export function foldEdhD119(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return additionalForEachSacrificed(list, i, st) ?? additionalForEachControlledAsCast(list, i, st) ?? thenDamageIf(list, i, st) ?? additionalAndGains(list, i, st);
}
