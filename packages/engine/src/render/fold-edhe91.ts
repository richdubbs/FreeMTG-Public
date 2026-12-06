/**
 * edh-e-91 (Commander group E, players-life third pass): the folds of its templates (parser/templates/zz-cloud/edh-e-91.json), called from render/fold.ts#foldAt.
 * Each applies only when every part is exactly what the idiom says.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { bind } from './steps-util';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const YOU = { ref: 'you' };
const onlyKeys = (s: object, keys: readonly string[]): boolean => Object.keys(s).every((k) => keys.includes(k));

/**
 * `sacrificeOtherThenDrainElseTapLose` (CR 701.21a, 608.2c, 608.2d, 119.3; Xathrid Demon, eff.edhe91.ifCantSacrifice): "Sacrifice a creature other than ~, then each opponent loses life
 * equal to the sacrificed creature's power. If you can't sacrifice a creature, tap ~ and you lose N life.": you sacrifice one other creature (named for the next step), each opponent
 * loses life equal to its power (as it last existed, CR 608.2h), and when nothing could be sacrificed the source is tapped and you lose N life. Only that exact shape.
 */
function sacrificeOtherThenDrainElseTapLose(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const [a, b, c] = [list[i], list[i + 1], list[i + 2]];
  if (a?.op !== 'sacrificeChoice' || !onlyKeys(a, ['op', 'who', 'filter', 'count', 'as']) || !same(a.who, YOU) || a.count !== 1 || typeof a.as !== 'string') return null;
  if (!same(a.filter, { types: ['Creature'], other: true })) return null;
  if (b?.op !== 'loseLife' || !onlyKeys(b, ['op', 'who', 'amount']) || !same(b.who, { ref: 'each', who: 'opponent' })) return null;
  if (!same(b.amount, { q: 'stat', stat: 'power', of: { ref: 'bound', name: a.as } })) return null;
  if (c?.op !== 'if' || !onlyKeys(c, ['op', 'cond', 'then']) || !same(c.cond, { cond: 'did', step: a.as, not: true }) || c.then.length !== 2) return null;
  const [t, l] = c.then as [EffectStep, EffectStep];
  if (t.op !== 'tap' || !onlyKeys(t, ['op', 'what']) || !same(t.what, { ref: 'self' })) return null;
  if (l.op !== 'loseLife' || !onlyKeys(l, ['op', 'who', 'amount']) || !same(l.who, YOU) || typeof l.amount !== 'number') return null;
  if (list.slice(i + 3).some((x) => JSON.stringify(x).includes(`"name":"${a.as}"`) || JSON.stringify(x).includes(`"step":"${a.as}"`))) return null;
  const text = `sacrifice a creature other than ~, then each opponent loses life equal to the sacrificed creature's power. if you can't sacrifice a creature, tap ~ and you lose ${l.amount} life`;
  return { clauses: [plain(text, { standalone: true })], consumed: 3 };
}

/**
 * `eachChoosesDestroyAllOtherPermanents` (CR 101.4, 608.2d, 701.8a; Urza's Sylex, eff.edhe91.eachPlayer.chooses.destroyAllOtherPermanents): "Each player chooses six lands they control.
 * Destroy all other permanents.": every player, in APNAP order, chooses exactly N of their own permanents of a kind, then every permanent that was not chosen, of any kind and whoever
 * controls it, is destroyed. Exactly the two steps of that template.
 */
function eachChoosesDestroyAllOtherPermanents(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'chooseObjects' || a.guard !== undefined || a.random === true || a.groupLimit !== undefined || a.as === undefined || typeof a.min !== 'number' || a.min !== a.max || a.min < 1) return null;
  if (!same(a.who, { ref: 'iterating' }) || !same(a.perPlayer, { ref: 'each', who: 'player' }) || a.from.ref !== 'each' || !('filter' in a.from)) return null;
  const f = a.from.filter;
  const kinds = f.anyOf;
  if (kinds?.length !== 1 || !same(f.controller, { ref: 'iterating' }) || Object.keys(f).length !== 2) return null;
  if (b?.op !== 'destroy' || b.guard !== undefined || b.regeneration !== undefined || b.as !== undefined || b.what.ref !== 'each') return null;
  if (!same(b.what.filter, { not: { is: { ref: 'bound', name: a.as } } })) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"name":"${a.as}"`))) return null;
  const n = a.min;
  const things = n === 1 ? K.np(kinds[0]!, st, { det: 'a' }) : `${numWord(n)} ${K.np(kinds[0]!, st, { det: 'none', plural: true })}`;
  bind(st, a.as, { nouns: K.nounsOf(kinds[0]!), plural: n !== 1 });
  return { clauses: [plain(`each player chooses ${things} they control. destroy all other permanents`, { standalone: true })], consumed: 2 };
}

/**
 * `eachChoosesUpToRestPhaseOut` (CR 101.4, 608.2d, 702.26a; Disciple of Caelus Nin, eff.edhe91.startingWithYou.eachChoosesUpTo.they + eff.edhe91.allOtherNotChosen.phaseOut): "Starting with
 * you, each player chooses up to five permanents they control. All permanents other than ~ that weren't chosen this way phase out.": every player, you first, chooses up to N of their own
 * permanents of a kind, then every other permanent that was not chosen, whoever controls it, phases out. Exactly the two steps of those templates.
 */
function eachChoosesUpToRestPhaseOut(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'chooseObjects' || a.guard !== undefined || a.random === true || a.groupLimit !== undefined || a.as === undefined || a.min !== 0 || typeof a.max !== 'number' || a.max < 1) return null;
  if (!same(a.who, { ref: 'iterating' }) || !same(a.perPlayer, { ref: 'each', who: 'player' }) || !same(a.startingWith, YOU) || a.from.ref !== 'each' || !('filter' in a.from)) return null;
  if (!onlyKeys(a, ['op', 'who', 'from', 'min', 'max', 'as', 'perPlayer', 'startingWith'])) return null;
  const f = a.from.filter;
  const kinds = f.anyOf;
  if (kinds?.length !== 1 || !same(f.controller, { ref: 'iterating' }) || Object.keys(f).length !== 2) return null;
  if (b?.op !== 'phaseOut' || b.guard !== undefined || b.until !== undefined || b.tapped !== undefined || b.what.ref !== 'each' || !('filter' in b.what)) return null;
  if (!same(b.what.filter, { other: true, not: { is: { ref: 'bound', name: a.as } } })) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"name":"${a.as}"`))) return null;
  const things = `${numWord(a.max)} ${K.np(kinds[0]!, st, { det: 'none', plural: true })}`;
  bind(st, a.as, { nouns: K.nounsOf(kinds[0]!), plural: true });
  return { clauses: [plain(`starting with you, each player chooses up to ${things} they control. all permanents other than ~ that weren't chosen this way phase out`, { standalone: true })], consumed: 2 };
}

export function foldEdhE91(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return sacrificeOtherThenDrainElseTapLose(list, i, st) ?? eachChoosesDestroyAllOtherPermanents(list, i, st) ?? eachChoosesUpToRestPhaseOut(list, i, st);
}
