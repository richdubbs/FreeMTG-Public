/**
 * edh-j-390: the folds of its templates (parser/templates/zz-cloud/edh-j-390.json), called from render/fold.ts#foldAtPlain. Each applies only when every part is exactly what the idiom says.
 * A new fold file never imports a value from render/fold.ts (an import cycle).
 *
 * `searchLibraryGraveyardOpponentChooses` (CR 701.23a, 701.20a, 201.2, 202.3, 608.2d, 701.24a; Ecological Appreciation, eff.edhj390.searchLibraryGraveyard.differentNames.opponentChooses.shuffleRestBattlefield):
 * "Search your library and graveyard for up to four creature cards with different names that each have mana value X or less and reveal them. An opponent chooses two of those cards. Shuffle
 * the chosen cards into your library and put the rest onto the battlefield."
 */
import type { EffectStep, ObjectFilter } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { numWord } from './text';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

const FOUND = { ref: 'bound', name: 'found' };
const CHOSEN = { ref: 'bound', name: 'chosen' };

function searchLibraryGraveyardOpponentChooses(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [s, c, rest, mv, sh] = [list[i], list[i + 1], list[i + 2], list[i + 3], list[i + 4]];
  if (s?.op !== 'search' || c?.op !== 'chooseObjects' || rest?.op !== 'move' || mv?.op !== 'move' || sh?.op !== 'shuffle') return null;
  if ([s, c, rest, mv, sh].some((x) => x.guard !== undefined)) return null;
  if (!same(s.who, { ref: 'you' }) || s.zone !== 'library' || !same(s.alsoZones, ['graveyard']) || s.allZones !== true || s.differentNames !== true || s.reveal !== true || s.as !== 'found' || typeof s.max !== 'number') return null;
  if (Object.keys(s).some((k) => !['op', 'who', 'zone', 'alsoZones', 'allZones', 'filter', 'max', 'differentNames', 'reveal', 'as'].includes(k))) return null;
  const { manaValue, ...described } = s.filter as ObjectFilter;
  if (!same(manaValue, { op: '<=', value: { q: 'X' } })) return null;
  if (!same(c.who, { ref: 'anOpponent' }) || !same(c.from, { ref: 'each', filter: { is: FOUND, zone: ['library', 'graveyard'] } }) || typeof c.min !== 'number' || c.min !== c.max || c.as !== 'chosen') return null;
  if (Object.keys(c).some((k) => !['op', 'who', 'from', 'min', 'max', 'as'].includes(k))) return null;
  if (!same(rest.what, { ref: 'each', filter: { is: FOUND, not: { is: CHOSEN }, zone: ['library', 'graveyard'] } }) || !same(rest.to, { zone: 'battlefield', controller: { ref: 'you' } }) || rest.as !== undefined) return null;
  if (!same(mv.what, CHOSEN) || !same(mv.to, { zone: 'library', owner: { ref: 'you' } }) || mv.as !== 'shuffled' || !same(sh.who, { ref: 'you' })) return null;
  const cards = K.np(described as ObjectFilter, st, { det: 'none', plural: true, noZone: true, head: 'card' });
  const text = [
    `search your library and graveyard for up to ${numWord(s.max)} ${cards} with different names that each have mana value x or less and reveal them`,
    `an opponent chooses ${numWord(c.min)} of those cards`,
    'shuffle the chosen cards into your library and put the rest onto the battlefield',
  ];
  return { clauses: text.map((t) => plain(t, { standalone: true })), consumed: 5 };
}

/**
 * `mayHaveTargetPlayerCopyToken` (CR 115.1, 707.2, 111.2, 608.2c, 102.3; Lucy MacLean, Positively Armed, eff.edhj390.mayHaveTargetPlayerOtherThanItsController.copyToken.thenDrawIfOpponent):
 * "you may have target player other than its controller create a token that's a copy of it, then you draw a card if an opponent created a token this way."
 */
function mayHaveTargetPlayerCopyToken(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i];
  if (m?.op !== 'may' || m.guard !== undefined || !same(m.who, { ref: 'you' }) || m.as !== 'once' || m.do.length !== 2) return null;
  if (Object.keys(m).some((k) => !['op', 'who', 'do', 'as'].includes(k))) return null;
  const [c, d] = [m.do[0]!, m.do[1]!];
  if (c.op !== 'copy' || d.op !== 'if' || c.guard !== undefined || d.guard !== undefined) return null;
  if (!same(c.what, { ref: 'event', role: 'subject' }) || c.result !== 'token' || c.who === undefined || (c.who as { ref?: string }).ref !== 'target') return null;
  if (Object.keys(c).some((k) => !['op', 'what', 'result', 'who'].includes(k))) return null;
  const id = (c.who as { id: string }).id;
  if (!same(d.cond, { cond: 'playerIs', who: { ref: 'target', id }, is: 'opponent' }) || d.else !== undefined || !same(d.then, [{ op: 'draw', who: { ref: 'you' }, count: 1 }])) return null;
  const spec = st.specs.get(id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1 || !same(spec.players, { who: 'any', otherThan: { ref: 'controllerOf', object: { ref: 'event', role: 'subject' } } })) return null;
  const who = K.specPhrase(spec, st);
  if (who !== 'target player other than its controller') return null;
  return { clauses: [plain(`you may have ${who} create a token that's a copy of it, then you draw a card if an opponent created a token this way`, { standalone: true })], consumed: 1 };
}

export function foldEdhJ390(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return searchLibraryGraveyardOpponentChooses(list, i, st) ?? mayHaveTargetPlayerCopyToken(list, i, st);
}
