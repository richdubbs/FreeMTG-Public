/**
 * edh-j-329: the fold of its template (parser/templates/zz-cloud/edh-j-329.json), called from render/fold.ts#foldAt. It compares the whole step JSON, so the card's
 * words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The id of a `target` reference to one target player (any player), `another` one when `distinctFrom` is given; or null. */
function targetPlayer(ref: unknown, st: RenderState, distinctFrom?: string): string | null {
  const r = ref as { ref?: string; id?: string } | undefined;
  if (r?.ref !== 'target' || typeof r.id !== 'string') return null;
  const spec = st.specs.get(r.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1 || !same(spec.players, { who: 'any' }) || spec.filter !== undefined || spec.chooser !== undefined || spec.random === true) return null;
  if (!same(spec.distinctFrom, distinctFrom === undefined ? undefined : [distinctFrom])) return null;
  return r.id;
}

/**
 * `controlEachOthers` (CR 724.1, 724.1b, 724.5, 115.1; Cruel Entertainment, eff.edhj329.chooseTwoPlayers.controlEachOthersTurn): two chosen players; the first controls the
 * second during the second's next turn, and the second controls the first during the first's next turn.
 */
export function foldEdhJ329(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 2);
  const [a, b] = steps;
  if (steps.length !== 2 || a?.op !== 'controlPlayer' || b?.op !== 'controlPlayer') return null;
  const first = targetPlayer(b.who, st);
  const second = first === null ? null : targetPlayer(a.who, st, first);
  if (first === null || second === null) return null;
  const pa = { ref: 'target', id: first };
  const pb = { ref: 'target', id: second };
  if (!same(steps, [
    { op: 'controlPlayer', who: pb, controller: pa, during: 'turn' },
    { op: 'controlPlayer', who: pa, controller: pb, during: 'turn' },
  ])) return null;
  for (const id of [first, second]) { st.used.add(id); st.mentioned.add(`t:${id}`); }
  return { clauses: [plain("choose target player and another target player. the first player controls the second player during the second player's next turn, and the second player controls the first player during the first player's next turn", { standalone: true })], consumed: 2 };
}
