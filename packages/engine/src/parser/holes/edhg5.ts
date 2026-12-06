/**
 * edh-g-5 (Commander group B/D, part 5; code edhg5): the round's hole readings.
 */
import type { Condition } from '../../types/ability';
import type { Alt, HoleCtx } from './core';
import { P, numberAt, phraseAt } from './core';

const W_COLORS_WERE_SPENT_TO_ACTIVATE = P('colors of mana were spent to activate this ability');

/**
 * edh-g-5 (CR 602.2b, 106.1, 105.1; Paragon of Modernity: "If exactly three colors of mana were spent to activate this ability, put a +1/+1 counter on it instead."): the number of colors of
 * mana spent to activate the resolving activated ability is exactly N (`colorsSpent` with `activation`). Only "exactly N" with a literal number from 2 to 5 and only "this ability".
 */
export function colorsSpentExactlyToActivate(ctx: HoleCtx, pos: number): Alt[] {
  if (ctx.toks[pos]?.norm !== 'exactly') return [];
  const n = numberAt(ctx, pos + 1);
  if (n === undefined || !Number.isInteger(n) || n < 2 || n > 5) return [];
  const e = phraseAt(ctx, pos + 2, W_COLORS_WERE_SPENT_TO_ACTIVATE);
  if (e < 0) return [];
  return [{ end: e, value: { cond: 'compare', left: { q: 'colorsSpent', activation: true }, op: '==', right: n } as unknown as Condition }];
}

const W_THE_NUMBER_OF = P('the number of');
const W_YOU_CREATED_THIS_TURN = P('you created this turn');

/**
 * edh-g-5 (CR 111.1, 111.2, 603.10; Vazi, Keen Negotiator: "where X is the number of Treasure tokens you created this turn"): the tokens of one description (`token`, a plain list of
 * subtypes and no more) the controller of the ability created this turn, counted from the turn's history (one `createToken` entry per token; edh-perms-8 counts every token).
 */
export function tokensOfKindCreatedThisTurn(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  const the = phraseAt(ctx, pos, W_THE_NUMBER_OF);
  if (the < 0) return out;
  for (const f of ctx.call('Filter', the)) {
    const v = f.value as { token?: boolean; subtypes?: string[] } & Record<string, unknown>;
    const keys = Object.keys(v).sort().join();
    if (v.token !== true || keys !== 'subtypes,token' || (v.subtypes?.length ?? 0) !== 1) continue;
    const e = phraseAt(ctx, f.end, W_YOU_CREATED_THIS_TURN);
    if (e >= 0) out.push({ end: e, value: { q: 'happenedCount', event: { ev: 'createToken', player: 'you', token: { subtypes: v.subtypes, token: true } }, scope: 'turn' } as never });
  }
  return out;
}
