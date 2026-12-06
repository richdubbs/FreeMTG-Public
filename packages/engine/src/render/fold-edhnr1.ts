/**
 * edh-n-1: the fold of its template (parser/templates/zz-cloud/edh-n-1.json), called from render/fold.ts#foldAt. It applies only when every step is exactly what the idiom says.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `struggleForSanity` (CR 701.20a, 608.2c, 608.2d, 406.1; Struggle for Sanity, eff.edhn1.opponentRevealsHand.alternateExile.returnTheirs): "Target opponent reveals their hand. That player
 * exiles a card from it, then you exile a card from it. Repeat this process until all cards in that hand have been exiled. That player returns the cards they exiled this way to their
 * hand and puts the rest into their graveyard.": the reveal, then the process (the target opponent exiles a card of the hand, then you do, until the hand is empty), then the cards
 * the opponent exiled to their hand and the cards linked to the process (still in exile) to the graveyard. Only that exact shape.
 */
function struggleForSanity(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const r = list[i];
  if (r?.op !== 'reveal' || r.who.ref !== 'target') return null;
  const T = r.who;
  const hand = { ref: 'each', filter: { zone: 'hand', owner: T } };
  const want = [
    { op: 'reveal', who: T, what: hand },
    {
      op: 'repeat', times: 1, process: true,
      until: { cond: 'compare', left: { q: 'count', of: hand }, op: '==', right: 0 },
      gather: { as: 'theirExiled', of: 'theirPick' },
      do: [
        { op: 'chooseObjects', who: T, from: hand, min: 1, max: 1, as: 'theirPick' },
        { op: 'move', what: { ref: 'bound', name: 'theirPick' }, to: { zone: 'exile' }, link: 'struggle' },
        { op: 'chooseObjects', who: { ref: 'you' }, from: hand, min: 1, max: 1, as: 'myPick' },
        { op: 'move', what: { ref: 'bound', name: 'myPick' }, to: { zone: 'exile' }, link: 'struggle' },
      ],
    },
    { op: 'move', what: { ref: 'bound', name: 'theirExiled' }, to: { zone: 'hand' } },
    { op: 'move', what: { ref: 'each', filter: { zone: 'exile', is: { ref: 'linked', link: 'struggle' } } }, to: { zone: 'graveyard' } },
  ];
  if (!same(list.slice(i, i + 4), want)) return null;
  if (Object.keys(T).sort().join() !== 'id,ref') return null;
  const text = `${K.player(T, st, 'subject').text} reveals their hand. ` + 'that player exiles a card from it, then you exile a card from it. repeat this process until all cards in that hand have been exiled. '
    + 'that player returns the cards they exiled this way to their hand and puts the rest into their graveyard';
  return { clauses: [plain(text, { standalone: true })], consumed: 4 };
}

export function foldEdhNr1(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return struggleForSanity(list, i, st);
}
