/**
 * edh-f-46 (group F, round edh-f-46): the folds of its templates (parser/templates/zz-cloud/edh-f-46.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const b = (name: string): object => ({ ref: 'bound', name });
const YOU = { ref: 'you' };
const IT = { ref: 'iterating' };
const named = (s: EffectStep | undefined): string | null => (typeof (s as { as?: unknown } | undefined)?.as === 'string' ? (s as { as: string }).as : null);
const said = (st: RenderState, id: string): void => { st.used.add(id); st.mentioned.add(`t:${id}`); };
/** The id of a `target` reference to one target player (any player), `another` one when `distinctFrom` is given; or null. */
function targetPlayer(ref: unknown, st: RenderState, distinctFrom?: string): string | null {
  const r = ref as { ref?: string; id?: string } | undefined;
  if (r?.ref !== 'target' || typeof r.id !== 'string') return null;
  const spec = st.specs.get(r.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1 || !same(spec.players, { who: 'any' }) || spec.filter !== undefined || spec.chooser !== undefined || spec.random === true) return null;
  if (!same(spec.distinctFrom, distinctFrom === undefined ? undefined : [distinctFrom])) return null;
  return r.id;
}

/**
 * `eachPlayerGainsFromRight` (CR 608.2d, 101.4, 613.1b, 611.2a; Inniaz, the Gale Force, eff.edhf46.eachPlayer.gainsControl.nonlandOfYourChoice.ofPlayerToTheirRight): for each
 * player you choose one nonland permanent the player to their right controls; each chosen permanent's control goes to the player to its controller's left, all at once, with no end.
 */
function eachPlayerGainsFromRight(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 2);
  const f = steps[0];
  if (steps.length !== 2 || f?.op !== 'forEach' || typeof f.gather !== 'string') return null;
  if (!same(steps, [
    { op: 'forEach', over: { ref: 'each', who: 'player' }, as: f.as, gather: f.gather, do: [
      { op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { notTypes: ['Land'], controller: { ref: 'seat', side: 'right', of: IT } } }, min: 1, max: 1, as: f.gather },
    ] },
    { op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: b(f.gather), mods: [{ layer: 2, controller: { ref: 'seat', side: 'right', inverse: true, of: { ref: 'controllerOf', object: { ref: 'subject' } } } }] }] },
  ])) return null;
  return { clauses: [plain('each player gains control of a nonland permanent of your choice controlled by the player to their right', { standalone: true })], consumed: 2 };
}

/**
 * `exchangeSameNumber` (CR 701.12a, 701.12b, 608.2d, 613.1b; Cultural Exchange, eff.edhf46.chooseAnyNumber.sameNumber.twoTargetPlayers.exchangeControl): you choose any number of
 * creatures the first target player controls and exactly as many the other target player controls; if as many were chosen on both sides, each group's control goes to the other
 * player, with no end.
 */
function exchangeSameNumber(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 3);
  const [c1, c2] = steps;
  const n1 = named(c1);
  const n2 = named(c2);
  if (steps.length !== 3 || c1?.op !== 'chooseObjects' || c2?.op !== 'chooseObjects' || n1 === null || n2 === null) return null;
  const fa = c1.from as { filter?: { controller?: unknown } };
  const fb = c2.from as { filter?: { controller?: unknown } };
  const ia = targetPlayer(fa.filter?.controller, st);
  const ib = ia === null ? null : targetPlayer(fb.filter?.controller, st, ia);
  if (ia === null || ib === null) return null;
  const pa = { ref: 'target', id: ia };
  const pb = { ref: 'target', id: ib };
  const creatures = (p: object): object => ({ ref: 'each', filter: { types: ['Creature'], controller: p } });
  const count = { q: 'count', of: b(n1) };
  if (!same(steps, [
    { op: 'chooseObjects', who: YOU, from: creatures(pa), min: 0, max: 'any', as: n1 },
    { op: 'chooseObjects', who: YOU, from: creatures(pb), min: count, max: count, as: n2 },
    { op: 'if', cond: { cond: 'compare', left: { q: 'count', of: b(n2) }, op: '==', right: count }, then: [
      { op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: b(n1), mods: [{ layer: 2, controller: pb }] }, { s: 'continuous', affects: b(n2), mods: [{ layer: 2, controller: pa }] }] },
    ] },
  ])) return null;
  said(st, ia);
  said(st, ib);
  return { clauses: [plain('choose any number of creatures target player controls. Choose the same number of creatures another target player controls. Those players exchange control of those creatures', { standalone: true })], consumed: 3 };
}

export function foldEdhF46(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachPlayerGainsFromRight(list, i) ?? exchangeSameNumber(list, i, st);
}
