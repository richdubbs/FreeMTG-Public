/**
 * edh-f-35 (Commander group F, round edh-f-35): the folds of its templates (parser/templates/zz-cloud/edh-f-35.json), called from render/fold.ts#foldAt.
 *
 * `putOnTopOrReturnThose` (CR 608.2c, 614.15; Once and Future, eff.edhf35.putOnTop.exileSelf.ifCond.insteadReturnThose): "Put up to one other target card from your graveyard on top
 * of your library. Exile ~. Adamant -- If at least three green mana was spent to cast ~, instead return those cards to your hand and exile ~.": the target is put on top of your
 * library only if the condition does not hold; if it holds, the targets are returned to your hand instead; the object is exiled either way. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function putOnTopOrReturnThose(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [m, f, x] = [list[i], list[i + 1], list[i + 2]];
  if (m?.op !== 'move' || f?.op !== 'if' || x?.op !== 'move' || m.what.ref !== 'target' || m.guard === undefined || m.guard.cond !== 'not') return null;
  if (!same(m, { op: 'move', what: m.what, to: { zone: 'library', position: 'top' }, guard: { cond: 'not', of: m.guard.of } })) return null;
  const t = f.then[0];
  if (f.then.length !== 1 || t?.op !== 'move' || !same(f, { op: 'if', cond: m.guard.of, then: [{ op: 'move', what: t.what, to: { zone: 'hand' } }] })) return null;
  if (!same(x, { op: 'move', what: { ref: 'self' }, to: { zone: 'exile' } })) return null;
  if (!same(t.what, m.what)) return null; // the branch returns the same target (parser/lower/join-edhf35.ts#insteadReturnThoseEdhF35)
  // (review) "those cards" are this target and the one the sentence before returned to its owner's hand: only right after such a return of ANOTHER single target
  const before = list[i - 1];
  if (before?.op !== 'move' || before.what.ref !== 'target' || before.what.id === m.what.id || before.guard !== undefined || !same(before.to, { zone: 'hand' }) || st.specs.get(before.what.id)?.max !== 1) return null;
  const target = K.obj(m.what, st, 'object').text; // said through the kernel, so the target counts as announced
  const cond = K.cond(m.guard.of, st);
  return { clauses: [plain(`put ${target} on top of your library. exile ~. if ${cond}, instead return those cards to your hand and exile ~`, { standalone: true })], consumed: 3 };
}

/**
 * `returnIfSharesTypeWithCostExiled` (CR 205.2a, 608.2c, 608.2h; Holistic Wisdom, eff.edhf35.return.hand.ifSharesCardTypeWithCostExiled): "Return target card from your graveyard to
 * your hand if it shares a card type with the card exiled this way.": the return of ONE target, done only if that card shares a card type with the card the cost exiled.
 */
function returnIfSharesTypeWithCostExiled(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i];
  if (m?.op !== 'move' || m.what.ref !== 'target' || m.guard === undefined) return null;
  if (!same(m, { op: 'move', what: m.what, to: { zone: 'hand' }, guard: { cond: 'matches', object: m.what, filter: { sharesWith: { with: { ref: 'costExiled' }, quality: 'cardType' }, zone: 'graveyard' } } })) return null;
  // (review) only where the words are true: the cost exiled exactly ONE card (render/costs.ts records it) and the target is a card in a graveyard
  const paid = st.info.get('cost:exiled');
  const spec = st.specs.get(m.what.id) as { max?: unknown; filter?: { zone?: unknown } } | undefined;
  if (paid === undefined || paid.plural || !paid.nouns.includes('card') || spec?.max !== 1 || spec.filter?.zone !== 'graveyard') return null;
  const target = K.obj(m.what, st, 'object').text; // said through the kernel, so the target counts as announced
  return { clauses: [plain(`return ${target} to your hand if it shares a card type with the card exiled this way`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-f-35 (render/fold.ts#foldAt). */
export function foldEdhF35(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return putOnTopOrReturnThose(list, i, st) ?? returnIfSharesTypeWithCostExiled(list, i, st);
}
