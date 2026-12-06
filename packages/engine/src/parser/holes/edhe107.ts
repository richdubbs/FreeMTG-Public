/**
 * edh-e-107 (Commander group E): readings of the `Qty` hole.
 *  - "the number of your opponents who were dealt combat damage by ~ or a Dragon this turn" (CR 102.3, 120.1, 120.2a, 510.2, 603.10a; Estinien Varlineau): the opponents (each judged alone,
 *    `happenedPlayers`, as parser/holes/edhp9.ts reads "the number of opponents that were dealt combat damage this turn") who were dealt combat damage this turn by the source itself,
 *    by objects of a description, or by either. The sources are matched as they were when they dealt the damage (rules/history.ts).
 */
import type { ObjectFilter, Quantity } from '../../types/ability';
import type { Alt, HoleCtx } from './core';
import { P, phraseAt } from './core';

const W_COUNT = [P('the number of your opponents who were dealt combat damage by'), P('the number of your opponents that were dealt combat damage by'), P('the number of opponents who were dealt combat damage by'), P('the number of opponents that were dealt combat damage by')];
const W_THIS_TURN = P('this turn');
const W_SELF = P('~');
const W_SELF_OR = P('~ or');
const W_A = [P('a'), P('an')];

export function edhe107QtyAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  const mk = (source: ObjectFilter, end: number): Alt => ({
    end,
    value: { q: 'happenedPlayers', of: { ref: 'each', who: 'opponent' }, event: { ev: 'damage', combat: true, recipient: { player: 'you' }, source }, scope: 'turn', countLeft: true } satisfies Quantity,
    weak: 1,
  });
  for (const w of W_COUNT) {
    const start = phraseAt(ctx, pos, w);
    if (start < 0) continue;
    const self = phraseAt(ctx, start, W_SELF);
    const selfOr = phraseAt(ctx, start, W_SELF_OR);
    if (self >= 0) {
      const end = phraseAt(ctx, self, W_THIS_TURN);
      if (end >= 0) out.push(mk({ self: true }, end));
    }
    for (const [from, withSelf] of [[selfOr, true], [start, false]] as const) {
      if (from < 0) continue;
      for (const a of W_A) {
        const afterA = phraseAt(ctx, from, a);
        if (afterA < 0) continue;
        for (const f of ctx.call('Filter', afterA)) {
          const filter = f.value as ObjectFilter;
          // a description that names a player relative to "you" would be read from the judged opponent's side (rules/history.ts#happenedPlayersOf): not read (review edh-e-107)
          if (filter.controller !== undefined || filter.owner !== undefined || JSON.stringify(filter).includes('"you"') || JSON.stringify(filter).includes('"opponent"')) continue;
          const end = phraseAt(ctx, f.end, W_THIS_TURN);
          if (end >= 0) out.push(mk(withSelf ? { anyOf: [{ self: true }, filter] } : filter, end));
        }
      }
    }
  }
  return out;
}
