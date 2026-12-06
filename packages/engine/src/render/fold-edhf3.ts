/**
 * edh-f-3 (Commander group F; code edhf3): the fold of its template eff.edhf3.if.highestLifeWins.tiedDraw (parser/templates/zz-cloud/edh-f-3.json), called from
 * render/steps.ts#foldHere. A value import of render/fold.ts here would make an import cycle (render/steps.ts imports both).
 *
 * `highestLifeWinsOrDraw` (CR 104.2b, 104.4c, 119.1, 608.2c; Celestial Convergence): "If C, the player with the highest life total wins the game. If two or more players are tied for
 * highest life total, the game is a draw.": the second sentence is part of the first one's outcome (it says what happens when no one player has the highest life total), so the two are
 * ONE `if`: when C holds, the game is a draw if two or more players are tied for the highest life total, otherwise the one player with the highest life total wins. Printed as the two
 * sentences of the card. Exactly the nested `if` of the template.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { K } from './kernel';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const HIGHEST = { ref: 'extremePlayer', stat: 'life' };
const TIED_HIGHEST = { ref: 'extremePlayer', stat: 'life', tied: true };

function highestLifeWinsOrDraw(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || s.guard !== undefined || s.else !== undefined || s.then.length !== 1 || Object.keys(s).sort().join() !== 'cond,op,then') return null;
  const n = s.then[0]!;
  if (n.op !== 'if' || n.guard !== undefined || Object.keys(n).sort().join() !== 'cond,else,op,then' || !same(n.cond, { cond: 'hasPlayer', who: TIED_HIGHEST })) return null;
  if (!same(n.then, [{ op: 'drawGame' }]) || !same(n.else, [{ op: 'winGame', who: HIGHEST }])) return null;
  return { clauses: [plain(`if ${K.cond(s.cond, st)}, the player with the highest life total wins the game. if two or more players are tied for highest life total, the game is a draw`, { standalone: true })], consumed: 1 };
}

export function foldEdhF3(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return highestLifeWinsOrDraw(list, i, st);
}
