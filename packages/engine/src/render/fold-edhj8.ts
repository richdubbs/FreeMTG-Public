/**
 * edh-j-8 (worker H8): the folds of its templates (parser/templates/zz-cloud/edh-j-8.json), called from render/fold.ts#foldAt. Every fold compares the whole step JSON, so the
 * card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import { K } from './kernel';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const COLOR_WORD: Readonly<Record<string, string>> = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };

/**
 * `becomesYourChoiceOfTwoCreatures` (CR 608.2d, 613.1d-f, 613.4b, 611.2a; Mercurial Transformation, eff.edhj8.becomes.yourChoiceOf.twoCreatures): "Until end of turn, target nonland
 * permanent loses all abilities and becomes your choice of a blue Frog creature with base power and toughness 1/1 or a blue Octopus creature with base power and toughness 4/4.": you
 * choose one of the two forms as the spell resolves, then the object loses all abilities and becomes that creature (its types, colour and base power and toughness set) until end of turn.
 */
export function becomesYourChoiceOfTwoCreatures(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, a, b] = [list[i], list[i + 1], list[i + 2]];
  if (c?.op !== 'chooseValue' || a?.op !== 'if' || b?.op !== 'if' || typeof c.as !== 'string' || typeof c.link !== 'string' || c.options?.length !== 2) return null;
  const [o1, o2] = c.options;
  if (typeof o1 !== 'string' || typeof o2 !== 'string' || o1 === o2) return null;
  const inner = a.then?.length === 1 ? a.then[0] : undefined;
  if (inner?.op !== 'effect' || inner.effects.length !== 1) return null;
  const e1 = inner.effects[0]!;
  if (e1.s !== 'continuous' || e1.affects.ref !== 'target') return null;
  const target = e1.affects;
  const spec = st.specs.get(target.id);
  if (spec === undefined || spec.kind !== 'object' || spec.min !== 1 || spec.max !== 1) return null;
  const targetText = K.specPhrase(spec, st);
  if (!/^target /.test(targetText)) return null;
  const form = (sub: string, effect: EffectStep | undefined): { text: string; node: unknown } | null => {
    const mods = effect?.op === 'effect' && effect.effects.length === 1 && effect.effects[0]!.s === 'continuous' ? effect.effects[0]!.mods : undefined;
    const col = mods?.[1] !== undefined && 'colors' in mods[1] ? (mods[1].colors as { set?: string[] } | undefined)?.set?.[0] : undefined;
    const pt = mods?.[3];
    if (col === undefined || COLOR_WORD[col] === undefined || pt === undefined || !('power' in pt) || typeof pt.power !== 'number' || typeof pt.toughness !== 'number') return null;
    return { text: `a ${COLOR_WORD[col]} ${sub} creature with base power and toughness ${pt.power}/${pt.toughness}`, node: { col, p: pt.power, t: pt.toughness } };
  };
  const f1 = form(o1, inner);
  const f2 = form(o2, b.then?.length === 1 ? b.then[0] : undefined);
  if (f1 === null || f2 === null) return null;
  const build = (sub: string, f: { node: unknown }): EffectStep => ({ op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'continuous', affects: target, mods: [
    { layer: 4, types: { set: ['Creature'] }, subtypes: { set: [sub] } }, { layer: 5, colors: { set: [(f.node as { col: string }).col] } }, { layer: 6, removeAll: true },
    { layer: '7b', power: (f.node as { p: number }).p, toughness: (f.node as { t: number }).t }] }] } as unknown as EffectStep);
  const chosen = (v: string): unknown => ({ op: 'if', cond: { cond: 'chosen', link: c.link, equals: v }, then: [build(v, v === o1 ? f1 : f2)] });
  if (!same(list.slice(i, i + 3), [{ op: 'chooseValue', who: { ref: 'you' }, what: 'option', options: [o1, o2], as: c.as, link: c.link }, chosen(o1), chosen(o2)])) return null;
  st.used.add(target.id);
  st.mentioned.add(`t:${target.id}`);
  const text = `until end of turn, ${targetText} loses all abilities and becomes your choice of ${f1.text} or ${f2.text}`;
  return { clauses: [plain(text, { standalone: true })], consumed: 3 };
}
