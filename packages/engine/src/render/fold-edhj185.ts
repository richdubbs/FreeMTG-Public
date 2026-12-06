/**
 * edh-j-185 folds of its templates (parser/templates/zz-cloud/edh-j-185.json), called from render/fold.ts#foldAt. Every fold compares the whole step JSON, so the card's words are
 * printed for that program only. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 * CR cites are from memory: unverified.
 */
import type { EffectStep, ObjectFilter } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { withArticle } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const A = { ref: 'bound', name: 'a' };
const B = { ref: 'bound', name: 'b' };

/**
 * `chooseOppGraveyardThenTheyChooseMayReturnBoth` (CR 608.2d, 400.3, 110.2; Dawnbreak Reclaimer, eff.edhj185.chooseOppGraveyard.thenTheyChoose.mayReturnBoth): "Choose a creature
 * card in an opponent's graveyard, then that player chooses a creature card in your graveyard. You may return those cards to the battlefield under their owners' control.": you choose a
 * card in one opponent's graveyard, that card's owner chooses a card in your graveyard, and you may put both onto the battlefield under their owners' control.
 */
function chooseOppGraveyardThenTheyChooseMayReturnBoth(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, iff, m] = [list[i], list[i + 1], list[i + 2]];
  if (a?.op !== 'chooseObjects' || iff?.op !== 'if' || iff.then.length !== 1 || iff.else?.length !== 2 || m?.op !== 'may') return null;
  const b = iff.then[0]!;
  if (b.op !== 'chooseObjects') return null;
  const fb0 = (b.from as { filter?: ObjectFilter }).filter;
  if (!same(iff, { op: 'if', cond: { cond: 'exists', of: A }, then: [{ op: 'chooseObjects', who: { ref: 'ownerOf', object: A }, from: { ref: 'each', filter: fb0 }, min: 1, max: 1, as: 'b' }], else: [{ op: 'chooseValue', who: { ref: 'you' }, what: 'opponent', as: 'chosenPlayer' }, { op: 'chooseObjects', who: { ref: 'bound', name: 'chosenPlayer' }, from: { ref: 'each', filter: fb0 }, min: 1, max: 1, as: 'b' }] })) return null;
  if (!same(a, { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: (a.from as { filter?: ObjectFilter }).filter }, min: 1, max: 1, as: 'a' })) return null;
  if (!same(m, { op: 'may', who: { ref: 'you' }, do: [{ op: 'if', cond: { cond: 'exists', of: A }, then: [{ op: 'move', what: A, to: { zone: 'battlefield', controller: 'owner' } }] }, { op: 'move', what: B, to: { zone: 'battlefield', controller: 'owner' } }] })) return null;
  const fa = (a.from as { filter: ObjectFilter }).filter;
  const fb = (b.from as { filter: ObjectFilter }).filter;
  if (fa.zone !== 'graveyard' || fb.zone !== 'graveyard') return null;
  const na = K.np(fa, st, { det: 'none' });
  const nb = K.np(fb, st, { det: 'none' });
  return {
    clauses: [
      plain(`choose ${withArticle(na)}, then that player chooses ${withArticle(nb)}`, { standalone: true }),
      plain("you may return those cards to the battlefield under their owners' control", { standalone: true }),
    ],
    consumed: 3,
  };
}

export function foldEdhJ185(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooseOppGraveyardThenTheyChooseMayReturnBoth(list, i, st);
}
