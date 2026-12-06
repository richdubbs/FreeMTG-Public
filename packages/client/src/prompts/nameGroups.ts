/**
 * Creatures that share a name, for "attack with every Soldier Token" (CR 508.1a: each attacker is still chosen on its own; this only picks several at
 * once). A group is offered when it has two or more creatures and the list holds some other creature too (otherwise "Attack with all" does the same).
 */
import type { GameView } from '@openmtg/engine';
import type { DeclareAttackersDecision, DeclareBlockersDecision } from '@openmtg/engine';
import { objectName } from './names';
import { onlyTarget, requiredDefender, toggleBlock, type Block, type MultiAttacks } from './combat';

export interface NameGroup {
  name: string;
  ids: string[];
}

export function nameGroups(view: GameView, ids: readonly string[], whole = false): NameGroup[] {
  const groups = new Map<string, string[]>();
  for (const id of ids) {
    const name = objectName(view, id);
    const g = groups.get(name);
    if (g) g.push(id);
    else groups.set(name, [id]);
  }
  const many = [...groups].filter(([, g]) => g.length >= 2);
  if (many.length === 0 || (!whole && many.length === 1 && many[0]![1].length === ids.length)) return [];
  return many.map(([name, g]) => ({ name, ids: g }));
}

/**
 * What a group of same-named attackers does now, in a game where each attacker picks its own target (CR 508.1b): 'none' (none attacks), the one target
 * they all attack, null (all attack, none has a target yet) or 'mixed' (some differ, or only some attack).
 */
export function groupTarget(attacks: MultiAttacks, ids: readonly string[]): string | null | 'none' | 'mixed' {
  const seen = new Set(ids.map((id) => attacks[id]));
  if (seen.size !== 1) return 'mixed';
  const t = [...seen][0];
  return t === undefined ? 'none' : t;
}

/** The targets any creature of the group can attack, in the decision's order (players, then planeswalkers and battles). */
export function groupDefenders(d: DeclareAttackersDecision, ids: readonly string[]): string[] {
  const out: string[] = [];
  for (const c of d.candidates) if (ids.includes(c.id)) for (const def of c.defenders) if (!out.includes(def)) out.push(def);
  return out;
}

/** How many of the group can attack that target. */
export function groupCan(d: DeclareAttackersDecision, ids: readonly string[], target: string): number {
  return d.candidates.filter((c) => ids.includes(c.id) && c.defenders.includes(target)).length;
}

/**
 * "Every Spirit Token (12) attacks Bianca": each creature of the group that can attack that target attacks it, the others keep what they had; 'none'
 * takes the whole group out of the attack; null declares every one of them still without a target (one with a single choice, or a requirement naming one,
 * gets it, CR 508.1d).
 */
export function sendGroup(attacks: MultiAttacks, d: DeclareAttackersDecision, ids: readonly string[], target: string | null | 'none'): Record<string, string | null> {
  const out: Record<string, string | null> = { ...attacks };
  for (const c of d.candidates) {
    if (!ids.includes(c.id)) continue;
    if (target === 'none') delete out[c.id];
    else if (target === null) {
      if (out[c.id] === undefined && c.defenders.length > 0) out[c.id] = requiredDefender(d, c.id, true) ?? onlyTarget(c.defenders);
    } else if (c.defenders.includes(target)) out[c.id] = target;
  }
  return out;
}

/**
 * "Block with every Soldier Token (5)", then an attacker: each creature of the group that can block that attacker and does not block it yet blocks it
 * (CR 509.1a; one that can block only one attacker leaves its earlier block). Returns the blocks and how many of the group could not.
 */
export function blockWithGroup(blocks: readonly Block[], d: DeclareBlockersDecision, ids: readonly string[], attacker: string): { blocks: Block[]; refused: number } {
  let out: Block[] = [...blocks];
  let refused = 0;
  for (const id of ids) {
    const c = d.candidates.find((k) => k.id === id);
    if (!c || !c.attackers.includes(attacker)) {
      refused += 1;
      continue;
    }
    if (!out.some((b) => b.blocker === id && b.attacker === attacker)) out = toggleBlock(out, d, id, attacker);
  }
  return { blocks: out, refused };
}
