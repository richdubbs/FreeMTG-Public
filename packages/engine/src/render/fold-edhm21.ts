/**
 * edh-m-21: folds of steps that only this round's templates build (render/fold.ts#foldAtPlain calls `foldEdhM21`). Each applies only when every part is exactly what the words say; null otherwise.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * "Sacrifice ~ if there are no echo counters on it. Otherwise, target opponent may choose that for each 1 damage that would be dealt to you until your next upkeep, you remove an echo counter from ~
 * instead." (Soul Echo; CR 608.2c, 614.1a, 615.1, 122.1, 701.17a): one conditional step whose two branches are those two sentences. Only that exact shape.
 */
export function foldEdhM21(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const coffin = foldEdhM21Coffin(list, i, st);
  if (coffin !== null) return coffin;
  const s = list[i];
  if (s?.op !== 'if' || s.cond.cond !== 'compare' || s.else === undefined || s.then.length !== 1 || s.else.length !== 1) return null;
  const kind = s.cond.left && typeof s.cond.left === 'object' && 'kind' in s.cond.left ? String(s.cond.left.kind) : '';
  if (!/^[a-z][a-z-]*$/.test(kind)) return null;
  if (!same(s.cond, { cond: 'compare', left: { q: 'counters', on: { ref: 'self' }, kind }, op: '==', right: 0 })) return null;
  if (!same(s.then, [{ op: 'sacrifice', what: { ref: 'self' } }])) return null;
  const m = s.else[0];
  if (m?.op !== 'may' || m.who.ref !== 'target' || m.do.length !== 1) return null;
  const e = m.do[0]!;
  if (!same(e, { op: 'effect', duration: { d: 'untilNextStep', step: 'upkeep', whose: 'you' }, effects: [{ s: 'replace', replaces: { ev: 'damage', recipient: { player: 'you' } }, body: { b: 'instead', do: [{ op: 'removeCounters', from: { ref: 'self' }, kind, count: { q: 'eventAmount' } }] } }] })) return null;
  const self = K.obj({ ref: 'self' }, st, 'subject').text;
  const who = K.player(m.who, st, 'subject').text;
  const art = /^[aeiou]/.test(kind) ? 'an' : 'a';
  return {
    clauses: [
      plain(`sacrifice ${self} if there are no ${kind} counters on it`, { standalone: true }),
      plain(`otherwise, ${who} may choose that for each 1 damage that would be dealt to you until your next upkeep, you remove ${art} ${kind} counter from ${self} instead`, { standalone: true }),
    ],
    consumed: 1,
  };
}

const COFFIN_WHEN = { at: 'event', event: { ev: 'zoneChange', subject: { self: true }, from: 'battlefield' }, or: [{ ev: 'becomes', what: 'untapped', object: { self: true } }] };

/**
 * "Exile target creature and all Auras attached to it. Note the number and kind of counters that were on that creature. When ~ leaves the battlefield or becomes untapped, return that exiled card to the
 * battlefield under its owner's control tapped with the noted number and kind of counters on it. If you do, return the other exiled cards to the battlefield under their owner's control attached to that
 * permanent." (Tawnos's Coffin; CR 603.7, 122.1, 303.4, 608.2h): the exile of the creature with its Auras, then the delayed return of the creature (with the counters it had) and, if that happened, of the
 * Auras. Only that exact shape.
 */
export function foldEdhM21Coffin(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const mv = list[i];
  const dl = list[i + 1];
  if (mv?.op !== 'move' || dl?.op !== 'delay' || mv.as === undefined || mv.what.ref !== 'union' || mv.what.of.length !== 2) return null;
  const host = mv.what.of[0]!;
  if (host.ref !== 'target') return null;
  const name = mv.as;
  if (!same(mv, { op: 'move', what: { ref: 'union', of: [host, { ref: 'each', filter: { subtypes: ['Aura'], attachedToObject: host } }] }, to: { zone: 'exile' }, as: name })) return null;
  const back = dl.do?.[0] && dl.do[0].op === 'move' ? dl.do[0].as : undefined;
  if (back === undefined) return null;
  const bound = { ref: 'bound', name };
  if (!same(dl, { op: 'delay', when: COFFIN_WHEN, do: [
    { op: 'move', what: { ref: 'each', filter: { is: bound, zone: 'exile', not: { subtypes: ['Aura'] } } }, to: { zone: 'battlefield', controller: 'owner', tapped: true, countersLastKnown: true }, as: back },
    { op: 'move', what: { ref: 'each', filter: { is: bound, zone: 'exile', subtypes: ['Aura'] } }, to: { zone: 'battlefield', controller: 'owner', attachedTo: { ref: 'bound', name: back } }, guard: { cond: 'did', step: back } },
  ], capture: [name] })) return null;
  const target = K.obj(host, st, 'object').text;
  const self = K.obj({ ref: 'self' }, st, 'subject').text;
  return {
    clauses: [
      plain(`exile ${target} and all Auras attached to it`, { standalone: true }),
      plain('note the number and kind of counters that were on that creature', { standalone: true }),
      plain(`when ${self} leaves the battlefield or becomes untapped, return that exiled card to the battlefield under its owner's control tapped with the noted number and kind of counters on it`, { standalone: true }),
      plain("if you do, return the other exiled cards to the battlefield under their owner's control attached to that permanent", { standalone: true }),
    ],
    consumed: 2,
  };
}
