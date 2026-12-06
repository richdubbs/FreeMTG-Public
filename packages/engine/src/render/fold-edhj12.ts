/**
 * edh-j-12 (Commander lane edh-j): the folds of its templates eff.edhj12.* (parser/templates/zz-cloud/edh-j-12.json), called from render/fold.ts#foldAt.
 *
 * (CR 608.2d, 119.3, 701.21a, 107.1; Choice of Damnations): "Target opponent chooses a number. You may have that player lose that much life. If you don't, that player sacrifices all but
 * that many permanents of their choice." (the one player chooses the number; you decide whether they lose that much life; if you don't, they keep that many permanents and sacrifice the
 * others). Only that exact shape; no value is imported from render/fold.ts (it imports this file).
 *
 * (CR 406.3, 607.2a, 701.6a, 201.2; Grimoire Thief): "Turn all cards exiled with ~ face up. Counter all spells with those names." (every card exiled with the source turned face up in
 * exile, then every spell on the stack that has a name in common with one of those cards is countered). Only that exact pair of steps.
 */
import type { EffectStep } from '../types/ability';
import type { Folded } from './fold';
import { plain } from './clause';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const NUMBER = { q: 'chosenNumber', link: 'chosenNumber' };
const LINKED = { ref: 'linked', link: 'exiled' };

function linkedUpCounterNames(list: EffectStep[], i: number): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'changeFace' || b?.op !== 'counter' || a.guard !== undefined || b.guard !== undefined) return null;
  if (!same(a, { op: 'changeFace', what: LINKED, to: 'faceUp', inExile: true })) return null;
  if (!same(b, { op: 'counter', what: { ref: 'each', filter: { zone: 'stack', stackKind: 'spell', sharesWith: { with: LINKED, quality: 'name' } } } })) return null;
  return { clauses: [plain('turn all cards exiled with ~ face up. counter all spells with those names', { standalone: true })], consumed: 2 };
}

function chooserLosesOrKeeps(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [ch, may, other] = [list[i], list[i + 1], list[i + 2]];
  if (ch?.op !== 'chooseValue' || may?.op !== 'may' || other?.op !== 'if') return null;
  if (ch.what !== 'number' || ch.min !== 0 || ch.link !== 'chosenNumber' || ch.as !== 'chosenNumber' || ch.guard !== undefined || ch.random !== undefined || ch.who.ref !== 'target') return null;
  if (Object.keys(ch).some((k) => !['op', 'who', 'what', 'min', 'as', 'link'].includes(k))) return null;
  if (!same(may.who, { ref: 'you' }) || may.do.length !== 1 || may.as === undefined || Object.keys(may).some((k) => !['op', 'who', 'do', 'as'].includes(k))) return null;
  if (!same(may.do[0], { op: 'loseLife', who: ch.who, amount: NUMBER })) return null;
  if (!same(other.cond, { cond: 'did', step: may.as, not: true }) || other.else !== undefined || Object.keys(other).some((k) => !['op', 'cond', 'then'].includes(k))) return null;
  if (!same(other.then, [{ op: 'sacrificeChoice', who: ch.who, filter: {}, count: NUMBER, mode: 'allBut' }])) return null;
  return {
    clauses: [
      K.clause(ch, st),
      plain('you may have that player lose that much life', { standalone: true }),
      plain("if you don't, that player sacrifices all but that many permanents of their choice", { standalone: true }),
    ],
    consumed: 3,
  };
}

/** The folds of edh-j-12 (render/fold.ts#foldAt). */
export function foldEdhJ12(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooserLosesOrKeeps(list, i, st) ?? linkedUpCounterNames(list, i);
}
