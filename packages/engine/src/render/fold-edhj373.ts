/**
 * edh-j-373 (Commander replacement worker; code edhj373): the folds of its templates (parser/templates/zz-cloud/edh-j-373.json), called from render/fold.ts#foldAt. Each applies only when
 * every part is exactly what the idiom says, with no guard or duration on any step it does not expect.
 *
 * `drawsThenExilesFromHand` (CR 121.1, 406.1, 608.2c; Arcane Artisan, eff.edhj373.player.drawsThenExilesFromHand): "Target player draws a card, then exiles a card from their hand.": the
 * player draws a fixed number of cards, then chooses that many cards of their own hand (the whole hand when it is smaller) and exiles them; the exiled cards carry the name a later
 * "exiled this way" reads.
 */
import type { EffectStep } from '../types/ability';
import { acting } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function drawsThenExilesFromHand(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [d, c, m] = [list[i], list[i + 1], list[i + 2]];
  if (d?.op !== 'draw' || typeof d.count !== 'number' || d.count < 1 || d.who.ref === 'each' || d.guard !== undefined || d.as !== undefined) return null;
  if (Object.keys(d).some((k) => !['op', 'who', 'count'].includes(k))) return null;
  if (c?.op !== 'chooseObjects' || c.as === undefined || typeof c.min !== 'number' || c.min < 1 || c.max !== c.min || !same(c.who, d.who) || c.guard !== undefined) return null;
  if (!same(c.from, { ref: 'each', filter: { zone: 'hand', owner: d.who } })) return null;
  if (Object.keys(c).some((k) => !['op', 'who', 'from', 'min', 'max', 'as'].includes(k))) return null;
  if (m?.op !== 'move' || !same({ ...m, as: undefined }, { op: 'move', what: { ref: 'bound', name: c.as }, to: { zone: 'exile' }, as: undefined })) return null;
  const who = K.player(d.who, st, 'subject').text;
  K.clause(d, st); // the same state changes (what the player and the cards are called later) as the three steps rendered one by one
  K.clause(c, st);
  K.clause(m, st);
  const text = `${who} draws ${d.count} card${d.count === 1 ? '' : 's'}, then exiles ${c.min} card${c.min === 1 ? '' : 's'} from their hand`;
  return { clauses: [acting('x', text, text)], consumed: 3 };
}

/** The folds of edh-j-373 (render/fold.ts#foldAt). */
export function foldEdhJ373(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return drawsThenExilesFromHand(list, i, st);
}
