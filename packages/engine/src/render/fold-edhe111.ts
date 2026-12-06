/**
 * Commander lane edh-e, round edh-e-111: the fold of the steps its templates build (render/fold.ts#foldAt tries `foldEdhE111` after the other slices' own folds). A fold applies
 * only when every part is exactly what the idiom says.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { bind } from './steps-util';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * "Target opponent loses 3 life and puts a card from their hand on top of their library." (Prying Questions; CR 119.3, 401.4, 400.3, 608.2d): the one player an earlier clause or a target
 * names loses life, then chooses one card in their own hand and puts it on top of their own library. Exactly the three steps of template
 * eff.edhe111.player.loses.andPutsHandCardOnTop.
 */
function playerLosesThenPutsHandCardOnTop(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const l = list[i];
  const a = list[i + 1];
  const b = list[i + 2];
  if (l?.op !== 'loseLife' || l.guard !== undefined || l.as !== undefined) return null;
  if (a?.op !== 'chooseObjects' || a.guard !== undefined || a.random !== undefined || a.groupLimit !== undefined || a.startingWith !== undefined || a.perPlayer !== undefined || a.min !== 1 || a.max !== 1) return null;
  if (!same(a.who, l.who) || (l.who.ref !== 'target' && l.who.ref !== 'event')) return null; // one player, never a group or you
  if (!same(a.from, { ref: 'each', filter: { zone: 'hand', owner: l.who } })) return null;
  if (b?.op !== 'move' || b.guard !== undefined || b.as !== undefined || b.until !== undefined || b.link !== undefined || !same(b.what, { ref: 'bound', name: a.as })) return null;
  if (!same(b.to, { zone: 'library', position: 'top', owner: l.who })) return null;
  const who = K.player(l.who, st, 'subject');
  const amount = K.qty(l.amount, st);
  bind(st, a.as, { nouns: ['card'], plural: false });
  return { clauses: [plain(`${who.text} loses ${amount} life and puts a card from their hand on top of their library`, { standalone: true })], consumed: 3 };
}

/** The folds of edh-e-111 (render/fold.ts#foldAt). */
export function foldEdhE111(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return playerLosesThenPutsHandCardOnTop(list, i, st);
}
