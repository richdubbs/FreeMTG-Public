/**
 * edh-j-661: the folds of its templates (parser/templates/zz-cloud/edh-j-661.json), called from render/fold.ts#foldAt. Each applies only when every part is exactly what the idiom says.
 *
 * `mayStickerThenBecomesAura` (CR 123.6, 303.4, 608.2d; Last Voyage of the _____; eff.edhj661.mayPutNameSticker.thenBecomesAura): "you may put a name sticker on it, then it becomes an Aura with
 * enchant creature": the choice is the sticker only (ruling 2022-10-07: it becomes an Aura whether or not a sticker was put), the Aura change follows it in the same sentence after ", then".
 * Only a `may` of the controller whose one step puts a name sticker on an object, followed by the layer 4/6 change that gives that same object the Aura subtype and "enchant creature".
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const AURA_MODS = [
  { layer: 4, subtypes: { add: ['Aura'] } },
  { layer: 6, add: [{ kind: 'keyword', keyword: 'enchant', filter: { types: ['Creature'] }, text: 'Enchant creature' }] },
];

function mayStickerThenBecomesAura(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i];
  const e = list[i + 1];
  if (m?.op !== 'may' || e?.op !== 'effect' || !same(m.who, { ref: 'you' }) || m.do.length !== 1) return null;
  const put = m.do[0]!;
  if (put.op !== 'putSticker' || put.sticker !== 'name' || !same(put.who, { ref: 'you' }) || put.guard !== undefined || put.as !== undefined) return null;
  if (e.guard !== undefined || e.as !== undefined || !same(e.duration, { d: 'permanent' }) || e.effects.length !== 1) return null;
  const c = e.effects[0] as { s?: string; affects?: unknown; mods?: unknown };
  if (c.s !== 'continuous' || !same(c.affects, put.on) || !same(c.mods, AURA_MODS)) return null;
  const first = K.clause(m, st);
  const second = K.clause(e, st);
  return { clauses: [plain(`${first.sub}, then ${second.sub}`, { standalone: true })], consumed: 2 };
}

/** The folds of edh-j-661 (render/fold.ts#foldAt). */
export function foldEdhJ661(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return mayStickerThenBecomesAura(list, i, st);
}
