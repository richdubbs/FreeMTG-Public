/**
 * edh-h-9 (Commander group F, third wave): the folds of its templates (parser/templates/zz-cloud/edh-h-9.json), called from render/fold.ts#foldAt. Each applies only when
 * every part is exactly what the idiom says.
 *
 * `eachBasePtGainBecome` (CR 611.2a, 613.1d, 613.1e, 613.1f, 613.4b; Phantasmal Form, eff.edhh9.dur.objs.each.basept.gain.becomeColorSubtypes): "Until end of turn, up to two target
 * creatures each have base power and toughness 3/3, gain flying, and become blue Illusions in addition to their other colors and types.": one lasting effect on a group of targets:
 * creature types added (layer 4), one color added (layer 5), abilities gained (layer 6) and a base power and toughness (layer 7b), said in Oracle's order.
 *
 * `exileCardAndItsName` (CR 201.2, 406.1, 608.2c; Moratorium Stone, eff.edhh9.exile.targetCard.sameNameInGraveyards.permanentsWithThatName): "Exile target nonland card from a graveyard,
 * all other cards from graveyards with the same name as that card, and all permanents with that name.": one move to exile of the target card, every card in a graveyard that shares
 * a name with it and every permanent that shares a name with it, the name read as the instruction is carried out.
 *
 * `discardsUnlessPutsOnTop` (CR 118.12a, 701.9a, 401.4; Tainted Specter, eff.edhh9.player.discards.unlessPutsCardFromHandOnTop): "Target player discards a card unless they put a card
 * from their hand on top of their library.": the named player may put one card of their hand on top of their library (the payment `moveCards`); if they don't, they discard a card.
 *
 * `becomesCreatureProtectionFromSpellColors` (CR 613.1d, 613.1f, 613.4b, 702.16a, 608.2h; Opal Titan, eff.edhh9.obj.becomes.creature.protectionFromThatSpellsColors): "it becomes a 4/4
 * Giant creature with protection from each of that spell's colors.": the object the sentence names (~ on Opal Titan) becomes a creature for good, with protection from each color the triggering spell has as the
 * ability resolves (fixed then, effects/handlers/lasting.ts).
 *
 * `youMayHaveSelfBecomeColors` (CR 105.3, 613.1e, 611.2a; Shyft, eff.edhh9.youMayHave.self.becomeColorOrColorsOfChoice): "you may have ~ become the color or colors of your choice.": an
 * option of yours; if you take it, you choose one to five colors and the object itself becomes those colors for good.
 */
import type { AbilityDef, EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { abilityList } from './mods';
import { cloneState, type RenderState } from './state';
import { lasting } from './stat';
import { COLOR_WORD, NoRenderer, pluralize } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function eachBasePtGainBecome(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'effect' || s.guard !== undefined || s.as !== undefined || s.duration === undefined || s.duration.d === 'permanent' || s.effects.length !== 1) return null;
  const e = s.effects[0]!;
  if (e.s !== 'continuous' || e.cda === true || e.mods.length !== 4 || !('ref' in e.affects) || e.affects.ref !== 'target' || Object.keys(e).length !== 3) return null; // targets only
  const [ty, co, ab, pt] = e.mods as unknown as [Record<string, unknown>, Record<string, unknown>, Record<string, unknown>, Record<string, unknown>];
  const sub = (ty.subtypes as { add?: string[] } | undefined)?.add;
  const col = (co.colors as { add?: string[] } | undefined)?.add;
  if (ty.layer !== 4 || sub === undefined || sub.length === 0 || !same(ty, { layer: 4, subtypes: { add: sub } })) return null;
  if (co.layer !== 5 || col === undefined || col.length !== 1 || COLOR_WORD[col[0]!] === undefined || !same(co, { layer: 5, colors: { add: col } })) return null;
  if (ab.layer !== 6 || !Array.isArray(ab.add) || ab.add.length === 0 || Object.keys(ab).length !== 2) return null;
  if (pt.layer !== '7b' || typeof pt.power !== 'number' || typeof pt.toughness !== 'number' || Object.keys(pt).length !== 3) return null;
  if (!K.obj(e.affects as ObjRef, cloneState(st), 'subject').plural) return null; // a probe on a copy: naming an object changes how later words say it
  const who = K.obj(e.affects as ObjRef, st, 'subject');
  const kinds = sub.map((x, k) => (k === sub.length - 1 ? pluralize(x) : x)).join(' ');
  const text = `${who.text} each have base power and toughness ${pt.power}/${pt.toughness}, gain ${abilityList(ab.add as AbilityDef[], st, 'creature')}, and become ${COLOR_WORD[col[0]!]} ${kinds} in addition to their other colors and types`;
  return { clauses: [plain(lasting(text, s.duration, st), { standalone: true })], consumed: 1 };
}

