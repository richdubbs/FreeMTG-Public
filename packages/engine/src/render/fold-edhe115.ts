/**
 * edh-e-115 (Commander group E, copy-then-cast group, code edhe115): the folds of its templates (parser/templates/zz-cloud/edh-e-115.json), called from render/fold.ts#foldAt.
 *
 * `revealThenMayCopyCardInIt` (CR 701.20a, 707.12, 608.2c; Reversal of Fortune): "Target opponent reveals their hand. You may copy an instant or sorcery card in it. If you do, you may cast the
 * copy without paying its mana cost." The reveal of a hand, then the `cast` of a copy (`copyIn: 'exile'`) of at most one card of that hand, free. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function revealThenMayCopyCardInIt(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [rev, cast] = [list[i], list[i + 1]];
  if (rev?.op !== 'reveal' || rev.guard !== undefined || rev.as !== undefined || rev.what.ref !== 'each' || rev.to !== undefined || rev.anyNumber !== undefined) return null;
  if (cast?.op !== 'cast' || cast.guard !== undefined || cast.as !== undefined || cast.free !== true || cast.optional !== true || cast.copyIn !== 'exile' || cast.copyOrigin !== 'theirHand' || !same(cast.who, { ref: 'you' }) || !same(cast.select, { max: 1 })) return null;
  if (cast.costChange !== undefined || cast.count !== undefined || cast.from !== undefined || cast.transformed !== undefined || cast.play !== undefined || cast.maxManaValue !== undefined || cast.exactManaValue !== undefined) return null;
  const w = cast.what as any;
  const f = w?.filter;
  if (w?.ref !== 'each' || f === undefined || Object.keys(f).sort().join() !== 'anyOf,isCard,owner,zone' || f.zone !== 'hand' || f.isCard !== true || !same(f.owner, (rev.what as any).filter?.owner) || !same(f.owner, rev.who)) return null;
  if (!Array.isArray(f.anyOf) || f.anyOf.length !== 1) return null;
  const head = K.steps([rev], st);
  const what = K.np({ ...f.anyOf[0], zone: 'hand' }, st, { det: 'a', noZone: true });
  return { clauses: [plain(`${head}. you may copy ${what} in it. if you do, you may cast the copy without paying its mana cost`, { standalone: true })], consumed: 2 };
}

/**
 * `exileNCardsAtRandomFromGraveyard` (CR 608.2d, 406.1, 701.13a; Capricious Hellraiser): "Exile three cards at random from your graveyard." Exactly N cards of your graveyard picked by the game
 * (no player chooses) and exiled together, the exile binding named `exiled` for the sentences after it ("from among them"). Only that exact shape.
 */
function exileNCardsAtRandomFromGraveyard(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [pick, mv] = [list[i], list[i + 1]];
  if (pick?.op !== 'chooseObjects' || pick.random !== true || pick.as !== 'chosen' || pick.guard !== undefined || typeof pick.min !== 'number' || pick.min < 2 || pick.max !== pick.min || !same(pick.who, { ref: 'you' })) return null;
  if (!same(pick.from, { ref: 'each', filter: { zone: 'graveyard', owner: 'you', isCard: true } })) return null;
  if (mv?.op !== 'move' || mv.guard !== undefined || mv.as !== 'exiledAtRandom' || !same(mv.what, { ref: 'bound', name: 'chosen' }) || !same(mv.to, { zone: 'exile' }) || mv.until !== undefined || mv.link !== undefined || mv.remember !== undefined) return null;
  void st;
  return { clauses: [plain(`exile ${numWord(pick.min)} cards at random from your graveyard`, { standalone: true })], consumed: 2 };
}

/**
 * `chooseFromAmongExiledAtRandomThenCopy` (CR 608.2d, 707.12, 608.2c; Capricious Hellraiser): "Choose a noncreature, nonland card from among them and copy it." after the cards exiled at random.
 * You choose one of the cards that sentence exiled (`exiledAtRandom`) matching the description, then copy it (the rider "You may cast the copy" follows). Only that exact shape.
 */
function chooseFromAmongExiledAtRandomThenCopy(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [pick, copy] = [list[i], list[i + 1]];
  if (pick?.op !== 'chooseObjects' || pick.random !== undefined || pick.as !== 'chosenCopy' || pick.guard !== undefined || pick.min !== 1 || pick.max !== 1 || !same(pick.who, { ref: 'you' })) return null;
  const from = pick.from as any;
  const f = from?.filter;
  if (from?.ref !== 'each' || f === undefined || Object.keys(f).sort().join() !== 'anyOf,is,zone' || f.zone !== 'exile' || !same(f.is, { ref: 'bound', name: 'exiledAtRandom' }) || !Array.isArray(f.anyOf) || f.anyOf.length !== 1) return null;
  if (copy?.op !== 'cast' || copy.guard !== undefined || copy.as !== undefined || copy.copyIn !== 'exile' || copy.optional !== true || copy.free !== true || !same(copy.who, { ref: 'you' }) || !same(copy.what, { ref: 'bound', name: 'chosenCopy' })) return null;
  if (copy.costChange !== undefined || copy.count !== undefined || copy.select !== undefined || copy.from !== undefined || copy.transformed !== undefined || copy.play !== undefined || copy.maxManaValue !== undefined || copy.exactManaValue !== undefined) return null;
  const what = K.np({ ...f.anyOf[0], zone: 'hand' }, st, { det: 'a', noZone: true });
  return { clauses: [plain(`choose ${what} from among them and copy it. you may cast the copy without paying its mana cost`, { standalone: true })], consumed: 2 };
}

export function foldEdhE115(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return revealThenMayCopyCardInIt(list, i, st) ?? exileNCardsAtRandomFromGraveyard(list, i, st) ?? chooseFromAmongExiledAtRandomThenCopy(list, i, st);
}
