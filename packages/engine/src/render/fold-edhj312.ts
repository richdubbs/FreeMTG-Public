/**
 * edh-j-312: the fold of its templates (parser/templates/zz-cloud/edh-j-312.json), called from render/fold.ts#foldAt.
 *
 * `pilesPlayFree` (CR 700.3, 608.2d, 608.2g, 601.2a, 305.1, 118.9; templates eff.edhj312.play.landsSpells.onePile and rid.edhj312.cast.free.ifCastThisWay): "An opponent separates those
 * cards into two piles. You may play lands and cast spells from one of those piles. If you cast a spell this way, you cast it without paying its mana cost.": an opponent separates the
 * cards, you choose one pile, and during the resolution you may play its lands and cast its spells without paying their mana costs. Only that exact shape (the other pile read by nothing after).
 */
import type { EffectStep } from '../types/ability';
import { fragment, plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function pilesPlayFree(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const p = list[i];
  const c = list[i + 1];
  if (p?.op !== 'piles' || c?.op !== 'cast' || p.guard !== undefined || c.guard !== undefined || p.faceDown !== undefined || p.second !== undefined || p.turnUp !== undefined) return null;
  if (!same(p.separator, { ref: 'anOpponent' }) || !same(p.chooser, { ref: 'you' })) return null;
  if (c.who.ref !== 'you' || c.optional !== true || c.play !== true || c.free !== true || c.what.ref !== 'each') return null;
  if (!same(c.what.filter, { is: { ref: 'bound', name: p.chosen }, zone: 'exile' })) return null;
  if (Object.keys(c).some((k) => !['op', 'who', 'what', 'optional', 'play', 'free'].includes(k) && (c as unknown as Record<string, unknown>)[k] !== undefined)) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"${p.chosen}"`) || JSON.stringify(x).includes(`"${p.other}"`))) return null;
  const separates = fragment(K.clause(p, st)); // binds the pile names
  return { clauses: [plain(`${separates}. you may play lands and cast spells from one of those piles. if you cast a spell this way, you cast it without paying its mana cost`, { standalone: true })], consumed: 2 };
}

export function foldEdhJ312(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return pilesPlayFree(list, i, st);
}
