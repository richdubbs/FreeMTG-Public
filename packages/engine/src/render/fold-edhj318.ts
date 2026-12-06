/**
 * edh-j-318: the fold of its template (parser/templates/zz-cloud/edh-j-318.json, eff.edhj318.hand.graveyard.choose.exile), called from render/fold.ts#foldAt. A new fold-*.ts never imports a
 * value from render/fold.ts.
 *
 * `chooseHandAndGraveyardExile` (CR 701.20a, 608.2c, 608.2d; Dreams of Steel and Oil): "Target opponent reveals their hand. You choose an artifact or creature card from it, then choose an
 * artifact or creature card from their graveyard. Exile the chosen cards.": the player reveals their hand, you choose one card of their hand and one card of their graveyard (each by its own
 * description) and exile both. Only that exact shape of four steps.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const onlyKeys = (s: object, keys: string[]): boolean => Object.keys(s).every((k) => keys.includes(k) || (s as Record<string, unknown>)[k] === undefined);
const CHOSEN_HAND = { ref: 'bound', name: 'chosenFromHand' };
const CHOSEN_GRAVE = { ref: 'bound', name: 'chosenFromGraveyard' };

function chooseHandAndGraveyardExile(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [r, a, b, m] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
  if (r?.op !== 'reveal' || a?.op !== 'chooseObjects' || b?.op !== 'chooseObjects' || m?.op !== 'move') return null;
  if (r.guard !== undefined || r.who.ref !== 'target' || r.as === undefined || !same(r.what, { ref: 'each', filter: { zone: 'hand', owner: r.who } }) || !onlyKeys(r, ['op', 'who', 'what', 'as'])) return null;
  for (const c of [a, b]) {
    if (c.guard !== undefined || !same(c.who, { ref: 'you' }) || c.min !== 1 || c.max !== 1 || c.random !== undefined || !onlyKeys(c, ['op', 'who', 'from', 'min', 'max', 'as'])) return null;
  }
  if (a.as !== 'chosenFromHand' || b.as !== 'chosenFromGraveyard') return null;
  if (a.from.ref !== 'each' || !('filter' in a.from) || !same(a.from.filter.is, { ref: 'bound', name: r.as }) || a.from.filter.zone !== 'any' || !onlyKeys(a.from.filter, ['anyOf', 'is', 'zone'])) return null;
  if (b.from.ref !== 'each' || !('filter' in b.from) || !same(b.from.filter.owner, r.who) || b.from.filter.zone !== 'graveyard' || !onlyKeys(b.from.filter, ['anyOf', 'zone', 'owner'])) return null;
  if (m.guard !== undefined || !same(m.what, { ref: 'union', of: [CHOSEN_HAND, CHOSEN_GRAVE] }) || !same(m.to, { zone: 'exile' }) || !onlyKeys(m, ['op', 'what', 'to'])) return null;
  if (list.slice(i + 4).some((x) => ['"chosenFromHand"', '"chosenFromGraveyard"', `"${r.as}"`].some((n) => JSON.stringify(x).includes(n)))) return null;
  const reveal = K.clause(r, st);
  const first = K.clause(a, st);
  const second = K.clause(b, st);
  return { clauses: [reveal, plain(`${first.sub}, then ${second.imp}`, { standalone: true }), plain('exile the chosen cards', { standalone: true })], consumed: 4 };
}

export function foldEdhJ318(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooseHandAndGraveyardExile(list, i, st);
}
