/**
 * edh-h-19 (group F, round edh-h-19): the folds of its templates (parser/templates/zz-cloud/edh-h-19.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { K } from './kernel';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const b = (name: string): object => ({ ref: 'bound', name });
const IT = { ref: 'iterating' };
const named = (s: EffectStep | undefined): string | null => (typeof (s as { as?: unknown } | undefined)?.as === 'string' ? (s as { as: string }).as : null);

/**
 * `eachPlayerTopsHandCard` (CR 101.4, 401.4, 400.3, 608.2d; Sadistic Augermage, eff.edhh19.eachPlayer.puts.handCard.top): each player chooses one card from their own hand (in turn
 * order, CR 101.4), then all the chosen cards are put on top of their owners' libraries at the same time.
 */
function eachPlayerTopsHandCard(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 2);
  const n = named(steps[0]);
  if (steps.length !== 2 || n === null) return null;
  if (!same(steps, [
    { op: 'chooseObjects', who: IT, perPlayer: { ref: 'each', who: 'player' }, from: { ref: 'each', filter: { zone: 'hand', owner: IT, isCard: true } }, min: 1, max: 1, as: n },
    { op: 'move', what: b(n), to: { zone: 'library', position: 'top' } },
  ])) return null;
  return { clauses: [plain('each player puts a card from their hand on top of their library', { standalone: true })], consumed: 2 };
}

/**
 * `damageToFormerHost` (CR 608.2h, 301.5, 120.3; Unforge, eff.edhh19.ifWasAttachedToCreature.damage.thatCreature): damage to the creature an object named before was attached to as
 * it last was on the battlefield (`hostOf` with `was`): "if that Equipment was attached to a creature, ~ deals 2 damage to that creature". Exactly that one step.
 */
function damageToFormerHost(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'damage') return null;
  const to = s.to as { ref?: string; object?: ObjRef; filter?: unknown; was?: unknown };
  if (to.ref !== 'hostOf' || to.was !== true || to.object === undefined || !same(to.filter, { types: ['Creature'] })) return null;
  if (!same(s, { op: 'damage', source: s.source, to: { ref: 'hostOf', object: to.object, filter: { types: ['Creature'] }, was: true }, amount: s.amount })) return null;
  if (s.source === undefined) return null;
  const was = K.obj(to.object, st, 'subject').text;
  const src = K.obj(s.source, st, 'subject');
  return { clauses: [plain(`if ${was} was attached to a creature, ${src.text} ${src.plural ? 'deal' : 'deals'} ${K.qty(s.amount, st)} damage to that creature`, { standalone: true })], consumed: 1 };
}

export function foldEdhH19(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachPlayerTopsHandCard(list, i) ?? damageToFormerHost(list, i, st);
}
