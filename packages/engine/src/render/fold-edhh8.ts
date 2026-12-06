/**
 * edh-h-8 (group F, round edh-h-8): the folds of its templates (parser/templates/zz-cloud/edh-h-8.json), called from render/fold.ts#foldAtPlain. Each applies only when every
 * part is exactly what the idiom says. A new fold file never imports a value from render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/**
 * `exileIfGodSearchSameName` (CR 608.2c, 608.2h, 400.7, 701.23a; Deicide, eff.edhh8.exile.ifExiledCardIsGod.searchSameName.exile): "Exile target enchantment. If the exiled card is a
 * God card, search its controller's graveyard, hand, and library for any number of cards with the same name as that card and exile them. Then that player shuffles.": the question
 * is asked of the card in exile (a token is no card), the name is that card's, the player is the controller of the permanent as it last existed.
 */
function exileIfGodSearchSameName(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'move' || a.what.ref !== 'target') return null;
  const o = a.what;
  const card = { ref: 'bound', name: 'deicided' };
  const ctl = { ref: 'controllerOf', object: o };
  const shape = [
    { op: 'move', what: o, to: { zone: 'exile' }, as: 'deicided' },
    { op: 'if', cond: { cond: 'exists', of: { ref: 'each', filter: { is: card, zone: 'exile', subtypes: ['God'], isCard: true } } }, then: [
      { op: 'search', who: { ref: 'you' }, owner: ctl, zone: 'graveyard', alsoZones: ['hand', 'library'], allZones: true, filter: { sharesWith: { with: card, quality: 'name', asNow: true } }, min: 0, max: 'any', as: 'deicidedMore' },
      { op: 'move', what: { ref: 'bound', name: 'deicidedMore' }, to: { zone: 'exile' } },
    ] },
    { op: 'shuffle', who: ctl },
  ];
  if (!same(list.slice(i, i + 3), shape)) return null;
  return { clauses: [
    plain(`exile ${K.obj(o, st, 'object').text}`, { standalone: true }),
    plain("if the exiled card is a god card, search its controller's graveyard, hand, and library for any number of cards with the same name as that card and exile them", { standalone: true }),
    plain('then that player shuffles', { standalone: true }),
  ], consumed: 3 };
}

/**
 * `revealBottomIfNamedSelf` (CR 701.20a, 608.2c, 201.2; Stomping Slabs, eff.edhh8.revealTop.bottom.ifNamedSelfRevealed.damage): "Reveal the top seven cards of your library, then put
 * those cards on the bottom of your library in any order. If a card named ~ was revealed this way, ~ deals 7 damage to any target.": the question is asked of the cards revealed, as
 * they were revealed. The JSON asks it before the cards go to the bottom (a card in a library is not found again once it has moved there, CR 400.7); the cards go to the bottom
 * either way and the damage is dealt after that, so the order of what happens is the card's.
 */
function revealBottomIfNamedSelf(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const c = list[i + 1];
  if (a?.op !== 'reveal' || c?.op !== 'if' || c.then.length !== 2 || c.then[1]!.op !== 'damage') return null;
  const n = (a.what as { count?: unknown }).count;
  if (typeof n !== 'number' || n < 2) return null;
  const dmg = c.then[1]!;
  const bottom = { op: 'move', what: { ref: 'bound', name: 'slabs' }, to: { zone: 'library', position: 'bottom', order: 'chosen' } };
  const shape = [
    { op: 'reveal', who: { ref: 'you' }, what: { ref: 'topCards', player: { ref: 'you' }, count: n }, as: 'slabs' },
    { op: 'if', cond: { cond: 'exists', of: { ref: 'bound', name: 'slabs', which: { sharesWith: { with: { ref: 'self' }, quality: 'name' } } } }, then: [bottom, dmg], else: [bottom] },
  ];
  if (!same(list.slice(i, i + 2), shape) || !same(dmg.source, { ref: 'self' })) return null;
  const top = K.steps([{ op: 'reveal', who: { ref: 'you' }, what: { ref: 'topCards', player: { ref: 'you' }, count: n } } as EffectStep], st, { actor: undefined });
  return { clauses: [
    plain(`${top}, then put those cards on the bottom of your library in any order`, { standalone: true }),
    plain(`if a card named ~ was revealed this way, ${K.steps([dmg], st, { actor: undefined })}`, { standalone: true }),
  ], consumed: 2 };
}

export function foldEdhH8(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return exileIfGodSearchSameName(list, i, st) ?? revealBottomIfNamedSelf(list, i, st);
}
