/**
 * Round edh-j-40: the folds of the steps its templates build (render/fold.ts#foldAt tries `foldEdhJ40` after the other slices' own folds). A fold applies only when every part is exactly
 * what the idiom says. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

/**
 * `coinFlipDestroyChosen` (CR 601.2c, 601.7a, 705.1; Mogg Assassin, template eff.edhj40.chooseTwoCreatures.coinFlipDestroy): "You choose target creature an opponent controls, and that opponent
 * chooses target creature. Flip a coin. If you win the flip, destroy the creature you chose. If you lose the flip, destroy the creature your opponent chose." Exactly one coin flip by you whose
 * win destroys one target and whose loss destroys another, nothing else in it. The targets' own wording (the opponent chooses the second) is the spec's, read by the template.
 */
export function foldEdhJ40(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const f = list[i];
  if (f?.op !== 'flipCoin' || JSON.stringify(f.who) !== '{"ref":"you"}' || Object.keys(f).some((k) => !['op', 'who', 'onWin', 'onLose'].includes(k))) return null;
  const [w, l] = [f.onWin, f.onLose];
  if (w?.length !== 1 || l?.length !== 1) return null;
  const [a, b] = [w[0]!, l[0]!];
  if (a.op !== 'destroy' || b.op !== 'destroy' || Object.keys(a).length !== 2 || Object.keys(b).length !== 2) return null;
  const [x, y] = [a.what as { ref?: string; id?: string }, b.what as { ref?: string; id?: string }];
  if (x.ref !== 'target' || y.ref !== 'target' || Object.keys(x).length !== 2 || Object.keys(y).length !== 2 || x.id === y.id) return null;
  // the targets are exactly the idiom's: t(win) a creature an opponent controls, t(loss) any creature chosen by the controller of the first (TargetSpec.chooser)
  const [sa, sb] = [st.specs.get(String(x.id)), st.specs.get(String(y.id))];
  if (sa === undefined || sb === undefined) return null;
  const ok = (sp: typeof sa, extra: object): boolean => JSON.stringify({ kind: sp.kind, min: sp.min, max: sp.max, filter: sp.filter, chooser: sp.chooser }) === JSON.stringify({ kind: 'object', min: 1, max: 1, ...extra });
  if (!ok(sa, { filter: { types: ['Creature'], controller: 'opponent' } })) return null;
  if (!ok(sb, { filter: { types: ['Creature'] }, chooser: { ref: 'controllerOf', object: { ref: 'target', id: x.id } } })) return null;
  st.used.add(String(x.id));
  st.used.add(String(y.id));
  return {
    clauses: [
      plain('you choose target creature an opponent controls, and that opponent chooses target creature', { standalone: true }),
      plain('flip a coin', { standalone: true }),
      plain('if you win the flip, destroy the creature you chose', { standalone: true }),
      plain('if you lose the flip, destroy the creature your opponent chose', { standalone: true }),
    ],
    consumed: 1,
  };
}
