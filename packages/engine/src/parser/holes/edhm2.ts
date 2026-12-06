/**
 * edh-m-2 (CR 608.2, 701.8a; Equinox): readings of the `Cond` hole (parser/holes/cond.ts#atoms).
 *  - "it would destroy a land you control": the spell the sentence is about (the pronoun "it", resolved to the target by the antecedents) would, if it resolved now, destroy a permanent of the
 *    description that the ability's controller controls (the noun phrase carries "you control"; `spellWouldDestroy`, effects/handlers/spell-destroy.ts). Only a singular description of permanents "you control"; any other wording
 *    (several, another controller, "could destroy", "would be destroyed") is no reading here.
 */
import type { Condition } from '../../types/ability';
import { P, anaphorObj, anyPhraseAt, type Alt, type HoleCtx } from './core';
import { npAlts } from './filter';

const W_IT_WOULD_DESTROY = [P('it would destroy a'), P('it would destroy an')];

export function edhm2CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const it = anyPhraseAt(ctx, pos, W_IT_WOULD_DESTROY);
  if (it < 0) return [];
  // the pronoun stands for a spell: a sentence that mentions an ability ("target activated ability", "spell or ability") is no reading (the finder reads spells only)
  for (let i = pos - 1; i >= 0 && !(ctx.toks[i]!.kind === 'PUNCT' && (ctx.toks[i]!.norm === '.' || ctx.toks[i]!.norm === ':')); i--) if (ctx.toks[i]!.norm === 'ability' || ctx.toks[i]!.norm === 'abilities') return [];
  const out: Alt[] = [];
  for (const n of npAlts(ctx, it)) {
    if (n.number !== 'singular' || n.filter.controller !== 'you' || n.filter.zone !== undefined || n.filter.other !== undefined) continue;
    out.push({ end: n.end, value: { cond: 'spellWouldDestroy', spell: anaphorObj({ sort: 'object', number: 'singular', text: 'it' }) as never, filter: n.filter } satisfies Condition, ...(n.flags.length > 0 ? { flags: n.flags } : {}) });
  }
  return out;
}
