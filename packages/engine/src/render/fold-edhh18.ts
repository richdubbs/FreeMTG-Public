/**
 * edh-h-18 (Commander group F, part 18): the folds of its templates (parser/templates/zz-cloud/edh-h-18.json), called from render/fold.ts#foldAt. As every fold, one
 * applies only when every part is exactly what the idiom says. No value import of render/fold.ts (an import cycle).
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const signed = (n: number): string => (n < 0 ? `-${-n}` : `+${n}`);

/**
 * Joint Assault (CR 702.95b-d, 608.2c, 611.2a, 613.4c; template eff.edhh18.ifPaired.partner.alsoGets): "If it's paired with a creature, that creature also gets +2/+2 until end
 * of turn.": a condition that one object is paired, and one lasting change of power and toughness on the creature that object is paired with (`pair.partnerOf` the same object).
 */
function ifPairedPartnerAlsoGets(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || s.else !== undefined || s.then.length !== 1 || Object.keys(s).some((k) => !['op', 'cond', 'then'].includes(k))) return null;
  const c = s.cond as { cond?: string; object?: ObjRef; filter?: unknown };
  if (c.cond !== 'matches' || c.object === undefined || !same(c, { cond: 'matches', object: c.object, filter: { paired: true } })) return null;
  const e = s.then[0]!;
  if (e.op !== 'effect' || e.effects.length !== 1 || Object.keys(e).some((k) => !['op', 'duration', 'effects'].includes(k))) return null;
  const m = (e.effects[0] as { mods?: { layer?: unknown; power?: unknown; toughness?: unknown }[] }).mods?.[0];
  if (m === undefined || typeof m.power !== 'number' || typeof m.toughness !== 'number') return null;
  if (!same(e.effects, [{ s: 'continuous', affects: { ref: 'pair', partnerOf: c.object }, mods: [{ layer: '7c', power: m.power, toughness: m.toughness }] }])) return null;
  const who = K.obj(c.object, st, 'subject').text;
  return { clauses: [plain(`if ${who} is paired with a creature, that creature also gets ${signed(m.power)}/${signed(m.toughness)} ${K.dur(e.duration, st)}`, { standalone: true })], consumed: 1 };
}

const SUBJECT = { ref: 'event', role: 'subject' };
const RETURN_NEXT_END = { op: 'delay', when: { at: 'step', step: 'end', next: true }, do: [{ op: 'move', what: SUBJECT, to: { zone: 'hand' }, guard: { cond: 'matches', object: SUBJECT, filter: { zone: 'graveyard' } } }] };

/**
 * Mangara's Blessing (CR 603.7a, 400.7, 513.1; template eff.edhh18.gainLife.andReturnSelf.fromYourGraveyard.toHand.nextEnd): "you gain N life, and you return ~ from your
 * graveyard to your hand at the beginning of the next end step": a life gain, then a delayed trigger that returns the card the trigger's event names, only while it is still the
 * same card in a graveyard.
 */
function returnSelfNextEnd(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op === 'gainLife' && same(a, { op: 'gainLife', who: { ref: 'you' }, amount: a.amount }) && same(list[i + 1], RETURN_NEXT_END)) {
    return { clauses: [plain(`you gain ${K.qty(a.amount, st)} life, and you return ~ from your graveyard to your hand at the beginning of the next end step`, { standalone: true })], consumed: 2 };
  }
  return null;
}

/** The folds of edh-h-18 (render/fold.ts#foldAt). */
export function foldEdhH18(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return ifPairedPartnerAlsoGets(list, i, st) ?? returnSelfNextEnd(list, i, st);
}
