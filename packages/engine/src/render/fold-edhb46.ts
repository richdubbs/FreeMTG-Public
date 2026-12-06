/**
 * edh-b-46 (Commander group B): the folds of its templates (parser/templates/zz-cloud/edh-b-46.json), called from render/fold.ts#foldAt.
 *
 * `playerThreeTokens` (CR 111.1, 608.2c; eff.edhb46.player.createsThreeTokens): "enchanted opponent creates a Clue token, a Food token, and a Junk token" (Overencumbered): three
 * token creations in a row by one player other than you, said as one list after the player. Only plain creations (no guard, no name bound, nothing said after them), all by the
 * same player; your own three creations keep render/fold-stdcombat5.ts.
 */
import type { EffectStep } from '../types/ability';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

function playerThreeTokens(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 3);
  const first = steps[0];
  if (steps.length !== 3 || first === undefined || first.op !== 'createToken' || first.who.ref === 'you') return null;
  const who = JSON.stringify(first.who);
  if (steps.some((x) => x.op !== 'createToken' || x.guard !== undefined || x.as !== undefined || JSON.stringify(x.who) !== who)) return null;
  const parts: string[] = [];
  let head: ReturnType<typeof K.clause> | undefined;
  for (const x of steps) {
    const c = K.clause(x, st);
    if (!c.imp.startsWith('create ') || c.standalone === true || c.actor === null) return null;
    head ??= c;
    parts.push(c.imp.slice('create '.length));
  }
  const tail = `creates ${parts[0]}`;
  if (head === undefined || !head.sub.endsWith(` ${tail}`)) return null;
  const subject = head.sub.slice(0, head.sub.length - tail.length);
  const rest = `${parts[0]}, ${parts[1]}, and ${parts[2]}`;
  const { putOnto: _putOnto, predThey: _predThey, ...base } = head;
  return { clauses: [{ ...base, imp: `create ${rest}`, sub: `${subject}creates ${rest}`, ...(head.pred !== undefined ? { pred: `creates ${rest}` } : {}) }], consumed: 3 };
}

/** The folds of edh-b-46, tried before the shared ones (render/fold.ts#foldAt). */
export function foldEdhB46(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return playerThreeTokens(list, i, st);
}
