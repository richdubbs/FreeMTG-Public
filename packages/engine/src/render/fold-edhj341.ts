/**
 * edh-j-341 folds of its templates (parser/templates/zz-cloud/edh-j-341.json), called from render/fold.ts#foldAt. Every fold compares the whole step JSON, so the card's words are
 * printed for that program only. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 * CR cites are from memory: unverified.
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { acting, plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const FIRST = { op: 'chooseValue', who: { ref: 'you' }, what: 'landType', as: 'firstLandType', link: 'firstLandType' };
const SECOND = { op: 'chooseValue', who: { ref: 'you' }, what: 'landType', options: ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'], as: 'secondLandType', link: 'secondLandType' };
const BECOMES = (duration: unknown) => ({
  op: 'effect',
  duration,
  effects: [{ s: 'continuous', affects: { ref: 'each', filter: { types: ['Land'], chosen: { link: 'firstLandType', quality: 'landType' } } }, mods: [{ layer: 4, subtypes: { chosen: 'secondLandType', chosenSets: true } }] }],
});

/**
 * `chooseLandTypeAndBasicThenLandsOfFirstBecomeSecond` (CR 205.3i, 305.7, 611.2c, 613.1d; Vision Charm, eff.edhj341.choose.landTypeAndBasicLandType and
 * eff.edhj341.becomes.secondChosenType.landsOfFirst): "Choose a land type and a basic land type. Each land of the first chosen type becomes the second chosen type until end of turn."
 */
function chooseLandTypeAndBasicThenLandsOfFirstBecomeSecond(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const [a, b, c] = [list[i], list[i + 1], list[i + 2]];
  if (!same(a, FIRST) || !same(b, SECOND) || c?.op !== 'effect') return null;
  if (!same(c, BECOMES((c as { duration?: unknown }).duration))) return null;
  const d = (c as { duration?: unknown }).duration;
  if (!same(d, { d: 'endOfTurn' })) return null;
  return {
    clauses: [
      plain('choose a land type and a basic land type', { standalone: true }),
      plain('each land of the first chosen type becomes the second chosen type until end of turn', { standalone: true }),
    ],
    consumed: 3,
  };
}

const PILE = 'exiledPile';
/** The exile of an object and your top N cards face down as one pile: `move` of the union, bound as `exiledPile`. Returns the object and N, or null. */
function exilePile(s: EffectStep | undefined): { what: ObjRef; n: number } | null {
  if (s?.op !== 'move' || s.guard !== undefined || s.until !== undefined || s.as !== PILE || !same(s.to, { zone: 'exile', faceDown: true })) return null;
  const w = s.what as { ref?: string; of?: unknown[] };
  if (w.ref !== 'union' || w.of?.length !== 2) return null;
  const [o, top] = w.of as [ObjRef, ObjRef];
  if (o.ref === 'each' || o.ref === 'topCards' || o.ref === 'union' || top.ref !== 'topCards' || !same(top.player, { ref: 'you' }) || typeof top.count !== 'number' || top.count < 2) return null;
  return { what: o, n: top.count };
}

/**
 * `exileItAndTopNFaceDownPile` (CR 700.3, 406.3, 701.20a, 608.2c; templates eff.edhj341.exileItAndTopN.facedownPile and eff.edhj341.shuffleThatPile.putOnTop; Triumph of Saint Katherine):
 * "Exile it and the top six cards of your library in a face-down pile." and, as the next step, "If you do, shuffle that pile and put it back on top of your library.": the object and
 * your top N cards exiled face down as one pile, then (if any were exiled) exactly those cards put back on top of your library in a random order (the pile's shuffle).
 */
function exileItAndTopNFaceDownPile(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const e = exilePile(list[i]);
  if (e === null) return null;
  const what = K.obj(e.what, st, 'object').text;
  const text = `exile ${what} and the top ${e.n} cards of your library in a face-down pile`;
  const back = list[i + 1];
  const put = { op: 'if', cond: { cond: 'did', step: PILE }, then: [{ op: 'move', what: { ref: 'bound', name: PILE }, to: { zone: 'library', position: 'top', order: 'random' } }] };
  if (back !== undefined && same(back, put) && !list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"${PILE}"`))) {
    return { clauses: [acting('you', text, `you ${text}`, { standalone: true }), plain('if you do, shuffle that pile and put it back on top of your library', { standalone: true })], consumed: 2 };
  }
  if (list.slice(i + 1).some((x) => JSON.stringify(x).includes(`"${PILE}"`))) return null;
  return { clauses: [acting('you', text, `you ${text}`)], consumed: 1 };
}

export function foldEdhJ341(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooseLandTypeAndBasicThenLandsOfFirstBecomeSecond(list, i, st) ?? exileItAndTopNFaceDownPile(list, i, st);
}
