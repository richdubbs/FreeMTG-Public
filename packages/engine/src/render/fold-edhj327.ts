/**
 * edh-j-327: the folds of its readings, called from render/fold.ts#foldAt.
 *
 * `ifControlNamedEquipmentCreateAttach` (CR 201.2, 608.2c, 701.3a; Helm of Kaldra): "If you control Equipment named A, B, and C, create D, a legendary 4/4 colorless Avatar creature token. Attach
 * those Equipment to it.": one `if` step whose condition is exactly "you control an Equipment of each of three names" and whose instructions are exactly the token's creation (bound under a
 * name) and the attaching of the Equipment of those three names to the bound token (template eff.edhj327.ifControlNamedEquipment.createAttach).
 */
import type { EffectStep } from '../types/ability';
import type { Folded } from './fold';
import { plain } from './clause';
import { K } from './kernel';
import type { RenderState } from './state';

const nameOf = (f: unknown, controller: boolean): string | null => {
  const o = f as Record<string, unknown>;
  const keys = Object.keys(o).sort().join(',');
  if (keys !== (controller ? 'controller,name,subtypes' : 'controller,name,subtypes') || o['controller'] !== 'you' || JSON.stringify(o['subtypes']) !== '["Equipment"]' || typeof o['name'] !== 'string') return null;
  return o['name'];
};

function ifControlNamedEquipmentCreateAttach(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'if' || a.guard !== undefined || a.as !== undefined || a.else !== undefined || a.then.length !== 2) return null;
  if (a.cond.cond !== 'all' || a.cond.of.length !== 3) return null;
  const names: string[] = [];
  for (const c of a.cond.of) {
    if (c.cond !== 'exists' || c.of.ref !== 'each') return null;
    const n = nameOf(c.of.filter, true);
    if (n === null) return null;
    names.push(n);
  }
  if (new Set(names).size !== 3) return null;
  const [mk, at] = a.then;
  if (mk?.op !== 'createToken' || mk.as === undefined || mk.guard !== undefined || at?.op !== 'attach' || at.guard !== undefined || at.as !== undefined || at.asCreature !== undefined || at.hostAs !== undefined) return null;
  if (at.to === null || (at.to as { ref?: string; name?: string }).ref !== 'bound' || (at.to as { name?: string }).name !== mk.as || at.what.ref !== 'each') return null;
  const anyOf = (at.what.filter as { anyOf?: unknown[] }).anyOf;
  if (Object.keys(at.what.filter).length !== 1 || anyOf === undefined || anyOf.length !== 3) return null;
  const attached = anyOf.map((f) => nameOf(f, true));
  if (attached.some((n, k) => n !== names[k])) return null;
  const shown = names.map((n) => (st.ctx.selfNames.includes(n) ? '~' : n));
  const made = K.clause({ ...mk, as: undefined } as EffectStep, st).imp;
  return { clauses: [plain(`if you control equipment named ${shown[0]}, ${shown[1]}, and ${shown[2]}, ${made}. attach those equipment to it`, { standalone: true })], consumed: 1 };
}

export function foldEdhJ327(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return ifControlNamedEquipmentCreateAttach(list, i, st);
}
