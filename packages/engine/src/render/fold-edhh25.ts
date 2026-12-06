/**
 * edh-h-25 (Commander group F, third wave, round edh-h-25): the fold of its template (parser/templates/zz-cloud/edh-h-25.json), called from render/fold.ts#foldAt.
 *
 * `exileGraveyardThenSameNames` (CR 701.23a, 701.23b, 201.2, 608.2c; Haunting Echoes, eff.edhh25.exileGraveyardButBasicLands.thenAllSameNameInLibrary): "Exile all cards from
 * target player's graveyard other than basic land cards. For each card exiled this way, search that player's library for all cards with the same name as that card and exile them.
 * Then that player shuffles.": every card of the target player's graveyard that is not a basic land card is exiled; you search that player's library for the cards that share a name
 * with a card exiled this way (a hidden zone: you may find fewer, CR 701.23b) and exile them; that player shuffles. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import { alt } from './text';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function exileGraveyardThenSameNames(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 4);
  const [m, q] = steps;
  if (steps.length !== 4 || m?.op !== 'move' || q?.op !== 'search' || typeof m.as !== 'string' || typeof q.as !== 'string') return null;
  const who = q.owner as { ref?: string; id?: string } | undefined;
  if (who?.ref !== 'target' || typeof who.id !== 'string' || Object.keys(who).length !== 2) return null;
  const spec = st.specs.get(who.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1 || !same(spec.players, { who: 'any' }) || spec.filter !== undefined || spec.chooser !== undefined || spec.random === true || spec.distinctFrom !== undefined) return null;
  const T = { ref: 'target', id: who.id };
  if (!same(steps, [
    { op: 'move', what: { ref: 'each', filter: { zone: 'graveyard', owner: T, isCard: true, not: { supertypes: ['Basic'], types: ['Land'] } } }, to: { zone: 'exile' }, as: m.as },
    { op: 'search', who: { ref: 'you' }, owner: T, zone: 'library', filter: { sharesWith: { with: { ref: 'bound', name: m.as }, quality: 'name' } }, min: 0, max: 'any', as: q.as },
    { op: 'move', what: { ref: 'bound', name: q.as }, to: { zone: 'exile' } },
    { op: 'shuffle', who: T },
  ])) return null;
  if (st.mentioned.has(`t:${who.id}`)) return null; // the target is announced here ("target player's graveyard"): after an earlier mention it has other words
  st.used.add(who.id);
  st.mentioned.add(`t:${who.id}`);
  return { clauses: [plain(`exile all cards from target player's graveyard other than basic land cards. for each card exiled this way, search that player's library for all cards with the same name as that card and exile them. ${alt('then that player shuffles', 'then that player shuffles their library') /* family shuffles-their-library-after-search */}`, { standalone: true })], consumed: 4 };
}

/**
 * `sacrificeAndReturnLinkedAtRandom` (CR 607.2a, 608.2d, 700.1, 701.21a; Negative Zone Portal; family sacrifice-and-return-random-exiled-with): "sacrifice ~ and return a card exiled
 * with it at random to its owner's hand": the object itself is sacrificed, then one of the cards its linked ability exiled, chosen at random, goes to its owner's hand (the template
 * eff.edhh25.return.linkedExiled.atRandom.ownersHand after a plain sacrifice of the object). The same three steps are also said as separate sentences (render/fold-edhc50.ts's
 * readings after "sacrifice ~."), kept here as readings. Only that exact shape, with nothing reading the choice after it.
 */
function sacrificeAndReturnLinkedAtRandom(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [s, c, m] = [list[i], list[i + 1], list[i + 2]];
  if (s?.op !== 'sacrifice' || c?.op !== 'chooseObjects' || m?.op !== 'move' || typeof c.as !== 'string') return null;
  if (!same([s, c, m], [
    { op: 'sacrifice', what: { ref: 'self' } },
    { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'linked', link: 'exiled' }, min: 1, max: 1, random: true, as: c.as },
    { op: 'move', what: { ref: 'bound', name: c.as }, to: { zone: 'hand' } },
  ])) return null;
  if (list.slice(i + 3).some((x) => JSON.stringify(x).includes(JSON.stringify(c.as)))) return null;
  const me = K.obj({ ref: 'self' }, st, 'object').text;
  return { clauses: [plain(alt(
    `sacrifice ${me} and return a card exiled with it at random to its owner's hand`,
    `sacrifice ${me}. choose a card at random that was exiled with it. put that card into its owner's hand`,
    `sacrifice ${me}. choose a card at random exiled with it and put that card into its owner's hand`,
  ), { standalone: true })], consumed: 3 };
}

/** The fold of edh-h-25 (render/fold.ts#foldAt). */
export function foldEdhH25(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return exileGraveyardThenSameNames(list, i, st) ?? sacrificeAndReturnLinkedAtRandom(list, i, st);
}
