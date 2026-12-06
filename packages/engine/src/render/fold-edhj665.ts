/**
 * edh-j-665 (replacement worker): the fold of its template (parser/templates/zz-cloud/edh-j-665.json), called from render/fold.ts#foldAtPlain. It applies only when every part is exactly
 * what the idiom says. A new fold file never imports a value from render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

const ATTRACTION = { ref: 'bound', name: 'chosen' };

/**
 * `visitCopyExiledMayCast` (CR 701.52a, 603.7, 611.2b, 707.12; Myra the Magnificent, eff.edhj665.visitCopyExiledMayCast): "For as long as that Attraction is on the battlefield, whenever you visit it,
 * copy the exiled card. You may cast the copy without paying its mana cost.": a delayed trigger that lasts while the chosen Attraction stays on the battlefield, at every visit of it by you.
 */
function visitCopyExiledMayCast(list: EffectStep[], i: number): Folded | null {
  const shape = {
    op: 'delay', when: { at: 'event', event: { ev: 'action', verb: 'visit', actor: 'you', object: { is: ATTRACTION } } },
    duration: { d: 'until', event: { ev: 'zoneChange', subject: { is: ATTRACTION }, from: 'battlefield' } }, capture: ['moved'], requireBound: ['chosen'],
    do: [{ op: 'cast', what: { ref: 'bound', name: 'moved' }, copyIn: 'exile', optional: true, free: true, who: { ref: 'you' } }],
  };
  if (!same(list[i], shape)) return null;
  return { clauses: [plain('for as long as that attraction is on the battlefield, whenever you visit it, copy the exiled card', { standalone: true }), plain('you may cast the copy without paying its mana cost', { standalone: true })], consumed: 1 };
}

export function foldEdhJ665(list: EffectStep[], i: number): Folded | null {
  return visitCopyExiledMayCast(list, i);
}
