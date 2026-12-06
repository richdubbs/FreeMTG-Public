/**
 * edh-h-54 (group F, round edh-h-54): the folds of its templates (parser/templates/zz-cloud/edh-h-54.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { alt, numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `chooseInEachGraveyardOwnersShuffle` (CR 608.2d, 404.1, 701.24a, 400.3; The Three Seasons, eff.edhh54.choose.nCardsInEachGraveyard + eff.edhh54.ownersShuffleThem): you choose N cards
 * in each player's graveyard (all of them when a graveyard holds fewer), each chosen card goes into its owner's library and those owners shuffle.
 */
function chooseInEachGraveyardOwnersShuffle(list: EffectStep[], i: number): Folded | null {
  const [c, m, s] = list.slice(i, i + 3);
  if (c === undefined || m === undefined || s === undefined) return null;
  const n = (c as { min?: unknown }).min;
  const name = (c as { as?: unknown }).as;
  if (typeof n !== 'number' || n < 2 || typeof name !== 'string') return null;
  const chosen = { ref: 'bound', name };
  if (!same(c, { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { zone: 'graveyard', isCard: true, owner: { ref: 'iterating' } } }, min: n, max: n, perPlayer: { ref: 'each', who: 'player' }, as: name })) return null;
  if (!same(m, { op: 'move', what: chosen, to: { zone: 'library', owner: { ref: 'ownerOf', object: chosen } } })) return null;
  if (!same(s, { op: 'shuffle', who: { ref: 'ownerOf', object: chosen } })) return null;
  return { clauses: [plain(`choose ${numWord(n)} cards in each graveyard. Their owners shuffle those cards into their libraries`, { standalone: true })], consumed: 3 };
}

/**
 * `chosenByItsControllerReturnAttached` (CR 603.3d, 601.2c, 303.4f, 400.7; Necrotic Plague, eff.edhh54.itsControllerChoosesTargetCreature.opponentControls.returnSelfAttached): the
 * controller of the event's object (the creature that died) chose one target creature another player controls as the ability was put on the stack; the source's card returns from the
 * graveyard to the battlefield attached to it. Exactly this step and this target.
 */
function chosenByItsControllerReturnAttached(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i] as { op?: string; to?: { attachedTo?: { ref?: string; id?: string } } } | undefined;
  const t = m?.to?.attachedTo;
  if (m?.op !== 'move' || t?.ref !== 'target' || typeof t.id !== 'string') return null;
  const subject = { ref: 'event', role: 'subject' };
  const its = { ref: 'controllerOf', object: subject };
  if (!same(m, { op: 'move', what: { ref: 'self', moved: true }, to: { zone: 'battlefield', controller: { ref: 'you' }, attachedTo: { ref: 'target', id: t.id } } })) return null;
  const spec = st.specs.get(t.id);
  if (spec === undefined || spec.kind !== 'object' || spec.min !== 1 || spec.max !== 1 || !same(spec.chooser, its) || !same(spec.filter, { types: ['Creature'], not: { controller: its } })) return null;
  if (!Object.keys(spec).every((k) => ['id', 'kind', 'min', 'max', 'text', 'chooser', 'filter'].includes(k))) return null;
  st.used.add(t.id);
  st.mentioned.add(`t:${t.id}`);
  return { clauses: [plain(`its controller chooses target creature one of their opponents controls. Return ~ from its owner's graveyard to the battlefield attached to ${alt('that creature', 'it')}`, { standalone: true })], consumed: 1 };
}

export function foldEdhH54(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooseInEachGraveyardOwnersShuffle(list, i) ?? chosenByItsControllerReturnAttached(list, i, st);
}