function exileCardAndItsName(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'move' || s.guard !== undefined || s.as !== undefined || !same(s.to, { zone: 'exile' }) || Object.keys(s).length !== 3) return null;
  const w = s.what as { ref: string; of?: ObjRef[] };
  if (w.ref !== 'union' || w.of?.length !== 3) return null;
  const t = w.of[0]!;
  if (t.ref !== 'target' || st.specs.get(t.id)?.kind !== 'object') return null;
  const shares = { with: t, quality: 'name' };
  if (!same(w.of[1], { ref: 'each', filter: { zone: 'graveyard', isCard: true, sharesWith: shares } }) || !same(w.of[2], { ref: 'each', filter: { sharesWith: shares } })) return null;
  const tf = st.specs.get(t.id)!.filter as { zone?: unknown; isCard?: boolean } | undefined;
  if (tf?.zone !== 'graveyard' || tf.isCard !== true) return null; // "that card": the target is a card in a graveyard
  const what = K.obj(t, st, 'object');
  return { clauses: [plain(`exile ${what.text}, all other cards from graveyards with the same name as that card, and all permanents with that name`, { standalone: true })], consumed: 1 };
}

function discardsUnlessPutsOnTop(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'pay' || s.guard !== undefined || s.as !== undefined || s.else?.length !== 1 || !Object.keys(s).every((k) => ['op', 'who', 'cost', 'else'].includes(k))) return null;
  if (!same(s.cost, { other: [{ kind: 'moveCards', from: 'hand', count: 1, to: 'libraryTop' }] }) || s.who.ref === 'you') return null;
  const d = s.else[0]!;
  if (d.op !== 'discard' || !same({ ...d, as: undefined }, { op: 'discard', who: s.who, count: 1 })) return null;
  // one player only: the payment of a group is one payment for all of them (effects/handlers/pay.ts), which is not "each player ... unless they ..." (review): refused, so it stays manual
  if (s.who.ref === 'each' || K.player(s.who, cloneState(st), 'subject').person !== 'sg') throw new NoRenderer('"<players> discard a card unless they put a card from their hand on top of their library" for a group of players');
  const who = K.player(s.who, st, 'subject');
  if (d.as !== undefined) st.info.set(`r:${d.as}`, { nouns: ['card'], plural: true, thisWay: 'discarded this way', moved: 'discarded' }); // what "discards a card this way" reads (render/moved.ts)
  return { clauses: [plain(`${who.text} discards a card unless they put a card from their hand on top of their library`, { standalone: true })], consumed: 1 };
}

function becomesCreatureProtectionFromSpellColors(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'effect' || s.guard !== undefined || s.as !== undefined || !same(s.duration, { d: 'permanent' }) || s.effects.length !== 1) return null;
  const e = s.effects[0]!;
  if (e.s !== 'continuous' || e.cda === true || e.mods.length !== 3 || !('ref' in e.affects) || e.affects.ref === 'each' || Object.keys(e).length !== 3) return null;
  const [ty, ab, pt] = e.mods as unknown as [Record<string, unknown>, Record<string, unknown>, Record<string, unknown>];
  const sub = (ty.subtypes as { set?: string[] } | undefined)?.set;
  if (sub === undefined || sub.length === 0 || !same(ty, { layer: 4, types: { set: ['Creature'] }, subtypes: { set: sub } })) return null;
  if (!same(ab, { layer: 6, protectionFromColorsOf: { ref: 'event', role: 'spell' } })) return null;
  if (pt.layer !== '7b' || typeof pt.power !== 'number' || typeof pt.toughness !== 'number' || Object.keys(pt).length !== 3) return null;
  if (K.obj(e.affects as ObjRef, cloneState(st), 'subject').plural) return null;
  const who = K.obj(e.affects as ObjRef, st, 'subject'); // the object the sentence names ("it" after "if ~ is an enchantment"), by the usual rules (review)
  const article = /^(8|11|18)/.test(String(pt.power)) ? 'an' : 'a';
  return { clauses: [plain(`${who.text} becomes ${article} ${pt.power}/${pt.toughness} ${sub.join(' ')} creature with protection from each of that spell's colors`, { standalone: true })], consumed: 1 };
}

function youMayHaveSelfBecomeColors(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'may' || s.guard !== undefined || s.as !== undefined || !same(s.who, { ref: 'you' }) || Object.keys(s).length !== 3 || s.do.length !== 2) return null;
  const want = [
    { op: 'chooseValue', who: { ref: 'you' }, what: 'color', min: 1, max: 5, as: 'chosenColors', link: 'chosenColors' },
    { op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: { ref: 'self' }, mods: [{ layer: 5, colors: { chosen: 'chosenColors' } }] }] },
  ];
  if (!same(s.do, want)) return null;
  if (list.slice(i + 1).some((x) => JSON.stringify(x).includes('"chosenColors"'))) return null;
  void st;
  return { clauses: [plain('you may have ~ become the color or colors of your choice', { standalone: true })], consumed: 1 };
}

/** The folds of edh-h-9 (render/fold.ts#foldAt). */
export function foldEdhH9(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachBasePtGainBecome(list, i, st) ?? exileCardAndItsName(list, i, st) ?? discardsUnlessPutsOnTop(list, i, st) ?? becomesCreatureProtectionFromSpellColors(list, i, st) ?? youMayHaveSelfBecomeColors(list, i, st);
}
