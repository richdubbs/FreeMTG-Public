/**
 * edh-j-304: the fold of its template (parser/templates/zz-cloud/edh-j-304.json), called from render/fold.ts#foldAt. It compares the whole step JSON, so the card's words are
 * printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const YOU = { ref: 'you' };
const KEYWORDS = ['flying', 'first strike', 'double strike', 'deathtouch', 'hexproof', 'indestructible', 'lifelink', 'menace', 'reach', 'trample', 'vigilance'] as const;
const guard = (k: string): object => ({ cond: 'exists', of: { ref: 'each', filter: { types: ['Creature'], zone: 'graveyard', owner: 'you', isCard: true, keyword: k } } });

/**
 * `keywordCounters` (CR 608.2c, 122.1b, 702.1; Kathril, Aspect Warper, eff.edhj304.keywordCounters.repeatForList.thenSelfCounters): for each of the eleven keywords in turn, when a
 * creature card in your graveyard has it you choose a creature you control (not a target) and put a counter of that keyword on it; then the source gets a +1/+1 counter for each
 * counter put this way (the counters as they were put, after any replacement effect).
 */
function keywordCounters(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 23);
  if (steps.length !== 23) return null;
  const want: object[] = [];
  KEYWORDS.forEach((k, n) => {
    want.push({ op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { types: ['Creature'], controller: 'you' } }, min: 1, max: 1, as: `kc${n}`, guard: guard(k) });
    want.push({ op: 'putCounters', on: { ref: 'bound', name: `kc${n}` }, kind: k, count: 1, as: `kp${n}`, guard: guard(k) });
  });
  want.push({ op: 'putCounters', on: { ref: 'self' }, kind: '+1/+1', count: { q: 'math', op: '+', args: KEYWORDS.map((_, n) => ({ q: 'countersPut', step: `kp${n}` })) } });
  if (!same(steps, want)) return null;
  return { clauses: [plain('put a flying counter on any creature you control if a creature card in your graveyard has flying. Repeat this process for first strike, double strike, deathtouch, hexproof, indestructible, lifelink, menace, reach, trample, and vigilance. Then put a +1/+1 counter on ~ for each counter put on a creature this way', { standalone: true })], consumed: 23 };
}

export function foldEdhJ304(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  return keywordCounters(list, i);
}
