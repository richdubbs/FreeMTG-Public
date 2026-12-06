/**
 * edh-e-96 (Commander group E, counters/replace leftovers): the folds of its templates (parser/templates/zz-cloud/edh-e-96.json), called from render/fold.ts#foldAt.
 *
 * After "Choose two target creatures controlled by the same player/opponent." (the targets announced in a sentence of their own, `TargetSpec.sameController`, CR 115.1, 110.2):
 * `chooseAndSacrificeOneOf` (CR 701.21a, 608.2d; Retribution): "That player chooses and sacrifices one of those creatures." (their controller's choice, the chosen one sacrificed by its
 * controller); `exileOneOf` (CR 406.1, 608.2d; Cannibalize): "Exile one of those creatures" (your choice); `countersOnTheOther` (CR 122.1, 608.2c): "put two +1/+1 counters on the other"
 * (the targets the choice did not pick). Only those exact shapes.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { bind } from './steps-util';
import { pluralize } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The choice of one of the targets of a `sameController` spec announced earlier: the spec id, the noun list and the name the choice is bound to. */
function targetChoice(c: EffectStep | undefined, st: RenderState): { id: string; nouns: string[]; as: string } | null {
  if (c?.op !== 'chooseObjects' || c.guard !== undefined || c.perPlayer !== undefined || c.random === true || c.groupLimit !== undefined || c.startingWith !== undefined || c.distinct !== undefined) return null;
  if (c.min !== 1 || c.max !== 1 || c.from.ref !== 'each' || c.from.filter === undefined || c.from.filter.is?.ref !== 'target' || Object.keys(c.from.filter).length !== 1) return null;
  const id = c.from.filter.is.id;
  const spec = st.specs.get(id);
  if (spec?.sameController !== true || !st.mentioned.has(`t:${id}`)) return null;
  const nouns = st.info.get(`t:${id}`)?.nouns ?? [];
  if (nouns.length === 0) return null;
  return { id, nouns, as: c.as };
}

function chooseAndSacrificeOneOf(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, s] = [list[i], list[i + 1]];
  const t = targetChoice(c, st);
  if (t === null || c?.op !== 'chooseObjects' || s?.op !== 'sacrifice' || s.guard !== undefined || s.byControllers !== true) return null;
  if (!same(c.who, { ref: 'controllerOf', object: { ref: 'target', id: t.id } }) || !same(s.what, { ref: 'bound', name: t.as }) || Object.keys(s).some((k) => !['op', 'what', 'byControllers'].includes(k))) return null;
  bind(st, t.as, { nouns: t.nouns, plural: false });
  return { clauses: [plain(`that player chooses and sacrifices 1 of those ${pluralize(t.nouns.includes('creature') ? 'creature' : t.nouns[0]!)}`)], consumed: 2 };
}

function exileOneOf(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, m, p] = [list[i], list[i + 1], list[i + 2]];
  const t = targetChoice(c, st);
  if (t === null || c?.op !== 'chooseObjects' || m?.op !== 'move' || m.guard !== undefined || m.as !== undefined || m.until) return null;
  if (!same(c.who, { ref: 'you' }) || !same(m.what, { ref: 'bound', name: t.as }) || !same(m.to, { zone: 'exile' })) return null;
  bind(st, t.as, { nouns: t.nouns, plural: false });
  const rest = countersOnTheOther([p as EffectStep], 0, st);
  if (rest === null) return null;
  return { clauses: [plain(`exile 1 of those ${pluralize(t.nouns.includes('creature') ? 'creature' : t.nouns[0]!)} and ${rest.clauses[0]!.imp}`)], consumed: 3 };
}

function countersOnTheOther(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const p = list[i];
  if (p?.op !== 'putCounters' || p.guard !== undefined || p.on.ref !== 'each') return null;
  const f = p.on.ref === 'each' && 'filter' in p.on ? p.on.filter : undefined;
  if (f === undefined || f.is?.ref !== 'target' || f.not?.is?.ref !== 'bound' || Object.keys(f).length !== 2 || Object.keys(f.not).length !== 1) return null;
  const id = f.is.id;
  const name = f.not.is.name;
  if (st.specs.get(id)?.sameController !== true || !st.info.has(`b:${name}`)) return null;
  if (typeof p.count !== 'number' || p.count < 1 || typeof p.kind !== 'string' || Object.keys(p).some((k) => !['op', 'on', 'kind', 'count'].includes(k))) return null;
  return { clauses: [plain(`put ${p.count} ${p.kind} counter${p.count === 1 ? '' : 's'} on the other`)], consumed: 1 };
}

/**
 * `removeAllThenThatMuchDamage` (CR 122.1, 120.3, 608.2c, 608.2h; Ashling the Pilgrim, template-less: the lowering of parser/lower/quantities.ts#branchRemovalAmount): "Remove all +1/+1 counters from ~, and
 * it deals that much damage to each creature and each player.": the removal of every counter of a kind from the source itself (named), then damage by the source equal to the counters that removal took, to
 * each creature and each player. Only that exact shape.
 */
function removeAllThenThatMuchDamage(list: EffectStep[], i: number): Folded | null {
  const [r, d] = [list[i], list[i + 1]];
  if (r?.op !== 'removeCounters' || d?.op !== 'damage' || r.guard !== undefined || d.guard !== undefined || typeof r.as !== 'string' || typeof r.kind !== 'string') return null;
  if (!same(r.from, { ref: 'self' }) || r.count !== 'all' || r.upTo !== undefined || Object.keys(r).some((k) => !['op', 'from', 'kind', 'count', 'as'].includes(k))) return null;
  if (!same(d.source, { ref: 'self' }) || !same(d.amount, { q: 'countersRemoved', step: r.as }) || !same(d.to, { ref: 'each', filter: { types: ['Creature'] } })) return null;
  if (!same(d.also, [{ to: { ref: 'each', who: 'player' }, amount: d.amount }]) || Object.keys(d).some((k) => !['op', 'source', 'to', 'amount', 'also'].includes(k))) return null;
  return { clauses: [plain(`remove all ${r.kind} counters from ~, and it deals that much damage to each creature and each player`, { standalone: true })], consumed: 2 };
}

export function foldEdhE96(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return removeAllThenThatMuchDamage(list, i) ?? chooseAndSacrificeOneOf(list, i, st) ?? exileOneOf(list, i, st) ?? countersOnTheOther(list, i, st);
}
