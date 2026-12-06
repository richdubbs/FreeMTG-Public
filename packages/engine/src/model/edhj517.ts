/**
 * edhj517 (Call to Arms): the condition both the parser (parser/holes/cond.ts#chosenMostCommon) and the renderer (render/cond.ts) must write the same JSON for.
 */
import type { Condition, Quantity } from '../types/ability';
import type { Color } from '../types/mana';

const COLORS: readonly Color[] = ['W', 'U', 'B', 'R', 'G'];

/**
 * CR 105.1, 202.2, 607.2d: "the chosen color is the most common color among nontoken permanents the chosen player controls but isn't tied for most common": the
 * color kept under the link `color` is one that more of those permanents have than have any other color (a multicolored permanent counts for each of its colors, a
 * colorless one for none). It is `any` over the five colors of "that color was chosen and its count beats each other color's", read as it stands. The chosen
 * player is the one kept under the link `opponent`.
 */
export function chosenColorStrictlyMostCommon(): Condition {
  const count = (c: Color): Quantity => ({ q: 'count', of: { ref: 'each', filter: { colors: [c], token: false, controller: { ref: 'linked', link: 'opponent' } } } });
  return {
    cond: 'any',
    of: COLORS.map((c): Condition => ({
      cond: 'all',
      of: [{ cond: 'chosen', link: 'color', equals: c /* the as-enters color choice keeps the color's letter */ }, ...COLORS.filter((o) => o !== c).map((o): Condition => ({ cond: 'compare', left: count(c), op: '>', right: count(o) }))],
    })),
  };
}

/** The same condition said as the chosen color being strictly the most common (`strict`), or not (`not`). Null for any other condition. */
export function chosenMostCommonForm(c: Condition): 'strict' | 'not' | null {
  const strict = JSON.stringify(chosenColorStrictlyMostCommon());
  if (JSON.stringify(c) === strict) return 'strict';
  return c.cond === 'not' && JSON.stringify(c.of) === strict ? 'not' : null;
}
