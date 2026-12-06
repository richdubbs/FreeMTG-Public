/**
 * edh-k-43 (Commander group E, worker K=3): the folds of its templates (parser/templates/zz-cloud/edh-k-43.json), called from render/fold.ts#foldAt. A fold applies only when every
 * part is exactly what the idiom says. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 *
 * `secretChoiceMatch` (CR 608.2d, 608.2c, 101.4; Expert-Level Safe, templates eff.edhk43.youAndPlayer.secretlyChoose.oneTwoOrThree, rid.edhk43.thoseChoicesRevealed, cond.if + fl.otherwise): "You and
 * target opponent each secretly choose 1, 2, or 3. Then those choices are revealed. If they match, <effects>. Otherwise, <effects>.": the controller and one other player choose a number in
 * secret, the choices are revealed together, then the effects of the branch the choices (all the same, or not) select. Exactly that choice followed by that one branching step.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { cloneState, type RenderState } from './state';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

function secretChoiceMatch(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, f] = [list[i], list[i + 1]];
  if (c?.op !== 'chooseValue' || c.who.ref !== 'youAnd' || Object.keys(c.who).length !== 2) return null;
  if (!same({ ...c, who: undefined }, { op: 'chooseValue', what: 'number', min: 1, max: 3, secret: true, reveal: true, as: 'secretChoice', link: 'secretChoice' })) return null;
  if (f?.op !== 'if' || f.guard !== undefined || f.else === undefined || f.else.length === 0 || f.then.length === 0 || Object.keys(f).some((k) => !['op', 'cond', 'then', 'else'].includes(k))) return null;
  if (!same(f.cond, { cond: 'choicesMatch', link: 'secretChoice' })) return null;
  const other = K.player(c.who.other, st, 'subject').text;
  const yes = K.steps(f.then, cloneState(st));
  const no = K.steps(f.else, cloneState(st));
  return {
    clauses: [
      plain(`you and ${other} each secretly choose 1, 2, or 3`, { standalone: true }),
      plain('then those choices are revealed', { standalone: true }),
      plain(`if they match, ${yes}`, { standalone: true }),
      plain(`otherwise, ${no}`, { standalone: true }),
    ],
    consumed: 2,
  };
}

/**
 * `youAndPlayerSecretCreatureSacrifice` (CR 608.2d, 101.4, 701.21a; Malik, Grim Manipulator, templates eff.edhk43.youAndPlayer.secretlyChoose.creatureThatPlayerControls,
 * rid.edhk43.thoseCreatureChoicesRevealedSacrificed): "You and target opponent each secretly choose a creature that player controls. Then those choices are revealed, and that player
 * sacrifices those creatures.": the two choosers each name one creature the named player controls, both choices are revealed together, and each chosen creature is sacrificed by its
 * controller. Exactly that loop followed by that sacrifice.
 */
function youAndPlayerSecretCreatureSacrifice(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [f, z] = [list[i], list[i + 1]];
  if (f?.op !== 'forEach' || f.guard !== undefined || f.over.ref !== 'youAnd' || Object.keys(f.over).length !== 2 || f.do.length !== 1) return null;
  const other = (f.over as { other: unknown }).other;
  if (!same({ ...f, over: undefined }, { op: 'forEach', as: 'secretChooser', gather: 'secretPicked', revealChoices: true, do: [{ op: 'chooseObjects', who: { ref: 'iterating' }, from: { ref: 'each', filter: { types: ['Creature'], controller: other } }, min: 1, max: 1, as: 'secretPicked', secret: true }] })) return null;
  if (z?.op !== 'sacrifice' || z.guard !== undefined || !same(z, { op: 'sacrifice', what: { ref: 'bound', name: 'secretPicked' }, byControllers: true })) return null;
  const who = K.player(other as never, st, 'subject').text;
  return {
    clauses: [
      plain(`you and ${who} each secretly choose a creature that player controls`, { standalone: true }),
      plain('then those choices are revealed, and that player sacrifices those creatures', { standalone: true }),
    ],
    consumed: 2,
  };
}

/** The folds of edh-k-43 (render/fold.ts#foldAt). */
export function foldEdhK43(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return secretChoiceMatch(list, i, st) ?? youAndPlayerSecretCreatureSacrifice(list, i, st);
}
