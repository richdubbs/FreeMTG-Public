/**
 * What happens to a player's floating mana as the current step or phase ends (CR 106.4, 500.5): the units that are lost, the units that stay (Upwelling, Omnath,
 * firebending's "until end of combat", "until end of turn, you don't lose this mana"), and the words of a unit's spending restriction (CR 106.6) for the board.
 * Pure reads of a state or a view; core/steps.ts#endOfStepCleanup empties the pools with the same split.
 */
import type { GameState, ManaUnit, Step } from '../types/state';
import type { ManaType } from '../types/mana';
import type { PlayerId } from '../types/ids';
import { unspentManaRules } from './hooks';

/** The combat steps whose end does not lose mana that lasts "until end of combat" (CR 506.1; the end of combat step ends the combat phase). */
const COMBAT_STEPS_BEFORE_END: ReadonlySet<Step> = new Set<Step>(['beginCombat', 'declareAttackers', 'declareBlockers', 'combatDamage']);

export interface PoolAtStepEnd {
  /** Units that stay, with an ended "until end of ..." duration removed (only the rules keep them from then on, CR 514.2). */
  stays: ManaUnit[];
  /** Units that would be lost (or become another type, `becomes`). */
  lost: ManaUnit[];
  /** The types lost mana becomes instead (Kruphix, CR 614.1); several: the player chooses (CR 616.1). */
  becomes: ManaType[];
  /** The player loses 1 life for each unit lost (mana burn, Yurlok of Scorch Thrash). */
  burn: boolean;
}

/** CR 500.5, 106.4: how `player`'s mana pool splits as `step` ends. */
export function poolAtStepEnd(s: GameState, player: PlayerId, step: Step): PoolAtStepEnd {
  const pool = s.players.find((p) => p.id === player)?.manaPool ?? [];
  const rules = unspentManaRules(s, player);
  const keepCombat = COMBAT_STEPS_BEFORE_END.has(step);
  const ownKeep = (u: ManaUnit): boolean => (keepCombat && u.keep === 'endOfCombat') || (step !== 'cleanup' && u.keep === 'endOfTurn');
  const kept = (u: ManaUnit): boolean => ownKeep(u) || rules.keepAll || rules.keepTypes.includes(u.type);
  const ended = (u: ManaUnit): ManaUnit => { if (u.keep === undefined || ownKeep(u)) return u; const { keep: _ended, ...rest } = u; return rest; };
  return { stays: pool.filter(kept).map(ended), lost: pool.filter((u) => !kept(u)).map(ended), becomes: rules.becomes, burn: rules.burn };
}

const RESTRICTION_SENTENCE = /(?:Spend (?:this|that|the) mana only|(?:This|That) mana can(?:'|’)t be spent|(?:This|That) mana can be spent only)[^.]*\./i;

/** CR 106.6: the sentence of the producing card that restricts how a unit of mana may be spent, or a plain fallback when its source is unknown. Undefined: no restriction. */
export function manaRestrictionWords(s: GameState, u: ManaUnit): string | undefined {
  if (u.restriction === undefined) return undefined;
  const id = u.sourceId;
  const obj = id === undefined ? undefined : s.objects[id] ?? s.lki?.[id]?.object;
  const def = obj === undefined ? undefined : s.defs[obj.defId];
  for (const f of def?.faces ?? []) {
    const m = RESTRICTION_SENTENCE.exec(f.oracleText ?? '');
    if (m) return m[0];
  }
  return 'This mana can be spent only in a restricted way.';
}
