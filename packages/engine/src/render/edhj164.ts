/**
 * edh-j-164 (CR 614.1a, 614.6, 701.24a, 400.3, 611.2a; cites from memory, unverified):
 *   "Until end of turn, if one or more creatures would enter from exile or after being cast from exile, their owners shuffle them into their libraries instead."
 * Two replacements of one resolved effect, one for a creature entering the battlefield from exile and one for a creature spell cast from exile that would enter, each putting the
 * creature into its owner's library and then shuffling that library. Parser: eff.edhj164.creaturesFromExile.thisTurn.shuffleIntoLibrary. Anything else is not said here (null).
 */
import type { EffectStep } from '../types/ability';
import { K } from './kernel';
import type { RenderState } from './state';

type EffectOp = Extract<EffectStep, { op: 'effect' }>;
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The sentence (no final period) of the shuffle-instead replacements of `s`, or null when `s` is not exactly that shape. */
export function creaturesFromExileShuffle(s: EffectOp, st: RenderState): string | null {
  if (s.duration === undefined || s.duration.d !== 'endOfTurn' || s.effects.length !== 2) return null;
  const [a, b] = s.effects;
  if (a?.s !== 'replace' || b?.s !== 'replace') return null;
  const body = {
    b: 'modify', destination: { zone: 'library' },
    then: { as: 'moved', do: [{ op: 'shuffle', who: { ref: 'ownerOf', object: { ref: 'bound', name: 'moved' } } }] },
  };
  const creature = { types: ['Creature'] };
  if (a.optional !== undefined || a.selfReplacement !== undefined || a.shield !== undefined || a.condition !== undefined || !same(a.body, body)) return null;
  if (!same(a.replaces, { ev: 'zoneChange', subject: creature, from: 'exile', to: 'battlefield' })) return null;
  if (b.optional !== undefined || b.selfReplacement !== undefined || b.shield !== undefined || !same(b.body, body)) return null;
  if (!same(b.replaces, { ev: 'zoneChange', subject: creature, from: 'stack', to: 'battlefield' })) return null;
  if (!same(b.condition, { cond: 'wasCast', from: 'exile', object: { ref: 'event', role: 'subject' } })) return null;
  return `${K.dur(s.duration, st)}, if one or more creatures would enter from exile or after being cast from exile, their owners shuffle them into their libraries instead`;
}
