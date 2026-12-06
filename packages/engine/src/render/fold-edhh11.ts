/**
 * edh-h-11 (Commander group F, third wave; code edhh11): the fold of its template eff.edhh11.count.thatNumber (parser/templates/zz-cloud/edh-h-11.json), called from
 * render/fold.ts#foldAt. (A fold file never imports a value from fold.ts: fold.ts imports it back, an import cycle.)
 *
 * `countThenThatNumber` (CR 608.2c, 608.2h, 611.2d; Rumbling Ruin): "Count the number of +1/+1 counters on creatures you control. Creatures your opponents control with power less
 * than or equal to that number can't block this turn.": the `let` named `countedNumber` fixes a count once as the ability resolves, said as a sentence of its own, and what follows
 * reads it as "that number". Only a `let` of that name whose value is said "the number of ..."; any other value has no such sentence (the value is then never used: no renderer).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { firstAlt } from './text';

/** The name the template gives the counted value (parser/lower/links.ts reads it for "that number"). */
export const COUNTED_NUMBER = 'countedNumber';

function countThenThatNumber(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const l = list[i];
  if (l?.op !== 'let' || l.name !== COUNTED_NUMBER || l.guard !== undefined || typeof l.value === 'number' || list[i + 1] === undefined) return null;
  if (Object.keys(l).sort().join() !== 'name,op,value') return null;
  const said = K.qty(l.value, st);
  if (!firstAlt(said).startsWith('the number of ')) return null;
  st.vars.set(l.name, { phrase: 'that number', used: false });
  return { clauses: [plain(`count ${said}`, { standalone: true })], consumed: 1 };
}

/**
 * `lookOneGraveyardRestTop` (CR 701.20e, 608.2d, 401.4, 404.1; eff.edhh11.look.topN.player.oneGraveyard.restTop; Cruel Fate): "Look at the top five cards of target opponent's library.
 * Put one of those cards into that player's graveyard and the rest on top of their library in any order.": you look at the top cards of ONE target player's library, choose exactly one
 * of them, which goes to its owner's graveyard, and put the rest back on top of that library in the order you choose. Only that exact shape; the only wording.
 */
function lookOneGraveyardRestTop(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [l, c, m, rest] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
  if (l?.op !== 'look' || c?.op !== 'chooseObjects' || m?.op !== 'move' || rest?.op !== 'move' || l.as === undefined || c.as === undefined) return null;
  if ([l, c, m, rest].some((x) => x.guard !== undefined) || m.as !== undefined || rest.as !== undefined || m.until !== undefined || rest.until !== undefined) return null;
  if (l.who.ref !== 'you' || l.at.ref !== 'topCards' || l.at.player.ref !== 'target' || l.at.count === undefined || l.at.count === 1 || l.rebind !== undefined) return null;
  if (c.who.ref !== 'you' || c.min !== 1 || c.max !== 1 || c.from.ref !== 'each') return null;
  if (Object.keys(l).filter((x) => (l as unknown as Record<string, unknown>)[x] !== undefined).sort().join(',') !== 'as,at,op,who') return null;
  if (Object.keys(c).filter((x) => (c as unknown as Record<string, unknown>)[x] !== undefined).sort().join(',') !== 'as,from,max,min,op,who') return null;
  const group = { ref: 'bound', name: l.as };
  if (JSON.stringify(c.from.filter) !== JSON.stringify({ is: group, zone: 'library' })) return null;
  if (JSON.stringify(m.what) !== JSON.stringify({ ref: 'bound', name: c.as }) || JSON.stringify(m.to) !== JSON.stringify({ zone: 'graveyard' })) return null;
  if (JSON.stringify(rest.what) !== JSON.stringify({ ref: 'each', filter: { is: group, not: { is: { ref: 'bound', name: c.as } }, zone: 'library' } })) return null;
  if (JSON.stringify(rest.to) !== JSON.stringify({ zone: 'library', position: 'top', order: 'chosen', arrangedBy: { ref: 'you' } })) return null;
  const first = K.clause(l, st);
  return { clauses: [plain(`${first.imp}. put one of those cards into that player's graveyard and the rest on top of their library in any order`, { standalone: true })], consumed: 4 };
}

export function foldEdhH11(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return countThenThatNumber(list, i, st) ?? lookOneGraveyardRestTop(list, i, st);
}
