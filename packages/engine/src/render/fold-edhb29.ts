/**
 * edh-b-29 (Commander group B, EDHREC ranks 10,001-30,000): the folds of its templates (parser/templates/zz-cloud/edh-b-29.json), called from render/fold.ts#foldAt. As every
 * fold, one applies only when every part is exactly what the idiom says. No value import of render/fold.ts (an import cycle).
 */
import type { EffectStep, ObjRef, Quantity } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const signed = (n: number): string => (n < 0 ? `-${-n}` : `+${n}`);

/** `n` times the type words of `of` (the template's product, as written or as the canonical form orders a commutative product); the number, or null. */
function timesTypeWords(q: Quantity | undefined, of: ObjRef): number | null {
  if (q === undefined || typeof q !== 'object' || q.q !== 'math' || q.op !== '*' || q.args.length !== 2) return null;
  const words = { q: 'distinct', what: 'typeWords', among: of };
  const [a, b] = q.args;
  if (typeof a === 'number' && same(b, words)) return a;
  if (typeof b === 'number' && same(a, words)) return b;
  return null;
}

/**
 * Embiggen (CR 205.2a, 205.3, 205.4a, 608.2h, 613.4c; template eff.edhb29.pump.forEachSupertypeCardTypeSubtype): "Until end of turn, target non-Brushwagg creature gets +1/+1 for
 * each supertype, card type, and subtype it has.": one lasting effect until end of turn on one object, its power and toughness each a number times the supertypes, card types and
 * subtypes of that same object, and nothing else.
 */
function pumpForEachTypeWord(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const e = list[i];
  if (e?.op !== 'effect' || e.guard !== undefined || e.as !== undefined || e.effects.length !== 1 || !same(e.duration, { d: 'endOfTurn' }) || Object.keys(e).some((k) => !['op', 'duration', 'effects'].includes(k))) return null;
  const c = e.effects[0]!;
  if (c.s !== 'continuous' || Object.keys(c).some((k) => !['s', 'affects', 'mods'].includes(k)) || c.mods.length !== 1) return null;
  const m = c.mods[0]!;
  if (m.layer !== '7c' || Object.keys(m).some((k) => !['layer', 'power', 'toughness'].includes(k))) return null;
  if (c.affects.ref === 'each' || c.affects.ref === 'union') return null;
  const affects = c.affects as ObjRef; // (a continuous effect on one object: a target, the object itself, an anaphor)
  const p = m.power === undefined ? 0 : typeof m.power === 'number' ? (m.power === 0 ? 0 : null) : timesTypeWords(m.power, affects);
  const t = m.toughness === undefined ? 0 : typeof m.toughness === 'number' ? (m.toughness === 0 ? 0 : null) : timesTypeWords(m.toughness, affects);
  if (p === null || t === null || (p === 0 && t === 0)) return null;
  const who = K.obj(affects, st, 'subject').text;
  return { clauses: [plain(`until end of turn, ${who} gets ${signed(p)}/${signed(t)} for each supertype, card type, and subtype it has`)], consumed: 1 };
}

/** The folds of edh-b-29 (render/fold.ts#foldAt). */
export function foldEdhB29(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return pumpForEachTypeWord(list, i, st);
}
