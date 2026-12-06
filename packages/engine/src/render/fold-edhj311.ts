/**
 * edh-j-311 (Commander group B/D, part 18 round 1): the folds of its templates (parser/templates/zz-cloud/edh-j-311.json), called from render/fold.ts#foldAt. Each applies
 * only when every part is exactly what the idiom says.
 *
 * `mayCastMilledFromEachPlayer` (CR 608.2c, 608.2d, 101.4, 701.17a, 601.2, 118.9; The Ur-Sphinx, eff.edhj311.forEachPlayer.mayCastMilled.free): "for each player, you may cast a card that
 * player milled this way without paying its mana cost": for each player in turn order you choose none or one of the cards that player milled (still in their graveyard), then cast the
 * chosen cards without paying their mana costs.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function mayCastMilledFromEachPlayer(list: EffectStep[], i: number): Folded | null {
  const c = list[i];
  const k = list[i + 1];
  if (c?.op !== 'chooseObjects' || k?.op !== 'cast' || c.guard !== undefined || k.guard !== undefined || c.as === undefined) return null;
  const milled = { ref: 'bound', name: c.from.ref === 'each' && 'filter' in c.from ? ((c.from.filter as { is?: { name?: string } }).is?.name ?? '') : '' };
  const { from: _from, ...rest } = c;
  void _from;
  if (!same(rest, { op: 'chooseObjects', who: { ref: 'you' }, min: 0, max: 1, perPlayer: { ref: 'each', who: 'player' }, as: c.as })) return null;
  if (!same(c.from, { ref: 'each', filter: { is: milled, zone: 'graveyard', isCard: true, owner: { ref: 'iterating' } } })) return null;
  if (milled.name === '') return null;
  if (!same(k, { op: 'cast', who: { ref: 'you' }, what: { ref: 'bound', name: c.as }, free: true })) return null;
  return { clauses: [plain('for each player, you may cast a card that player milled this way without paying its mana cost', { standalone: true })], consumed: 2 };
}

/**
 * `returnAnyNumberAttachedToYourCreatures` (CR 303.4f, 303.4g, 608.2c, 400.7; Storm Herald, eff.edhj311.return.anyNumber.graveyard.bf.attachedToYourCreatures): "return any number of Aura cards
 * from your graveyard to the battlefield attached to creatures you control": you choose any number of the cards, and each enters attached to a creature you control it could enchant.
 */
function returnAnyNumberAttachedToYourCreatures(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const c = list[i];
  const m = list[i + 1];
  if (c?.op !== 'chooseObjects' || m?.op !== 'move' || c.guard !== undefined || m.guard !== undefined || c.as === undefined || m.as !== undefined || m.link !== undefined) return null;
  if (c.from.ref !== 'each' || !('filter' in c.from)) return null;
  const f = c.from.filter as { anyOf?: Record<string, unknown>[] } & Record<string, unknown>;
  if (f.anyOf?.length !== 1 || !same({ ...f, anyOf: undefined }, { anyOf: undefined, zone: 'graveyard', owner: 'you', isCard: true })) return null;
  if (!same({ ...c, from: undefined }, { op: 'chooseObjects', who: { ref: 'you' }, from: undefined, min: 0, max: 'any', as: c.as })) return null;
  if (!same(m, { op: 'move', what: { ref: 'bound', name: c.as }, to: { zone: 'battlefield', controller: { ref: 'you' }, enchantOnly: { types: ['Creature'], controller: 'you' } } })) return null;
  const noun = K.np(f.anyOf[0] as never, st, { det: 'none', noZone: true });
  st.info.set(`b:${c.as}`, { nouns: K.nounsOf(f.anyOf[0] as never), plural: true, thisWay: 'chosen this way' }); // the cards are the group "them" / "those Auras" name
  return { clauses: [plain(`return any number of ${noun} cards from your graveyard to the battlefield attached to creatures you control`, { standalone: true })], consumed: 2 };
}

export function foldEdhJ311(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return mayCastMilledFromEachPlayer(list, i) ?? returnAnyNumberAttachedToYourCreatures(list, i, st);
}
