/**
 * edh-j-386: the folds of its templates (parser/templates/zz-cloud/edh-j-386.json), called from render/fold.ts#foldAtPlain. Each applies only when every part is exactly what the idiom
 * says. A new fold file never imports a value from render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { K } from './kernel';
import { formatManaCost } from '../types/mana';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/**
 * `payAnyEnergyShuffleExileThatManyPlayOneFree` (CR 107.14, 118.12, 608.2c-d, 701.24a, 406.1, 118.9, 305.1; Vault 112: Sadistic Simulation, eff.edhj386.payAnyEnergy.shuffleExileThatMany.playOneFree):
 * "Pay any amount of {E}. If you paid one or more {E} this way, shuffle your library, then exile that many cards from the top. You may play one of those cards without paying its mana cost.":
 * the payment of any amount (none is allowed), and only if some energy was paid: the shuffle, that many cards exiled from the top, and the choice of at most one of them, played free.
 */
function payAnyEnergyShuffleExileThatManyPlayOneFree(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const you = { ref: 'you' };
  const shape = {
    op: 'pay', who: you, cost: { other: [{ kind: 'payEnergy', amount: 1 }] }, anyAmount: true, as: 'vaultPaid',
    then: [
      { op: 'shuffle', who: you },
      { op: 'move', what: { ref: 'topCards', player: you, count: { q: 'resultCount', step: 'vaultPaid' } }, to: { zone: 'exile' }, as: 'vaultExiled' },
      { op: 'chooseObjects', who: you, from: { ref: 'each', filter: { is: { ref: 'bound', name: 'vaultExiled' }, zone: 'exile' } }, min: 0, max: 1, as: 'vaultPick' },
      { op: 'cast', who: you, what: { ref: 'bound', name: 'vaultPick' }, free: true, play: true },
    ],
  };
  if (!same(list[i], shape)) return null;
  return { clauses: [plain('pay any amount of {e}. if you paid one or more {e} this way, shuffle your library, then exile that many cards from the top. you may play one of those cards without paying its mana cost', { standalone: true })], consumed: 1 };
}

/**
 * `castAddCostExileInsteadPump` (CR 601.2b, 601.2f, 118.8, 614.1a, 202.3; Ogre Battlecaster, eff.edhj386.mayCast.obj.byPayingMana.inAddition.exileInstead.pumpByManaValue): "You may cast target
 * instant or sorcery card from your graveyard by paying {R}{R} in addition to its other costs. If that spell would be put into a graveyard, exile it instead. When you cast that spell, this
 * creature gets +X/+0 until end of turn, where X is that spell's mana value.": the optional cast with an extra cost of mana, the spell exiled in place of a graveyard, and this creature's
 * pump by the mana value of the spell cast (applied as the cast is made; nothing can happen between the cast and the pump trigger's resolution).
 */
function castAddCostExileInsteadPump(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'cast' || b?.op !== 'effect') return null;
  if (!same(a.who, { ref: 'you' }) || a.optional !== true || a.as !== 'ogreSpell' || a.free !== undefined || a.costChange !== undefined || a.play !== undefined || a.what.ref !== 'target') return null;
  if (!same(a.graveyardInstead, { to: { zone: 'exile' } })) return null;
  const add = a.addCost;
  if (add === undefined || Object.keys(add).some((k) => k !== 'mana') || add.mana === undefined || add.mana.length === 0) return null;
  const pump = { op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'continuous', affects: { ref: 'self' }, mods: [{ layer: '7c', power: { q: 'stat', stat: 'manaValue', of: { ref: 'bound', name: 'ogreSpell' } }, toughness: 0 }] }] };
  if (!same(b, pump)) return null;
  const spec = st.specs.get(String((a.what as { id?: unknown }).id));
  if (spec === undefined) return null;
  return { clauses: [plain(`you may cast ${K.specPhrase(spec, st)} by paying ${formatManaCost(add.mana)} in addition to its other costs. if that spell would be put into a graveyard, exile it instead. when you cast that spell, ~ gets +x/+0 until end of turn, where x is that spell's mana value`, { standalone: true })], consumed: 2 };
}

/** The folds of edh-j-386 (render/fold.ts#foldAtPlain). */
export function foldEdhJ386(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return payAnyEnergyShuffleExileThatManyPlayOneFree(list, i, st) ?? castAddCostExileInsteadPump(list, i, st);
}
