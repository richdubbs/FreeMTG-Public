/**
 * edh-j-530 (replacement worker): the fold of its template (parser/templates/zz-cloud/edh-j-530.json), called from render/fold.ts#foldAtPlain. It applies only when every part is exactly
 * what the idiom says. A new fold file never imports a value from render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

const CARD = { ref: 'bound', name: 'exiledDelay' };

/**
 * `eachUpkeepRemoveDelayCounterThenCopy` (CR 702.62a, 707.10, 603.7, 122.1; Ertai's Meddling, eff.edhj530.eachUpkeepOfThatPlayer.removeDelayCounterThenCopy): "At the beginning of each of that
 * player's upkeeps, if that card is exiled, remove a delay counter from it. If the card has no delay counters on it, the player puts it onto the stack as a copy of the original spell.": a
 * delayed trigger with no end, at every upkeep of the controller of the exiled card (the player whose spell it was), that takes a counter off while the card is in exile and, when none is left, puts a
 * copy of the spell it was exiled as onto the stack. "If that card is exiled" is an intervening "if" (CR 603.4): checked as the trigger would trigger and again as it resolves.
 */
function eachUpkeepRemoveDelayCounterThenCopy(list: EffectStep[], i: number): Folded | null {
  const shape = {
    op: 'delay', when: { at: 'step', step: 'upkeep', whose: { ref: 'controllerOf', object: CARD } }, once: false, duration: { d: 'permanent' }, capture: ['exiledDelay'],
    do: [{ op: 'if', cond: { cond: 'matches', object: CARD, filter: { zone: 'exile' } }, then: [
      { op: 'removeCounters', from: CARD, kind: 'delay', count: 1 },
      { op: 'if', cond: { cond: 'not', of: { cond: 'matches', object: CARD, filter: { counters: { kind: 'delay' } } } }, then: [{ op: 'copy', what: CARD, result: 'spell', who: { ref: 'controllerOf', object: CARD }, ofExiledSpell: true }] },
    ], intervening: true }],
  };
  if (!same(list[i], shape)) return null;
  return { clauses: [plain("at the beginning of each of that player's upkeeps, if that card is exiled, remove a delay counter from it", { standalone: true }), plain('if the card has no delay counters on it, the player puts it onto the stack as a copy of the original spell', { standalone: true })], consumed: 1 };
}

export function foldEdhJ530(list: EffectStep[], i: number): Folded | null {
  return eachUpkeepRemoveDelayCounterThenCopy(list, i);
}
