/**
 * edh-b-24 (Commander group B, EDHREC ranks 10,001-30,000): the folds of its templates (parser/templates/zz-cloud/edh-b-24.json), called from render/fold.ts#foldAt. As every
 * fold, one applies only when every part is exactly what the idiom says. No value import of render/fold.ts (an import cycle).
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { cloneState, type RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const PAIRS: readonly (readonly [color: string, word: string, land: string, article: string])[] = [['W', 'white', 'Plains', 'a'], ['U', 'blue', 'Island', 'an'], ['B', 'black', 'Swamp', 'a'], ['R', 'red', 'Mountain', 'a'], ['G', 'green', 'Forest', 'a']];

/**
 * Dominaria's Judgment (CR 702.16a, 608.2c, 608.2h, 611.2c, 305.6; template eff.edhb24.grant.protectionFromEachColor.ifBasicLandType): "Until end of turn, creatures you control gain
 * protection from white if you control a Plains, from blue if you control an Island, from black if you control a Swamp, from red if you control a Mountain, and from green if you control a
 * Forest.": the five steps the template builds, exactly: for each color in that order, "if you control a land of its basic land type, the same group gains protection from that color
 * until end of turn".
 */
function protectionIfBasicLandTypes(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const first = list[i];
  if (first?.op !== 'if') return null;
  const fx = (first.then?.[0] as { op?: string; effects?: { affects?: ObjRef }[] } | undefined);
  const affects = fx?.op === 'effect' ? fx.effects?.[0]?.affects : undefined;
  if (affects === undefined || affects.ref !== 'each' || !('filter' in affects) || affects.filter === undefined || Object.keys(affects).length !== 2) return null;
  for (let k = 0; k < PAIRS.length; k++) {
    const [color, word, land] = PAIRS[k]!;
    const want = { op: 'if', cond: { cond: 'exists', of: { ref: 'each', filter: { subtypes: [land], controller: 'you' } } }, then: [{ op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'continuous', affects, mods: [{ layer: 6, add: [{ kind: 'keyword', keyword: 'protection', quality: `color:${color}`, text: `protection from ${word}` }] }] }] }] };
    if (!same(list[i + k], want)) return null;
  }
  const group = K.np(affects.filter, st, { det: 'none', plural: true });
  const parts = PAIRS.map(([, word, land, article]) => `from ${word} if you control ${article} ${land}`);
  return { clauses: [plain(`until end of turn, ${group} gain protection ${parts.slice(0, 4).join(', ')}, and ${parts[4]!}`)], consumed: 5 };
}

const MORPH_KEYWORDS = ['morph', 'megamorph'];

/**
 * Dermoplasm (CR 608.2d, 110.2a, 702.37a; template eff.edhb24.put.morphCard.fromHand.faceUp): "you may put a creature card with a morph ability from your hand onto the battlefield face
 * up": the choice of up to one card of a description with a morph ability in your hand and its move onto the battlefield under your control, exactly. The same choice and move without the morph ability are rendered first for what they record (the card put, for a
 * later "If you do"); the words are this idiom's own.
 */
function putMorphCardFaceUp(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'chooseObjects' || b?.op !== 'move') return null;
  const from = a.from as { ref?: string; filter?: Record<string, unknown> };
  const f = from.ref === 'each' ? from.filter : undefined;
  if (f === undefined || !same(f['keyword'], MORPH_KEYWORDS) || f['zone'] !== 'hand' || f['owner'] !== 'you' || f['isCard'] !== true) return null;
  if (!same({ ...a, from: undefined }, { op: 'chooseObjects', who: { ref: 'you' }, min: 0, max: 1, as: a.as }) || typeof a.as !== 'string') return null;
  // (the move may be named for a later "If you do": `as`, parser/lower)
  if (!same({ ...b, as: undefined }, { op: 'move', what: { ref: 'bound', name: a.as }, to: { zone: 'battlefield', controller: { ref: 'you' } } })) return null;
  const { keyword: _keyword, ...rest } = f;
  // the standard rendering of the same two steps, for what it records (the card put, named by a later "If you do"); its words are not used
  K.steps([{ ...a, from: { ref: 'each', filter: rest } } as EffectStep, b], st);
  const card = K.np(rest as never, cloneState(st), { det: 'a', noZone: true });
  if (!/ card$/.test(card)) return null;
  return { clauses: [plain(`you may put ${card} with a morph ability from your hand onto the battlefield face up`)], consumed: 2 };
}

/** The folds of edh-b-24 (render/fold.ts#foldAt). */
export function foldEdhB24(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return protectionIfBasicLandTypes(list, i, st) ?? putMorphCardFaceUp(list, i, st);
}
