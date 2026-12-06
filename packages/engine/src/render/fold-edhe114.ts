/**
 * edh-e-114 (Commander effort, group E, reveal-until puts): the folds of its templates (parser/templates/zz-cloud/edh-e-114.json), called from render/fold.ts#foldAt.
 * A new fold-*.ts never imports a value from render/fold.ts (an import cycle): the folded shape is returned through the `Folded` type only. Each applies only when every part
 * is exactly what the idiom says.
 *
 * `putHitAttachedRestBottomRandom` (CR 701.20a, 701.20b, 303.4f, 401.4, 608.2c; Rohirrim Chargers, eff.edhe114.put.obj.battlefield.attached.thenRestBottomRandom): after YOUR
 * "reveal cards from the top of your library until you reveal <a card>", "Put that card onto the battlefield attached to <an object>, then put the rest on the bottom of your library in a
 * random order.": the one card it stopped at enters under your control attached to the object, every other revealed card (still in the library) goes to the bottom in a random order.
 */
import type { EffectStep } from '../types/ability';
import { cloneState } from './state';
import type { RenderState } from './state';
import { acting } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { AMBIGUOUS, restOfGroup } from './refs';

function putHitAttachedRestBottomRandom(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [rv, a, b] = [list[i], list[i + 1], list[i + 2]];
  if (rv?.op !== 'revealUntil' || rv.who.ref !== 'you' || a?.op !== 'move' || b?.op !== 'move' || a.what.ref !== 'bound' || b.what.ref !== 'each') return null;
  if (rv.guard !== undefined || rv.count !== undefined || JSON.stringify(rv.filter).includes('"ref"')) return null;
  if ([a, b].some((s) => s.guard !== undefined || s.as !== undefined || s.until !== undefined || s.link !== undefined || s.remember !== undefined)) return null;
  const to = a.to;
  if (to.zone !== 'battlefield' || to.attachedTo === undefined || JSON.stringify({ ...to, attachedTo: 0 }) !== JSON.stringify({ zone: 'battlefield', controller: { ref: 'you' }, attachedTo: 0 })) return null;
  if (JSON.stringify(b.to) !== JSON.stringify({ zone: 'library', position: 'bottom', order: 'random' })) return null;
  if (rv.as !== a.what.name) return null;
  const rest = restOfGroup(b.what.filter);
  if (rest === null || rest.chosen !== a.what.name || rest.group !== rv.revealed) return null;
  // the card it stopped at must be nameable ("that card") beside the object it is attached to; probed on a copy of the state
  const probe = cloneState(st);
  K.clause(rv, probe);
  if (K.obj(a.what, probe, 'object').text.includes(AMBIGUOUS)) return null;
  const first = K.clause(rv, st);
  const that = K.obj(a.what, st, 'object');
  const host = K.obj(to.attachedTo, st, 'object');
  if (that.plural || host.plural || host.text.includes(AMBIGUOUS)) return null;
  K.obj(b.what, st, 'object');
  const tail = 'on the bottom of your library in a random order';
  const text = `${first.imp}. put ${that.text} onto the battlefield attached to ${host.text}, then put the rest ${tail}`;
  const sub = `${first.sub}. put ${that.text} onto the battlefield attached to ${host.text}, then put the rest ${tail}`;
  return { clauses: [acting('you', text, sub, { standalone: true })], consumed: 3 };
}

/** The folds of edh-e-114 (render/fold.ts#foldAt). */
export function foldEdhE114(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return putHitAttachedRestBottomRandom(list, i, st);
}
