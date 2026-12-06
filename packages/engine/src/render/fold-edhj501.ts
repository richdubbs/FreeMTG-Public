/**
 * edh-j-501 (Commander round): the folds of its templates (parser/templates/zz-cloud/edh-j-501.json), called from render/fold.ts#foldAt.
 * Each applies only when every part is exactly what the idiom says.
 *
 * `eachChoosesExileThemUntilSelfLeaves` (CR 101.4, 608.2d, 610.3; Foreboding Steamboat, eff.edhj501.eachPlayer.chooses.exileThemUntilSelfLeaves): "Each player chooses two nontoken, non-Vehicle
 * creatures they control. Exile them until ~ leaves the battlefield.": every player, in APNAP order, chooses exactly N of their own permanents of a kind, then every chosen permanent is
 * exiled until the source leaves the battlefield. Exactly the two steps of that template.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { bind } from './steps-util';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function eachChoosesExileThemUntilSelfLeaves(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'chooseObjects' || a.guard !== undefined || a.random === true || a.groupLimit !== undefined || a.as === undefined || typeof a.min !== 'number' || a.min !== a.max || a.min < 1) return null;
  if (!same(a.who, { ref: 'iterating' }) || !same(a.perPlayer, { ref: 'each', who: 'player' }) || a.from.ref !== 'each' || !('filter' in a.from)) return null;
  const f = a.from.filter;
  const kinds = f.anyOf;
  if (kinds?.length !== 1 || !same(f.controller, { ref: 'iterating' }) || Object.keys(f).length !== 2) return null;
  if (b?.op !== 'move' || b.guard !== undefined || b.as !== undefined || (b.link !== undefined && b.link !== 'exiled') || b.remember !== undefined || b.by !== undefined || !same(b.what, { ref: 'bound', name: a.as }) || !same(b.to, { zone: 'exile' })) return null;
  if (!same(b.until, { d: 'until', event: { ev: 'zoneChange', subject: { self: true }, from: 'battlefield' } })) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"name":"${a.as}"`))) return null;
  const n = a.min;
  const things = n === 1 ? K.np(kinds[0]!, st, { det: 'a' }) : `${numWord(n)} ${K.np(kinds[0]!, st, { det: 'none', plural: true })}`;
  bind(st, a.as, { nouns: K.nounsOf(kinds[0]!), plural: n !== 1 });
  return { clauses: [plain(`each player chooses ${things} they control. exile them until ~ leaves the battlefield`, { standalone: true })], consumed: 2 };
}

/** The steps of `list` at `i` that one of this round's templates built, rendered as one clause; called by fold.ts#foldAt. */
export function foldEdhJ501(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachChoosesExileThemUntilSelfLeaves(list, i, st);
}
