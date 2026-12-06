/**
 * edh-j-512 (Commander replacement worker): the fold of its template eff.edhj512.ifLacksAbility.gainsIt (parser/templates/zz-cloud/edh-j-512.json), called from render/fold.ts#foldAt.
 *
 * `ifLacksAbilityGainsIt` (CR 113.1, 113.3, 611.2a, 613.1f; Musician): `If it doesn't have "A," it gains that ability.` An `if` of a permanent grant of exactly one ability to the object a
 * condition tests, when that object has no ability of the very same text. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { quotedAbility, quotedListItem } from './quote';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function foldEdhJ512(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || s.else !== undefined || s.guard !== undefined || s.then.length !== 1 || Object.keys(s).some((k) => !['op', 'cond', 'then'].includes(k))) return null;
  const c = s.cond;
  if (c.cond !== 'not' || c.of.cond !== 'matches') return null;
  const m = c.of as { cond: 'matches'; object: unknown; filter: { abilityText?: string } };
  const text = m.filter.abilityText;
  if (text === undefined || Object.keys(m.filter).length !== 1 || Object.keys(m).some((k) => !['cond', 'object', 'filter'].includes(k))) return null;
  const g = s.then[0];
  if (g?.op !== 'effect' || !same(g.duration, { d: 'permanent' }) || g.effects.length !== 1 || Object.keys(g).some((k) => !['op', 'duration', 'effects'].includes(k))) return null;
  const fx = g.effects[0] as { s: string; affects: unknown; mods: { layer: number; add?: { text?: string }[] }[] };
  if (fx.s !== 'continuous' || !same(fx.affects, m.object) || Object.keys(fx).length !== 3 || fx.mods.length !== 1) return null;
  const mod = fx.mods[0]!;
  if (mod.layer !== 6 || Object.keys(mod).length !== 2 || mod.add?.length !== 1 || mod.add[0]!.text !== text) return null;
  const def = mod.add[0] as never;
  const who = K.obj(m.object as never, st, 'subject').text;
  const quoted = quotedListItem(quotedAbility(def, st, 'creature'), 'comma');
  return { clauses: [plain(`if ${who} doesn't have ${quoted} ${who} gains that ability`, { standalone: true })], consumed: 1 };
}
