/**
 * edh-j-310: the folds of its templates (parser/templates/zz-cloud/edh-j-310.json), called from render/fold.ts#foldAtPlain. Each applies only when every part is exactly what the idiom says.
 * A new fold file never imports a value from render/fold.ts (an import cycle).
 *
 * `eachRevealsCreatureTokenCopies` (CR 701.20a, 707.2, 608.2c, 400.7; Haunting Imitation, eff.edhj310.eachReveals.creatureTokenCopies.else.returnSelf): "Each player reveals the top card of
 * their library. For each creature card revealed this way, create a token that's a copy of that card, except it's ${power}/${toughness}, it's a Spirit in addition to its other types, and it has flying. If
 * no creature cards were revealed this way, return ~ to its owner's hand.": one token for each revealed creature card; the spell returns when no creature card was revealed.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

const SHOWN = { ref: 'bound', name: 'shown' };
const CREATURES = { ref: 'each', filter: { is: SHOWN, types: ['Creature'], zone: 'library' } };
const shape = (power: unknown, toughness: unknown): unknown[] => [
  { op: 'reveal', who: { ref: 'each', who: 'player' }, what: { ref: 'topCards', player: { ref: 'each', who: 'player' }, count: 1 }, as: 'shown' },
  { op: 'forEach', over: CREATURES, as: 'each', do: [{ op: 'copy', what: { ref: 'bound', name: 'each' }, result: 'token', who: { ref: 'you' }, except: [{ layer: '7b', power, toughness }, { layer: 4, subtypes: { add: ['Spirit'] } }, { layer: 6, add: [{ kind: 'keyword', keyword: 'flying', text: 'flying' }] }] }] },
  { op: 'if', cond: { cond: 'not', of: { cond: 'exists', of: CREATURES } }, then: [{ op: 'move', what: { ref: 'self' }, to: { zone: 'hand' } }] },
];

/**
 * `searchLibraryGraveyardOutside` (CR 701.23a-b, 400.11b, 701.20a; Invasion of Arcavios, eff.edhj310.search.libraryGraveyardOutside.reveal.hand): "search your library, graveyard, and/or
 * outside the game for an instant or sorcery card you own, reveal it, and put it into your hand."
 */
function searchLibraryGraveyardOutside(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [s, m] = [list[i], list[i + 1]];
  if (s?.op !== 'search' || m?.op !== 'move' || s.guard !== undefined || m.guard !== undefined) return null;
  if (!same(s.who, { ref: 'you' }) || s.zone !== 'library' || !same(s.alsoZones, ['graveyard']) || s.alsoOutside !== true || s.max !== 1 || s.reveal !== true || s.as === undefined) return null;
  if (Object.keys(s).some((k) => !['op', 'who', 'zone', 'alsoZones', 'alsoOutside', 'filter', 'max', 'as', 'reveal'].includes(k))) return null;
  if (!same(m.what, { ref: 'bound', name: s.as }) || !same(m.to, { zone: 'hand' }) || m.as !== undefined) return null;
  const card = K.np(s.filter, st, { det: 'a', head: 'card' });
  return { clauses: [plain(`search your library, graveyard, and/or outside the game for ${card} you own, reveal it, and put it into your hand`, { standalone: true })], consumed: 2 };
}

export function foldEdhJ310(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const searched = searchLibraryGraveyardOutside(list, i, st);
  if (searched !== null) return searched;
  const copy = (list[i + 1] as { do?: { except?: { power?: unknown; toughness?: unknown }[] }[] } | undefined)?.do?.[0]?.except?.[0];
  const power = copy?.power;
  const toughness = copy?.toughness;
  if (typeof power !== 'number' || typeof toughness !== 'number' || !Number.isInteger(power) || !Number.isInteger(toughness) || power < 0 || toughness < 1) return null;
  if (!same(list.slice(i, i + 3), shape(power, toughness))) return null;
  return {
    clauses: [
      plain('each player reveals the top card of their library', { standalone: true }),
      plain(`for each creature card revealed this way, create a token that's a copy of that card, except it's ${power}/${toughness}, it's a Spirit in addition to its other types, and it has flying`, { standalone: true }),
      plain("if no creature cards were revealed this way, return ~ to its owner's hand", { standalone: true }),
    ],
    consumed: 3,
  };
}
