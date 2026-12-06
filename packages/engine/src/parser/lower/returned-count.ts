/**
 * Pass edh-d-114 (CR 400.7, 608.2h, 102.3; Sudden Salvation): "Return them to the battlefield tapped under their owners' control. You draw a card for each opponent who controls one or
 * more of those permanents." The count reads the permanents the move put onto the battlefield, new objects (CR 400.7) that the target reference no longer finds: when a
 * `countPlayers.controlsIs` filter is exactly `{is: <target>}` and an earlier instruction of the same sequence moved that very target onto the battlefield, the filter reads the
 * move's result instead (the move is named with `as`). Anything else stays as it was.
 */
import type { Draft, Rec } from './types';
import { cloneDraft, isRec, sequences, visit } from './util';

const isCount = (n: Rec): boolean => n['q'] === 'countPlayers' && isRec(n['controlsIs']) && isRec(n['controlsIs']['filter']) && Object.keys(n['controlsIs']['filter']).length === 1
  && isRec((n['controlsIs']['filter'] as Rec)['is']) && ((n['controlsIs']['filter'] as Rec)['is'] as Rec)['ref'] === 'target';

export function lowerReturnedCount(draft: Draft): Draft {
  let wanted = false;
  for (const seq of sequences(draft)) for (const u of seq) visit(u.steps, (n) => { if (isCount(n)) wanted = true; });
  if (!wanted) return draft;
  const d = cloneDraft(draft);
  for (const seq of sequences(d)) {
    const moved = new Map<string, Rec>(); // target id -> the top-level move that put it onto the battlefield
    for (const u of seq) {
      for (const st of u.steps) {
        if (!isRec(st)) continue;
        visit(st, (n) => {
          if (!isCount(n)) return;
          const f = (n['controlsIs'] as Rec)['filter'] as Rec;
          const mv = moved.get(String((f['is'] as Rec)['id']));
          if (mv === undefined) return;
          if (typeof mv['as'] !== 'string') mv['as'] = 'returned';
          f['is'] = { ref: 'bound', name: mv['as'] };
        });
        const what = st['what'];
        const to = st['to'];
        if (st['op'] === 'move' && isRec(what) && what['ref'] === 'target' && Object.keys(what).length === 2 && isRec(to) && to['zone'] === 'battlefield' && st['guard'] === undefined) moved.set(String(what['id']), st);
      }
    }
  }
  return d;
}
