/**
 * edh-j-675 (code edhj675): the fold of its templates (parser/templates/zz-cloud/edh-j-675.json), called from render/fold.ts#foldAt. As every fold, it applies only when
 * every part is exactly what the idiom says. CR cites from memory, unverified.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * "You may choose a creature card in your hand whose mana cost could be paid by some amount of, or all of, the mana you spent on {X}. If you do, you may cast that card face down
 * as a 2/2 creature spell without paying its mana cost. If the creature that spell becomes as it resolves has not been turned face up and would assign or deal damage, be dealt
 * damage, or become tapped, instead it's turned face up and assigns or deals damage, is dealt damage, or becomes tapped." (Illusionary Mask; CR 608.2d, 202.1, 107.4, 602.2b, 708.4,
 * 601.2a, 118.9, 614.1a, 708.8): an optional choice of one card of the filter (its mana cost payable by part of the mana spent on the activation), then the free face-down cast of
 * the card chosen, which carries the turn-face-up rule (`turnUpWhenActive`) or not (the rule's sentence is part of the idiom: a cast without it has no rendering here).
 */
function chooseThenCastFaceDown(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const c = list[i];
  const e = list[i + 1];
  if (c?.op !== 'chooseObjects' || !same(c.who, { ref: 'you' }) || c.guard !== undefined || c.as === undefined || c.min !== 0 || c.max !== 1) return null;
  if (c.random !== undefined || c.perPlayer !== undefined || c.startingWith !== undefined || c.damageSource === true) return null;
  // the choice is built by eff.edhn127.mayChooseA: the filter wrapped in a one-member `anyOf`
  const f = c.from.ref === 'each' && c.from.filter?.anyOf?.length === 1 && Object.keys(c.from.filter).length === 1 ? c.from.filter.anyOf[0] : undefined;
  if (f === undefined || f.costPayableByActivationMana !== true) return null;
  if (e?.op !== 'cast' || e.guard !== undefined || !same(e.who, { ref: 'you' }) || !same(e.what, { ref: 'bound', name: c.as }) || e.free !== true || e.optional !== true || e.faceDown !== true || e.turnUpWhenActive !== true) return null;
  if (Object.keys(e).sort().join(',') !== 'as,faceDown,free,op,optional,turnUpWhenActive,what,who') return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"name":${JSON.stringify(c.as)}`) || JSON.stringify(x).includes(`"name":${JSON.stringify(e.as)}`))) return null;
  // "a creature card in your hand whose mana cost ...": the noun phrase of the rest of the filter (its zone is the hand of the player: nothing else is said), then the zone and the clause
  const { costPayableByActivationMana: _c, ...rest } = f;
  if (rest.zone !== 'hand' || !same(rest.owner, 'you')) return null;
  const np = `${K.np(rest, st, { count: 'a', noZone: true })} in your hand whose mana cost could be paid by some amount of, or all of, the mana you spent on {X}`;
  return {
    clauses: [
      plain(`you may choose ${np}`, { standalone: true }),
      plain('if you do, you may cast that card face down as a 2/2 creature spell without paying its mana cost', { standalone: true }),
      plain("if the creature that spell becomes as it resolves has not been turned face up and would assign or deal damage, be dealt damage, or become tapped, instead it's turned face up and assigns or deals damage, is dealt damage, or becomes tapped", { standalone: true }),
    ],
    consumed: 2,
  };
}

/** The folds of edh-j-675 (render/fold.ts#foldAt). */
export function foldEdhJ675(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooseThenCastFaceDown(list, i, st);
}
