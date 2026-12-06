/**
 * edh-h-28 (group F, round edh-h-28): the folds of its templates (parser/templates/zz-cloud/edh-h-28.json), called from render/fold.ts#foldAtPlain. Each applies only when every
 * part is exactly what the idiom says. A new fold file never imports a value from render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/** The program of eff.edhh28.ifXIs.oneTwoThree.fourOrMoreAll: each numbered instruction is done when X is its number or when X is 4 or more ("do all of the above"). */
const QUIZ: unknown = [{"op": "if", "cond": {"cond": "any", "of": [{"cond": "compare", "left": {"q": "X"}, "op": "==", "right": 1}, {"cond": "compare", "left": {"q": "X"}, "op": ">=", "right": 4}]}, "then": [{"op": "scry", "who": {"ref": "you"}, "count": 1}, {"op": "draw", "who": {"ref": "you"}, "count": 1}]}, {"op": "if", "cond": {"cond": "any", "of": [{"cond": "compare", "left": {"q": "X"}, "op": "==", "right": 2}, {"cond": "compare", "left": {"q": "X"}, "op": ">=", "right": 4}]}, "then": [{"op": "may", "who": {"ref": "you"}, "do": [{"op": "chooseValue", "who": {"ref": "you"}, "what": "player", "as": "quizzed"}]}, {"op": "chooseObjects", "who": {"ref": "bound", "name": "quizzed"}, "from": {"ref": "each", "filter": {"types": ["Creature"], "controller": {"ref": "bound", "name": "quizzed"}}}, "min": 1, "max": 1, "as": "quizBounce"}, {"op": "move", "what": {"ref": "bound", "name": "quizBounce"}, "to": {"zone": "hand"}}]}, {"op": "if", "cond": {"cond": "any", "of": [{"cond": "compare", "left": {"q": "X"}, "op": "==", "right": 3}, {"cond": "compare", "left": {"q": "X"}, "op": ">=", "right": 4}]}, "then": [{"op": "createToken", "who": {"ref": "you"}, "count": 1, "token": {"colors": ["U", "R"], "types": ["Creature"], "subtypes": ["Elemental"], "power": 4, "toughness": 4}}]}];

/**
 * `multipleChoice` (CR 107.3, 608.2c; Multiple Choice, eff.edhh28.ifXIs.oneTwoThree.fourOrMoreAll): "If X is 1, scry 1, then draw a card. If X is 2, you may choose a player. They
 * return a creature they control to its owner's hand. If X is 3, create a 4/4 blue and red Elemental creature token. If X is 4 or more, do all of the above.": X of 0 does nothing;
 * with 4 or more the three instructions are done in the order printed.
 */
function multipleChoice(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  if (list[i]?.op !== 'if' || !same(list.slice(i, i + 3), QUIZ)) return null;
  return { clauses: [
    plain('if X is 1, scry 1, then draw a card', { standalone: true }),
    plain("if X is 2, you may choose a player. They return a creature they control to its owner's hand", { standalone: true }),
    plain('if X is 3, create a 4/4 blue and red Elemental creature token', { standalone: true }),
    plain('if X is 4 or more, do all of the above', { standalone: true }),
  ], consumed: 3 };
}

export function foldEdhH28(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return multipleChoice(list, i, st);
}
