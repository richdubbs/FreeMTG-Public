/**
 * edh-j-721 ADDITION (Commander group B/D, worker J; Takklemaggot): the two quoted abilities of an Aura that returns to the battlefield as a non-Aura enchantment.
 *   - `EnchantCreatureQuote`: the quoted enchant ability it loses, "enchant creature" (CR 702.5a, 613.1f); value true. Only that one quote (the Aura's own enchant restriction is read from its characteristics).
 *   - `ThatPlayerUpkeepQuote`: the quoted ability it gains, "At the beginning of that player's upkeep, this enchantment deals N damage to that player." (CR 603.2, 607.2d). "That player" is the player the
 *     return remembered under the link `thatPlayer` (types/ability.ts DestinationBase.asNonAura); value a list of that one triggered ability. Nothing else parses (fail closed).
 */
import type { AbilityDef } from '../../types/ability';
import type { Alt, HoleFn } from './core';
import type { Tok } from './tok';

/** The link under which the returned permanent remembers "that player" (parser: eff.edhj721 template; engine: effects/perform-events.ts#applyEnterFacts). */
export const THAT_PLAYER_LINK = 'thatPlayer';

const norm = (t: Tok | undefined): string => (t === undefined ? '' : t.kind === 'SELF' ? '~' : t.norm);

export const enchantCreatureQuote: HoleFn = (ctx, pos) => {
  const t = ctx.toks[pos];
  if (t?.kind !== 'QUOTE' || t.sub === undefined) return [];
  const w = t.sub.filter((x) => !(x.kind === 'PUNCT' && x.norm === '.')).map((x) => (x.kind === 'WORD' ? x.norm : '?'));
  if (w.length !== 2 || w[0] !== 'enchant' || w[1] !== 'creature') return [];
  return [{ end: pos + 1, value: true } satisfies Alt];
};

const SHAPE = ['at', 'the', 'beginning', 'of', 'that', 'player', "'s", 'upkeep', ',', '~', 'deals', '#', 'damage', 'to', 'that', 'player', '.'];

export const thatPlayerUpkeepQuote: HoleFn = (ctx, pos) => {
  const t = ctx.toks[pos];
  if (t?.kind !== 'QUOTE' || t.sub === undefined || t.sub.length !== SHAPE.length) return [];
  let amount = 0;
  for (let i = 0; i < SHAPE.length; i++) {
    const x = t.sub[i]!;
    if (SHAPE[i] === '#') {
      if (x.kind !== 'NUM' || !/^\d+$/.test(x.norm)) return [];
      amount = Number(x.norm);
    } else if (norm(x) !== SHAPE[i]) return [];
  }
  const text = `At the beginning of that player's upkeep, ~ deals ${amount} damage to that player.`;
  const who = { ref: 'linked', link: THAT_PLAYER_LINK } as const;
  const ability = {
    kind: 'triggered',
    text,
    trigger: { on: [{ ev: 'step', step: 'upkeep', whose: who }] },
    effect: { targets: [], steps: [{ op: 'damage', source: { ref: 'self' }, to: who, amount }] },
  } as unknown as AbilityDef;
  return [{ end: pos + 1, value: [ability] } satisfies Alt];
};
