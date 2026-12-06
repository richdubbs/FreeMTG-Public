/**
 * edh-e-102 (Commander group E, damage shields): the folds of its templates (parser/templates/zz-cloud/edh-e-102.json), called from render/fold.ts#foldAtPlain.
 * Like edh-e-18's, each is the choice of a source as the effect resolves (CR 609.7a) and the one shield on the damage that source would deal, said in one sentence; only those shapes.
 *
 *   `redirectNextFromSourceOfChoiceCreatures`  "The next X damage that a source of your choice would deal to you and/or creatures you control this turn is dealt to any target instead." (Shining Shoal; CR 614.9, 615.7)
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const ZONES = ['battlefield', 'stack', 'command'];

/** The choice step and the one `effect` step with one `replace` after it, or null. */
function pair(list: EffectStep[], i: number): { as: string; e: Extract<EffectStep, { op: 'effect' }>; r: Extract<EffectStep, { op: 'effect' }>['effects'][number] & { s: 'replace' } } | null {
  const c = list[i];
  const e = list[i + 1];
  if (c?.op !== 'chooseObjects' || c.who.ref !== 'you' || c.guard !== undefined || c.as === undefined || c.min !== 1 || c.max !== 1 || c.random !== undefined || c.damageSource !== true) return null;
  if (c.perPlayer !== undefined || c.startingWith !== undefined || !same(c.from, { ref: 'each', filter: { zone: ZONES } })) return null;
  if (e?.op !== 'effect' || e.guard !== undefined || e.as !== undefined || e.effects.length !== 1 || e.duration === undefined) return null;
  const r = e.effects[0]!;
  if (r.s !== 'replace' || r.condition !== undefined || r.optional !== undefined || r.selfReplacement !== undefined) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"name":${JSON.stringify(c.as)}`))) return null;
  return { as: c.as, e, r: r as never };
}

function redirectNextFromSourceOfChoiceCreatures(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const p = pair(list, i);
  if (p === null) return null;
  const { r, e } = p;
  if (!same(r.replaces, { ev: 'damage', source: { is: { ref: 'bound', name: p.as } }, recipient: { player: 'you', object: { controller: 'you', types: ['Creature'] } } })) return null;
  const b = r.body;
  if (b.b !== 'redirect' || b.amount === undefined || !same(r.shield, { uses: 'all', amount: b.amount })) return null;
  const dur = K.dur(e.duration!, st);
  const to = K.obj(b.to as never, st, 'object').text;
  return { clauses: [plain(`the next ${K.qty(b.amount, st)} damage that a source of your choice would deal to you and/or creatures you control${dur ? ` ${dur}` : ''} is dealt to ${to} instead`, { standalone: true })], consumed: 2 };
}

/**
 * `damageLeastToughness` (CR 120.3, 208.1, 608.2d; Purging Scythe, eff.edhe102.damage.leastToughness.youChooseTie): "~ deals 2 damage to the creature with the least toughness. If two or more creatures
 * are tied for least toughness, you choose one of them.": your choice of one of the creatures whose toughness is the least among all creatures (named `leastToughness`), and the damage to it. Exactly those two steps.
 */
function damageLeastToughness(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, d] = [list[i], list[i + 1]];
  if (c?.op !== 'chooseObjects' || d?.op !== 'damage' || c.guard !== undefined || d.guard !== undefined) return null;
  const least = { types: ['Creature'], toughness: { op: '<=', value: { q: 'stat', stat: 'toughness', agg: 'min', of: { ref: 'each', filter: { types: ['Creature'] } } } } };
  if (!same(c, { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: least }, min: 1, max: 1, as: 'leastToughness' })) return null;
  if (!same(d.to, { ref: 'bound', name: 'leastToughness' }) || !same(d.source, { ref: 'self' }) || Object.keys(d).some((k) => !['op', 'source', 'to', 'amount'].includes(k))) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes('"leastToughness"'))) return null;
  return { clauses: [plain(`${K.obj(d.source, st, 'subject').text} deals ${K.qty(d.amount, st)} damage to the creature with the least toughness. if two or more creatures are tied for least toughness, you choose one of them`, { standalone: true })], consumed: 2 };
}

export function foldEdhE102(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return redirectNextFromSourceOfChoiceCreatures(list, i, st) ?? damageLeastToughness(list, i, st);
}
