/**
 * Commander round edh-e-153 (group E): the folds of the steps its templates build (render/fold.ts#foldAt tries `foldEdhE153` after the other slices' own folds).
 * A fold applies only when every part is exactly what the idiom says. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { isComputed } from './steps-util';
import { firstAlt } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * "Destroy all artifacts. They can't be regenerated. The controller of each of those artifacts gains life equal to its mana value." (Seeds of Innocence; CR 701.8a, 701.8c, 608.2c, 608.2h,
 * 202.3): every artifact is destroyed (no regeneration), then each one's controller (as it last existed) gains life equal to that artifact's mana value. Exactly the two steps of
 * eff.edhe153.destroyAllArtifacts.noRegen.controllerGainsManaValue and nothing else.
 */
function destroyAllArtifactsControllerGains(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const [d, f] = [list[i], list[i + 1]];
  if (d?.op !== 'destroy' || f?.op !== 'forEach' || d.guard !== undefined || f.guard !== undefined || d.as !== 'destroyedThisWay' || d.regeneration !== 'cant') return null;
  if (!same(d.what, { ref: 'each', filter: { types: ['Artifact'] } }) || Object.keys(d).some((k) => !['op', 'what', 'regeneration', 'as'].includes(k))) return null;
  const loop = {
    op: 'forEach', over: { ref: 'bound', name: 'destroyedThisWay' }, as: 'artifactDestroyed',
    do: [{ op: 'gainLife', who: { ref: 'controllerOf', object: { ref: 'bound', name: 'artifactDestroyed' } }, amount: { q: 'stat', stat: 'manaValue', of: { ref: 'bound', name: 'artifactDestroyed' } } }],
  };
  if (!same(f, loop)) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes('destroyedThisWay') || JSON.stringify(x).includes('artifactDestroyed'))) return null;
  return { clauses: [plain("destroy all artifacts. they can't be regenerated. the controller of each of those artifacts gains life equal to its mana value", { standalone: true })], consumed: 2 };
}

const isBound = (ref: ObjRef, name: string | undefined): boolean => name !== undefined && ref.ref === 'bound' && ref.name === name;

/**
 * "Search target player's library for X cards, where X is the number of cards in your hand, and exile them." (Neverending Torment; CR 701.23a, 701.23d, 107.3, 608.2h): an unrestricted
 * search of a player's library for exactly a computed number of cards (`min` = `max`, so the searcher finds that many when the library has them, 701.23d) and the exile of exactly the cards
 * found. The "where X is" clause stands between the description and the "and"; the twin of render/fold-edhc66.ts#searchUpToXWhereThenExile, which says "up to".
 */
function searchExactlyXWhereThenExile(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'search' || b?.op !== 'move' || a.as === undefined || !isBound(b.what, a.as) || a.zone !== 'library' || a.owner === undefined) return null;
  if (a.who.ref !== 'you' || a.reveal === true || a.and !== undefined || a.guard !== undefined || b.guard !== undefined || b.until !== undefined) return null;
  if (Object.keys(a.filter).length !== 0 || typeof a.max !== 'object' || !isComputed(a.max) || !same(a.min, a.max)) return null;
  if (Object.keys(a).some((k) => !['op', 'who', 'zone', 'owner', 'filter', 'min', 'max', 'as'].includes(k))) return null;
  if (b.to.zone !== 'exile' || Object.keys(b).some((k) => !['op', 'what', 'to'].includes(k)) || Object.keys(b.to).some((k) => k !== 'zone')) return null;
  const ca = K.clause(a, st); // binds the cards found ("them", "those cards") and names the player searched ("target player's")
  const owner = /^search (.+) library for /.exec(firstAlt(ca.imp))?.[1];
  if (owner === undefined) return null;
  const info = st.info.get(`b:${a.as}`);
  if (info === undefined || !info.plural) return null;
  st.info.set(`b:${a.as}`, { ...info, alts: [...(info.alts ?? []), 'them', 'those cards'] });
  K.clause(b, st);
  return { clauses: [plain(`search ${owner} library for x cards, where x is ${K.qty(a.max, st)}, and exile them`, { standalone: true })], consumed: 2 };
}

/** The folds of edh-e-153 (render/fold.ts#foldAt). */
export function foldEdhE153(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return destroyAllArtifactsControllerGains(list, i, st) ?? searchExactlyXWhereThenExile(list, i, st);
}
