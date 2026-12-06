/**
 * edh-h-26 (group F, round edh-h-26): the folds of its templates (parser/templates/zz-cloud/edh-h-26.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only. A new fold file never imports a value from render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `returnOneOfThemTapped` (CR 608.2c-d, 603.2c, 110.2, 122.1, 400.7; Rinoa, Angel Wing, eff.edhh26.return.oneOfThem.battlefield.tapped.ownersControl.counter): "return one of them
 * to the battlefield tapped under its owner's control with a flying counter on it": you choose exactly one of the cards the trigger's event put into a graveyard (the creatures that
 * died together) and it comes back tapped, under its owner's control, with one counter of the kind. Only those two steps.
 */
function returnOneOfThemTapped(list: EffectStep[], i: number): Folded | null {
  const [c, m] = [list[i], list[i + 1]];
  if (c?.op !== 'chooseObjects' || m?.op !== 'move' || typeof c.as !== 'string') return null;
  const to = m.to as { counters?: { kind?: unknown; count?: unknown }[] };
  const kind = to.counters?.[0]?.kind;
  if (typeof kind !== 'string' || !/^[a-z][a-z -]*$/.test(kind)) return null;
  if (!same([c, m], [
    { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { is: { ref: 'event', role: 'subject' }, zone: 'graveyard' } }, min: 1, max: 1, as: c.as },
    { op: 'move', what: { ref: 'bound', name: c.as }, to: { zone: 'battlefield', controller: 'owner', tapped: true, counters: [{ kind, count: 1 }] } },
  ])) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"${c.as}"`))) return null;
  return { clauses: [plain(`return one of them to the battlefield tapped under its owner's control with ${/^[aeiou]/.test(kind) ? 'an' : 'a'} ${kind} counter on it`, { standalone: true })], consumed: 2 };
}

/**
 * `thatManyOfEitherKind` (CR 608.2c-d, 608.2h, 122.1; Dismantle, eff.edhh26.ifHadCounters.putThatMany.plusOneOrCharge.onAnArtifactYouControl): inside "If that artifact had counters
 * on it, ...": "put that many +1/+1 counters or charge counters on an artifact you control": you choose one artifact you control (not a target) and one of the two kinds, and as
 * many counters of that one kind as the named object had counters of every kind (as it last existed) are put on the chosen artifact. Only those four steps, as the whole `then` of
 * an `if` on that object's counters (fold.ts calls this with the `then` list, so `i` is 0 and nothing follows).
 */
function thatManyOfEitherKind(list: EffectStep[], i: number): Folded | null {
  if (i !== 0 || list.length !== 4) return null;
  const [c, v, a, b] = list;
  if (c?.op !== 'chooseObjects' || v?.op !== 'chooseValue' || a?.op !== 'if' || b?.op !== 'if' || typeof c.as !== 'string' || typeof v.link !== 'string') return null;
  const put = a.then[0];
  const from = put?.op === 'putCounters' && typeof put.count === 'object' && put.count.q === 'counters' ? put.count.on : undefined;
  if (from === undefined) return null;
  const count = { q: 'counters', on: from, kind: 'any' };
  const on = { ref: 'bound', name: c.as };
  if (!same(list, [
    { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { types: ['Artifact'], controller: 'you' } }, min: 1, max: 1, as: c.as },
    { op: 'chooseValue', who: { ref: 'you' }, what: 'option', as: v.as, link: v.link, options: ['+1/+1 counters', 'charge counters'] },
    { op: 'if', cond: { cond: 'chosen', link: v.link, equals: '+1/+1 counters' }, then: [{ op: 'putCounters', on, kind: '+1/+1', count }] },
    { op: 'if', cond: { cond: 'chosen', link: v.link, equals: 'charge counters' }, then: [{ op: 'putCounters', on, kind: 'charge', count }] },
  ])) return null;
  return { clauses: [plain('put that many +1/+1 counters or charge counters on an artifact you control', { standalone: true })], consumed: 4 };
}

export function foldEdhH26(list: EffectStep[], i: number): Folded | null {
  return returnOneOfThemTapped(list, i) ?? thatManyOfEitherKind(list, i);
}
