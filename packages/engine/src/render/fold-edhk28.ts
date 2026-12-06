/**
 * edh-k-28: the fold of its template (parser/templates/zz-cloud/edh-k-28.json), called from render/fold.ts#foldAtPlain. It applies only when every part is exactly what the idiom says.
 * A new fold file never imports a value from render/fold.ts (an import cycle).
 *
 * `flickerCreatureAndAuras` (CR 400.7, 303.4, 603.7, 608.2c; Flickerform, eff.edhk28.flicker.creatureAndAuras): "Exile enchanted creature and all Auras attached to it. At the beginning of the next
 * end step, return that card to the battlefield under its owner's control. If you do, return the other cards exiled this way to the battlefield under their owners' control attached to that creature."
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

const HOST = { ref: 'bound', name: 'host' };
const SHAPE: unknown[] = [
  { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { is: { ref: 'attachedTo' } } }, min: 1, max: 1, as: 'host' },
  { op: 'move', what: { ref: 'union', of: [HOST, { ref: 'each', filter: { subtypes: ['Aura'], attachedToObject: HOST } }] }, to: { zone: 'exile' }, as: 'flickered' },
  {
    op: 'delay',
    when: { at: 'step', step: 'end', next: true },
    do: [
      { op: 'move', what: HOST, to: { zone: 'battlefield', controller: 'owner' }, as: 'flickerBack' },
      {
        op: 'move',
        what: { ref: 'each', filter: { is: { ref: 'bound', name: 'flickered' }, zone: 'exile', not: { is: HOST } } },
        to: { zone: 'battlefield', controller: 'owner', attachedTo: { ref: 'bound', name: 'flickerBack' } },
        guard: { cond: 'did', step: 'flickerBack' },
      },
    ],
    capture: ['flickered', 'host'],
  },
];

export function foldEdhK28(list: EffectStep[], i: number): Folded | null {
  if (!same(list.slice(i, i + 3), SHAPE)) return null;
  return {
    clauses: [
      plain('exile enchanted creature and all Auras attached to it', { standalone: true }),
      plain("at the beginning of the next end step, return that card to the battlefield under its owner's control", { standalone: true }),
      plain("if you do, return the other cards exiled this way to the battlefield under their owners' control attached to that creature", { standalone: true }),
    ],
    consumed: 3,
  };
}
