/**
 * edh-j-103 (Commander lane edh-j): the folds of the round, called from render/fold.ts#foldAt. Only the exact shape of the sentence; no value is imported from render/fold.ts (it
 * imports this file).
 *
 * (CR 120.3, 608.2c, 115.3, 701.14a-style one-way "bite" damage; Alpha Brawl): "Target creature an opponent controls deals damage equal to its power to each other creature that player
 * controls, then each of those creatures deals damage equal to its power to that creature." (the target deals damage to the group without it, then every creature of that group deals damage
 * to the target, each as much as its own power).
 */
import type { EffectStep } from '../types/ability';
import type { Folded } from './fold';
import { plain } from './clause';
import { K } from './kernel';
import type { RenderState } from './state';
import { firstAlt, numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function targetAndGroupDealDamage(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'damage' || b?.op !== 'damage' || a.guard !== undefined || b.guard !== undefined) return null;
  if (a.source === undefined || a.source.ref !== 'target' || a.to.ref !== 'each' || !('filter' in a.to)) return null;
  const t = { ref: 'target', id: a.source.id };
  const group = a.to;
  if (!same(group.filter.not, { is: t })) return null;
  if (!same(a.amount, { q: 'stat', stat: 'power', of: t })) return null;
  if (!same(b, { op: 'damage', source: group, perSource: true, to: t, amount: { q: 'stat', stat: 'power', of: { ref: 'subject' } } })) return null;
  if (Object.keys(a).some((k) => !['op', 'source', 'to', 'amount'].includes(k)) || Object.keys(b).some((k) => !['op', 'source', 'perSource', 'to', 'amount'].includes(k))) return null;
  const first = firstAlt(K.clause(a, st).sub);
  const m = /^(.* deals damage equal to its power to) each creature (.*) other than it$/.exec(first);
  if (m === null) return null;
  return { clauses: [plain(`${m[1]} each other creature ${m[2]}, then each of those creatures deals damage equal to its power to that creature`, { standalone: true })], consumed: 2 };
}

/**
 * (CR 701.20a, 608.2c, 404.1, 400.3; Talent of the Telepath): "Target opponent reveals the top seven cards of their library. You may cast an instant or sorcery spell from among them without
 * paying its mana cost. Then that player puts the rest into their graveyard." (the revealing player's cards that were not cast go to that player's graveyard, their owner's). The step
 * is the last one, moving the revealed cards no choice picked, from the library, to the graveyard; the revealing player is the target of the reveal.
 */
function revealedRestToTheirGraveyard(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const m = list[i];
  if (m?.op !== 'move' || m.guard !== undefined || !same(m.to, { zone: 'graveyard' }) || Object.keys(m).some((k) => !['op', 'what', 'to'].includes(k))) return null;
  if (m.what.ref !== 'each' || !('filter' in m.what) || Object.keys(m.what.filter).sort().join() !== 'is,not,zone' || m.what.filter.zone !== 'library') return null;
  const group = m.what.filter.is;
  const picked = m.what.filter.not?.is;
  if (group?.ref !== 'bound' || picked?.ref !== 'bound' || Object.keys(m.what.filter.not ?? {}).join() !== 'is') return null;
  const reveal = list.slice(0, i).find((x) => x.op === 'reveal' && x.as === group.name);
  if (reveal?.op !== 'reveal' || reveal.who.ref !== 'target' || !same(reveal.what, { ref: 'topCards', player: reveal.who, count: (reveal.what as { count: unknown }).count })) return null;
  const choose = list.slice(0, i).find((x) => x.op === 'chooseObjects' && x.as === picked.name);
  if (choose?.op !== 'chooseObjects' || !same(choose.from.ref === 'each' && 'filter' in choose.from ? choose.from.filter.is : null, group)) return null;
  if (list.slice(i + 1).length > 0) return null;
  return { clauses: [plain('that player puts the rest into their graveyard', { leadThen: true })], consumed: 1 };
}

/**
 * (CR 701.20a, 601.2, 608.2c, 614.15; Talent of the Telepath): "Target opponent reveals the top seven cards of their library. You may cast an instant or sorcery spell from among them without paying
 * its mana cost. Then that player puts the rest into their graveyard. If C, you may cast up to two instant and/or sorcery spells from among the revealed cards instead of one." The rider
 * (template rid.edhj103.cast.upToInstead.revealed) made the choice an `if` of two choices that differ only in how many cards may be chosen; the cast of the chosen cards and the move of the rest
 * follow. Printed as the plain sentences, then the rider's sentence in its own words. Only that exact shape.
 */
function revealCastRestInstead(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [r, f, c, rest] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
  if (r?.op !== 'reveal' || r.guard !== undefined || typeof r.as !== 'string' || r.who.ref !== 'target' || r.what.ref !== 'topCards') return null;
  if (f?.op !== 'if' || f.guard !== undefined || f.else?.length !== 1 || f.then.length !== 1) return null;
  const [a, b] = [f.then[0], f.else[0]];
  if (a?.op !== 'chooseObjects' || b?.op !== 'chooseObjects' || a.guard !== undefined || b.guard !== undefined || typeof a.max !== 'number' || a.max < 2 || b.max !== 1 || a.min !== 0 || b.min !== 0) return null;
  const { max: _am, ...ra } = a;
  const { max: _bm, ...rb } = b;
  if (!same(ra, rb) || !same(a.who, { ref: 'you' }) || typeof a.as !== 'string' || a.from.ref !== 'each' || !('filter' in a.from) || !same(a.from.filter, { anyOf: [{ types: ['Instant', 'Sorcery'] }], notTypes: ['Land'], is: { ref: 'bound', name: r.as }, zone: 'library' })) return null;
  if (c?.op !== 'cast' || c.guard !== undefined || !same(c, { op: 'cast', who: { ref: 'you' }, what: { ref: 'bound', name: a.as }, free: true, dropUncast: true })) return null;
  if (rest?.op !== 'move' || rest.guard !== undefined || list.length !== i + 4) return null;
  if (!same(rest.what, { ref: 'each', filter: { is: { ref: 'bound', name: r.as }, not: { is: { ref: 'bound', name: a.as } }, zone: 'library' } }) || !same(rest.to, { zone: 'graveyard' })) return null;
  const reveal = K.clause(r, st);
  const text = `if ${K.cond(f.cond, st)}, you may cast up to ${numWord(a.max)} instant and/or sorcery spells from among the revealed cards instead of one`;
  return {
    clauses: [
      reveal,
      plain('you may cast an instant or sorcery spell from among them without paying its mana cost', { standalone: true }),
      plain('that player puts the rest into their graveyard', { leadThen: true, standalone: true }),
      { imp: text, sub: text, actor: null, standalone: true },
    ],
    consumed: 4,
  };
}

export function foldEdhJ103(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return targetAndGroupDealDamage(list, i, st) ?? revealedRestToTheirGraveyard(list, i, st) ?? revealCastRestInstead(list, i, st);
}
