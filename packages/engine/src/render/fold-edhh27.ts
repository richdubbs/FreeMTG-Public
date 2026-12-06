/**
 * edh-h-27 (group F, round edh-h-27): the folds of its templates (parser/templates/zz-cloud/edh-h-27.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 * CR cites are from memory: unverified.
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const keysAre = (o: object, keys: readonly string[]): boolean => Object.keys(o).length === keys.length && Object.keys(o).every((k) => keys.includes(k));
const YOU = { ref: 'you' };

/**
 * `gainLifeItsManaValue` (CR 701.17a, 608.2c, 202.3; Lammastide Weave, eff.edhh27.ifCardWithChosenName.gainLife.itsManaValue): "If a card with the chosen name was milled this
 * way, you gain life equal to its mana value.": the condition is that a card of a description exists among the cards an earlier step milled, and the life gained is the mana
 * value of that very card (the same reference in the condition and in the amount).
 */
function gainLifeItsManaValue(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || !keysAre(s, ['op', 'cond', 'then']) || s.then.length !== 1) return null;
  const c = s.cond as { cond?: string; of?: { ref?: string; filter?: { chosen?: unknown; is?: unknown } } };
  if (c.cond !== 'exists' || !keysAre(c, ['cond', 'of']) || c.of?.ref !== 'each' || c.of.filter?.chosen === undefined || c.of.filter.is === undefined) return null;
  // review: "its" is ONE card: the reference must be the cards of the mill of exactly one card right before (a mill of several cards could find several cards with the name,
  // which have no one mana value); any other program is refused here, so the gate leaves it manual
  const m = list[i - 1];
  if (m?.op !== 'mill' || m.count !== 1 || typeof m.as !== 'string' || !same(c.of.filter.is, { ref: 'bound', name: m.as })) return null;
  const g = s.then[0]!;
  if (g.op !== 'gainLife' || !keysAre(g, ['op', 'who', 'amount']) || !same(g.who, YOU) || !same(g.amount, { q: 'stat', stat: 'manaValue', of: c.of })) return null;
  return { clauses: [plain(`if ${K.cond(s.cond, st)}, you gain life equal to its mana value`, { standalone: true })], consumed: 1 };
}

/**
 * `damageToCantBePreventedOrRedirected` (CR 615.12, 614.9, 614.17; Whippoorwill, eff.edhh27.damageTo.cantBePreventedOrRedirected.dur): "Damage that would be dealt to that
 * creature this turn can't be prevented or dealt instead to another permanent or player.": for a duration, damage to one object can neither be prevented nor redirected (the two
 * restrictions on the same subject, nothing else).
 */
function damageToCantBePreventedOrRedirected(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'effect' || !keysAre(s, ['op', 'duration', 'effects']) || s.duration === undefined || s.effects.length !== 2) return null;
  const [a, b] = s.effects;
  if (a?.s !== 'restrict' || b?.s !== 'restrict' || !keysAre(a, ['s', 'subject', 'mode', 'action']) || !keysAre(b, ['s', 'subject', 'mode', 'action'])) return null;
  if (a.mode !== 'cant' || b.mode !== 'cant' || a.action !== 'preventDamage' || b.action !== 'redirectDamage' || !same(a.subject, b.subject)) return null;
  const ref = a.subject as ObjRef;
  if ((ref as { who?: unknown }).who !== undefined || (ref as { ref: string }).ref === 'you') return null;
  return { clauses: [plain(`damage that would be dealt to ${K.obj(ref, st, 'object').text} ${K.dur(s.duration, st)} can't be prevented or dealt instead to another permanent or player`, { standalone: true })], consumed: 1 };
}

/** The one target player of a step list (a `target` player reference whose spec is "target player"), or null. */
function targetPlayer(ref: unknown, st: RenderState): { ref: 'target'; id: string } | null {
  const r = ref as { ref?: string; id?: string } | undefined;
  if (r?.ref !== 'target' || typeof r.id !== 'string') return null;
  const spec = st.specs.get(r.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1 || !same(spec.players, { who: 'any' })) return null;
  return { ref: 'target', id: r.id };
}

