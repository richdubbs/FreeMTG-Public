/**
 * edh-j-616: the fold of its template (parser/templates/zz-cloud/edh-j-616.json), called from render/fold.ts#foldAt.
 *
 * `returnCounters` (CR 610.3c, 603.6a, 122.1; Lagrella, the Magpie; rid.edhj616.exiledReturnThisWay.counters): an exile that lasts "until ~ leaves the battlefield" plus "When an exiled card
 * enters under your control this way, put N counters on it.": one `move` with `returnCounters`, said as the exile and then that sentence.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

function returnCounters(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'move' || s.returnCounters === undefined || s.until === undefined || s.guard !== undefined || s.as !== undefined || s.link !== undefined || s.remember !== undefined) return null;
  const { returnCounters: rc, ...rest } = s;
  // the exile is the first instruction of its list: its target is introduced here, whatever a probe of an earlier fold left in the state
  if (i === 0 && s.what.ref === 'target') { st.mentioned.delete(`t:${s.what.id}`); st.used.delete(s.what.id); }
  const head = K.steps([rest as EffectStep], st).replace(/\.$/, '');
  if (!Number.isInteger(rc.count) || rc.count < 1 || !/^([+-]\d+\/[+-]\d+|[a-z]+)$/.test(rc.kind)) return null; // a fixed number of one kind, as the counter's own name
  const put = `put ${rc.count} ${rc.kind} counter${rc.count === 1 ? '' : 's'}`;
  return {
    clauses: [plain(head, { standalone: true }), plain(`when 1 exiled card enters under your control this way, ${put} on it`, { standalone: true })],
    consumed: 1,
  };
}

/** The folds of edh-j-616 (render/fold.ts#foldAt). */
export function foldEdhJ616(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return returnCounters(list, i, st);
}
