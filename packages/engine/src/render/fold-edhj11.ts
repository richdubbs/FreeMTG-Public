/**
 * edh-j-11 (Commander group B/D, part 11): the folds of its templates (parser/templates/zz-cloud/edh-j-11.json), called from render/fold.ts#foldAt. Each applies only when every
 * part is exactly what the idiom says, with no guard or duration on any step it does not expect.
 *
 * `youAndPlayerDrawThenDiscard` (CR 121.1, 701.9a-b, 101.4, 608.2c, 608.2e; Cait, Cage Brawler, eff.edhj11.youAnd.drawThenDiscard): "you and defending player each draw a card, then discard a
 * card": the controller and the other named player draw the same fixed number of cards and then each discard the same fixed number (one draw and one discard instruction, each for the
 * group `youAnd`; the discard may carry the name a later "among those cards" reads).
 */
import type { EffectStep } from '../types/ability';
import { acting } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function youAndPlayerDrawThenDiscard(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [d, x] = [list[i], list[i + 1]];
  if (d?.op !== 'draw' || x?.op !== 'discard' || d.who.ref !== 'youAnd' || !same(d.who, x.who) || Object.keys(d.who).length !== 2) return null;
  if (typeof d.count !== 'number' || typeof x.count !== 'number' || x.mode !== undefined || x.filter !== undefined) return null;
  if (d.guard !== undefined || d.as !== undefined || x.guard !== undefined || (x as { upTo?: unknown }).upTo !== undefined) return null;
  const other = K.player(d.who.other, st, 'subject');
  const draw = K.clause({ ...d, who: { ref: 'you' } }, st);
  const disc = K.clause({ ...x, who: { ref: 'you' } }, st);
  if (!draw.imp.startsWith('draw ') || !disc.imp.startsWith('discard ') || draw.standalone === true || disc.standalone === true) return null;
  const text = `you and ${other.text} each ${draw.imp}, then ${disc.imp}`;
  return { clauses: [acting('you', text, text)], consumed: 2 };
}

/** The folds of edh-j-11 (render/fold.ts#foldAt). */
export function foldEdhJ11(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return youAndPlayerDrawThenDiscard(list, i, st);
}
