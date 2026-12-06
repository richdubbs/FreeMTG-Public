/**
 * edh-e-70 (Commander group E, Auras and Equipment; CR cites from memory, unverified): the folds of its templates (parser/templates/zz-cloud/edh-e-70.json), called from
 * render/fold.ts#foldAt. Each applies only when every part is exactly what the idiom says.
 *
 * `attachSelfToChosen` (CR 303.4, 701.3a, 608.2d; Kudzu, Steam Vines; eff.edhe70.player.mayAttachSelf.toChosen and eff.edhe70.player.attachesSelf.toChosen): "That land's controller may attach ~ to
 * a land of their choice." / "That player attaches ~ to a land of their choice.": the named player chooses one object of a description (`chooseObjects`, the player's own choice) and the Aura
 * itself is attached to it; with "may" the player decides first.
 */
import type { EffectStep, PlayerRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The player and the description when `choose` + `attach` are exactly the idiom's two steps, or null. */
function parts(c: EffectStep | undefined, a: EffectStep | undefined): { who: PlayerRef; filter: Record<string, unknown> } | null {
  if (c?.op !== 'chooseObjects' || a?.op !== 'attach' || c.guard !== undefined || a.guard !== undefined || c.as === undefined || c.min !== 1 || c.max !== 1 || a.as !== undefined) return null;
  if (c.from.ref !== 'each' || !('filter' in c.from) || a.asCreature !== undefined) return null;
  if (!same(a.what, { ref: 'self' }) || !same(a.to, { ref: 'bound', name: c.as })) return null;
  return { who: c.who, filter: c.from.filter as Record<string, unknown> };
}

function attachSelfToChosen(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  // "<player> may attach ~ to a <description> of their choice": one `may` of the player over the two steps
  if (s?.op === 'may') {
    if (s.guard !== undefined || s.as !== undefined || s.otherwise !== undefined || s.do.length !== 2) return null;
    const p = parts(s.do[0], s.do[1]);
    if (p === null || !same(s.who, p.who) || p.who.ref === 'you') return null; // "of their choice" is another player's choice; yours is "of your choice"
    const who = K.player(s.who, st, 'subject');
    const noun = K.np(p.filter, st, { det: 'a' });
    return { clauses: [plain(`${who.text} may attach ~ to ${noun} of their choice`, { standalone: true })], consumed: 1 };
  }
  const p = parts(list[i], list[i + 1]);
  if (p === null || p.who.ref === 'you') return null;
  const who = K.player(p.who, st, 'subject');
  const noun = K.np(p.filter, st, { det: 'a' });
  return { clauses: [plain(`${who.text} attaches ~ to ${noun} of their choice`, { standalone: true })], consumed: 2 };
}

/** The folds of edh-e-70 (render/fold.ts#foldAt). */
export function foldEdhE70(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return attachSelfToChosen(list, i, st);
}
