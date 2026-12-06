/**
 * edh-b-32 (Commander group B, round 2026-11-10, template code edhb32): readings of the `Cond` hole (parser/holes/cond.ts#atoms).
 *  - "a Giant, Wizard, or spell you controlled dealt damage to it this turn" (CR 120.1, 400.7, 603.4, 112.1; Aegar, the Freezing Flame): the object of the trigger's event was dealt
 *    damage this turn by a source that, as it dealt the damage, was controlled by "you" and had one of the named subtypes or was a spell (the `source.` facts of the damage entries,
 *    rules/history.ts#dealtDamageThisTurnByMatching). The source need not be the one that dealt the excess damage, and it may have left since (Scryfall ruling 2021-02-05).
 *    One or more subtypes, then "or spell"; the controller is the past tense "you controlled", never "you control".
 *  - "it has dealt 10 or more damage to that player this turn" (CR 120.1, 603.4, 400.7; Vessel of the All-Consuming): the damage this turn's history says the one object dealt to the
 *    one player, added up (`{q:'happenedCount', sum:'amount'}` of the damage entries whose source is that object and whose recipient is that player), compared with the number. Combat
 *    and noncombat damage both count; damage that was prevented was not dealt (CR 120.4b: it has no entry).
 *  - "a player other than ~'s owner controls it" (CR 108.3, 110.2, 603.8; Bronze Bombshell): the object itself is controlled by a player who does not own it ("you" is its controller
 *    where the condition of its own state trigger is read). parser/lower/scope.ts names that player ("that player", "the player": the `player` role of the state trigger).
 */
import type { Condition, ObjectFilter } from '../../types/ability';
import type { Alt, HoleCtx } from './core';
import { P, multiAt, numberAt, phraseAt } from './core';

const W_OR_SPELL_YOU_CONTROLLED_DEALT = P('or spell you controlled dealt damage to it this turn');

export function edhb32CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const first = ctx.toks[pos]?.norm;
  if (first !== 'a' && first !== 'an') return [];
  const out: Alt[] = [];
  const walk = (at: number, subtypes: string[]): void => {
    for (const m of multiAt(ctx, at, ctx.vocab.subtypes)) {
      if (m.entry.plural && !m.entry.both) continue;
      if (ctx.toks[m.end]?.norm !== ',') continue;
      const named = [...subtypes, m.entry.name];
      const e = phraseAt(ctx, m.end + 1, W_OR_SPELL_YOU_CONTROLLED_DEALT);
      if (e >= 0) {
        const by: ObjectFilter = { anyOf: [{ subtypes: named }, { stackKind: 'spell' }], controller: 'you' };
        const value: Condition = { cond: 'matches', object: { ref: 'event', role: 'object' }, filter: { dealtDamageThisTurnBy: by } };
        out.push({ end: e, value });
      } else if (named.length < 4) walk(m.end + 1, named);
    }
  };
  walk(pos + 1, []);
  return out;
}

const W_HAS_DEALT = P('has dealt');
const W_OR_MORE_DAMAGE_TO = P('or more damage to');
const W_THIS_TURN = P('this turn');

export function edhb32DealtToPlayerCondAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  for (const o of ctx.call('Obj', pos)) {
    const v = o.value as { ref?: unknown };
    if (v.ref !== 'self' && !('$anaphor' in (o.value as object))) continue;
    const hd = phraseAt(ctx, o.end, W_HAS_DEALT);
    if (hd < 0) continue;
    const n = numberAt(ctx, hd);
    if (n === undefined) continue;
    const to = phraseAt(ctx, hd + 1, W_OR_MORE_DAMAGE_TO);
    if (to < 0) continue;
    for (const p of ctx.call('Player', to)) {
      const e = phraseAt(ctx, p.end, W_THIS_TURN);
      if (e < 0) continue;
      const value: Condition = {
        cond: 'compare',
        left: { q: 'happenedCount', event: { ev: 'damage', source: { is: o.value as never }, recipient: { player: p.value as never } }, scope: 'turn', sum: 'amount' },
        op: '>=', right: n,
      };
      const flags = [...(o.flags ?? []), ...(p.flags ?? [])];
      out.push({ end: e, value, ...(flags.length > 0 ? { flags } : {}) });
    }
  }
  return out;
}

const W_A_PLAYER_OTHER_THAN = P('a player other than');
const W_OWNER_CONTROLS_IT = P("'s owner controls it");

/** The condition of "a player other than ~'s owner controls it". */
export const EDHB32_NOT_OWNER_CONTROLS: Condition = { cond: 'matches', object: { ref: 'self' }, filter: { not: { owner: 'you' } } };

export function edhb32NotOwnerControlsCondAt(ctx: HoleCtx, pos: number): Alt[] {
  const a = phraseAt(ctx, pos, W_A_PLAYER_OTHER_THAN);
  if (a < 0 || ctx.toks[a]?.kind !== 'SELF') return [];
  const e = phraseAt(ctx, a + 1, W_OWNER_CONTROLS_IT);
  return e < 0 ? [] : [{ end: e, value: EDHB32_NOT_OWNER_CONTROLS }];
}