/**
 * `nameAndNumberExactCountInLibrary` (CR 608.2d, 201.3, 701.20a, 120.3, 701.24a; Mindblaze, eff.edhh27.chooseNameAndNumber.revealLibrary.exactCount.damage.shuffle): you choose
 * a nonland card name and a number of at least 1; the target player reveals their library; if exactly that many cards with that name are in it, the source deals damage to that
 * player; then that player shuffles (whether or not the damage was dealt).
 */
function nameAndNumberExactCountInLibrary(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 5);
  const [cn, cc, r, f] = steps;
  if (steps.length !== 5 || cn?.op !== 'chooseValue' || cc?.op !== 'chooseValue' || r?.op !== 'reveal' || f?.op !== 'if') return null;
  const who = targetPlayer(r.who, st);
  const d = f.then.length === 1 && f.then[0]!.op === 'damage' ? f.then[0]! : undefined;
  if (who === null || d === undefined || typeof d.amount !== 'number') return null;
  if (!same(steps, [
    { op: 'chooseValue', who: YOU, what: 'cardName', as: cn.as, link: 'cardName', cardKind: 'nonland' },
    { op: 'chooseValue', who: YOU, what: 'number', min: 1, as: cc.as, link: 'chosenNumber' },
    { op: 'reveal', who, what: { ref: 'each', filter: { zone: 'library', owner: who } } },
    { op: 'if', cond: { cond: 'compare', left: { q: 'count', of: { ref: 'each', filter: { chosen: { link: 'cardName', quality: 'cardName' }, zone: 'library', owner: who, isCard: true } } }, op: '==', right: { q: 'chosenNumber', link: 'chosenNumber' } }, then: [{ op: 'damage', source: { ref: 'self' }, to: who, amount: d.amount }] },
    { op: 'shuffle', who },
  ])) return null;
  st.used.add(who.id);
  st.mentioned.add(`t:${who.id}`);
  return { clauses: [plain(`choose a nonland card name and a number greater than 0. Target player reveals their library. If that library contains exactly the chosen number of cards with the chosen name, ~ deals ${K.qty(d.amount, st)} damage to that player. Then that player shuffles`, { standalone: true })], consumed: 5 };
}

/**
 * `removeCounterOrHatch` (CR 122.1, 608.2c, 701.21a, 611.2a; Cocoon, eff.edhh27.removeCounter.ifCant.sacrifice.counterAndFlyingOnEnchanted): "remove a pupa counter from ~. If
 * you can't, sacrifice it, put a +1/+1 counter on enchanted creature, and that creature gains flying.": with a counter of the kind on the Aura one is removed; with none, the Aura
 * is sacrificed, the creature it enchanted gets a +1/+1 counter and gains flying with no end.
 */
function removeCounterOrHatch(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || !keysAre(s, ['op', 'cond', 'then', 'else']) || s.then.length !== 1) return null;
  const r = s.then[0]!;
  if (r.op !== 'removeCounters' || typeof r.kind !== 'string' || !/^[a-z]+$/.test(r.kind)) return null;
  const on = { ref: 'attachedTo' };
  if (!same(s, {
    op: 'if', cond: { cond: 'compare', left: { q: 'counters', on: { ref: 'self' }, kind: r.kind }, op: '>=', right: 1 },
    then: [{ op: 'removeCounters', from: { ref: 'self' }, kind: r.kind, count: 1 }],
    else: [{ op: 'sacrifice', what: { ref: 'self' } }, { op: 'putCounters', on, kind: '+1/+1', count: 1 }, { op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: on, mods: [{ layer: 6, add: [{ kind: 'keyword', keyword: 'flying', text: 'flying' }] }] }] }],
  })) return null;
  const a = /^[aeiou]/.test(r.kind) ? 'an' : 'a';
  return { clauses: [plain(`remove ${a} ${r.kind} counter from ~. If you can't, sacrifice it, put a +1/+1 counter on enchanted creature, and that creature gains flying`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-h-27 (render/fold.ts#foldAt). */
export function foldEdhH27(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return gainLifeItsManaValue(list, i, st) ?? damageToCantBePreventedOrRedirected(list, i, st) ?? nameAndNumberExactCountInLibrary(list, i, st) ?? removeCounterOrHatch(list, i, st);
}
