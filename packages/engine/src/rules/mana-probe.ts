/**
 * The probe the payment planner reads triggered mana abilities through (CR 605.1b, 605.4a): `probeActivation` activates one ordinary mana ability on a copy
 * of the game and returns every mana it and the triggered mana abilities it triggered added (rules/sources.ts#manaSourcesIn). Also the bookkeeping shared
 * with rules/mana-pre.ts: whether a copy is being worked on now (`onCopy`, `inProbe`) and the memo of each state.
 *
 * Every activation runs on a private clone (util/clone.ts#cloneState); nothing here changes the state it is given. Results are memoized per state: for a copy
 * made here by identity (a copy is never changed once its activation is done), for a state held still (statics/stable-scope.ts#holdStill) in its scope.
 */
import type { ObjectId, PlayerId } from '../types/ids';
import type { ManaType } from '../types/mana';
import type { GameState } from '../types/state';
import type { AbilityDef } from '../types/ability';
import { Game } from '../core/game';
import { cloneState } from '../util/clone';
import { stableScopeFor } from '../statics/stable-scope';
import { activateManaAbility } from './mana';
import { isDelayedManaAbility, isTriggeredManaAbility } from '../triggers/forms';

/** While a mana ability is activated on a copy: the copy's own checks read no other copy (no probe inside a probe). */
let activating = 0;

/** True while a mana ability is being activated on a copy. */
export const inProbe = (): boolean => activating > 0;

/** Run `f`, which activates a mana ability on a copy, marked as such. */
export function onCopy<T>(f: () => T): T {
  activating++;
  try {
    return f();
  } finally {
    activating--;
  }
}

/** Memo of a copy, which never changes once its activation is done. */
const COPY_MEMO = new WeakMap<GameState, Map<string, unknown>>();

export function setCopyMemo(s: GameState, memo: Map<string, unknown>): void {
  COPY_MEMO.set(s, memo);
}

/** Where results about `s` are kept: a copy's own memo, its stable scope, or `local` (a live state that is not held still changes between calls). */
export function memoFor(s: GameState, local?: Map<string, unknown>): Map<string, unknown> | null {
  return COPY_MEMO.get(s) ?? stableScopeFor(s)?.memo ?? local ?? null;
}

/**
 * CR 605.1b, 605.4a, 106.12: every mana that activating the mana ability `key` of `objectId` with the given types adds, its own and that of the triggered mana
 * abilities it triggers, read on a copy (in the order added), or null when it can't be activated on its own now (it asks a question the copy can't answer).
 */
export function probeActivation(s: GameState, player: PlayerId, objectId: ObjectId, key: string, colors: readonly ManaType[]): ManaType[] | null {
  if (activating > 0) return null;
  const memoKey = `probe|${player}|${objectId}|${key}|${colors.join('')}`;
  const memo = memoFor(s);
  if (memo?.has(memoKey)) return memo.get(memoKey) as ManaType[] | null;
  let out: ManaType[] | null = null;
  const g = new Game(cloneState(s));
  const before = g.player(player).manaPool.length;
  out = onCopy(() => {
    try {
      activateManaAbility(g, player, objectId, key, colors.length > 0 ? { colors: [...colors] } : {});
      // mana with a spending restriction is left out (fail closed: the plan counts less, never more)
      return g.player(player).manaPool.slice(before).filter((u) => u.restriction === undefined).map((u) => u.type);
    } catch {
      return null;
    }
  });
  memo?.set(memoKey, out);
  return out;
}

/** Per card definition (immutable, compared by identity): does it hold a triggered mana ability (CR 605.1b) anywhere? */
const HOLDS = new WeakMap<object, boolean>();

/**
 * A triggered mana ability anywhere in a definition tree, its own or one it grants or creates (triggers/forms.ts#isTriggeredManaAbility). A trigger on a mana
 * activation that adds no mana ("Whenever an opponent activates an ability of an artifact they control, ... deals 1 damage to that player", a mana ability
 * included) is not one: it goes on the stack and changes nothing a payment could use.
 */
function holdsTriggeredManaAbility(node: unknown): boolean {
  if (Array.isArray(node)) return node.some(holdsTriggeredManaAbility);
  if (node === null || typeof node !== 'object') return false;
  const o = node as Record<string, unknown>;
  if (o['kind'] === 'triggered' && o['trigger'] !== undefined && o['effect'] !== undefined && isTriggeredManaAbility(o as unknown as AbilityDef)) return true;
  for (const k in o) if (holdsTriggeredManaAbility(o[k])) return true;
  return false;
}

/**
 * Could activating a mana ability trigger a triggered mana ability now (CR 605.1b)? False is certain: no delayed trigger is one, and no permanent and no
 * object in the command zone holds one (an ability granted to another object is written in its granter's definition). True means "probe": each probe clones
 * the whole game, so a true answer that is not needed makes every question about a player's mana many times slower.
 */
export function triggeredManaPossible(s: GameState): boolean {
  const memo = memoFor(s);
  const hit = memo?.get('triggeredManaPossible');
  if (hit !== undefined) return hit as boolean;
  let out = s.delayedTriggers.some(isDelayedManaAbility);
  for (const id of [...s.zones.battlefield, ...s.zones.command]) {
    if (out) break;
    const def = s.objects[id] ? s.defs[s.objects[id]!.defId] : undefined;
    if (!def) continue;
    let v = HOLDS.get(def);
    if (v === undefined) {
      v = holdsTriggeredManaAbility(def.faces);
      HOLDS.set(def, v);
    }
    out = v;
  }
  memo?.set('triggeredManaPossible', out);
  return out;
}
