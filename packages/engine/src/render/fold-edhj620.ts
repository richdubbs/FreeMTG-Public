/**
 * edh-j-620: the fold of its template (parser/templates/zz-cloud/edh-j-620.json), called from render/fold.ts#foldAtPlain. It applies only when every part is exactly what the idiom says.
 * A new fold file never imports a value from render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/**
 * `eachUpkeepRemoveMireFromLinkedLand` (CR 603.7, 607.2a, 122.1, 400.7; Cyclopean Tomb, eff.edhj620.eachYourUpkeep.removeMireFromLinkedLand): "at the beginning of each of your upkeeps for the
 * rest of the game, remove all mire counters from a land that a mire counter was put onto with ~ but that a mire counter has not been removed from with ~.": a delayed trigger with no end, at
 * each of your upkeeps, in which you choose one land the source put a mire counter onto (a land that no longer has one has been cleared, or lost them, and is not a choice) and remove all its
 * mire counters.
 */
function eachUpkeepRemoveMireFromLinkedLand(list: EffectStep[], i: number): Folded | null {
  const shape = {
    op: 'delay', when: { at: 'step', step: 'upkeep', whose: 'you' }, once: false, duration: { d: 'permanent' },
    do: [
      { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { types: ['Land'], is: { ref: 'linked', link: 'counteredOnto', ever: true }, counters: { kind: 'mire' } } }, min: 1, max: 1, as: 'mireLand' },
      { op: 'removeCounters', from: { ref: 'bound', name: 'mireLand' }, kind: 'mire', count: 'all' },
    ],
  };
  if (!same(list[i], shape)) return null;
  return { clauses: [plain('at the beginning of each of your upkeeps for the rest of the game, remove all mire counters from a land that a mire counter was put onto with ~ but that a mire counter has not been removed from with ~', { standalone: true })], consumed: 1 };
}

export function foldEdhJ620(list: EffectStep[], i: number): Folded | null {
  return eachUpkeepRemoveMireFromLinkedLand(list, i);
}
