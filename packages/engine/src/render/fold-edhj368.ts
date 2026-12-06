/**
 * edh-j-368: the folds of its templates (parser/templates/zz-cloud/edh-j-368.json), called from render/fold.ts#foldAt. A new fold-*.ts never imports a value from fold.ts.
 *
 * `revealUpToFromHand` (CR 701.20a, 402.3, 608.2d; Vault 21: House Gambit): "Reveal up to five nonland cards from your hand.": your choice of up to that many cards of a description in
 * your hand (none included) and their reveal; the reveal is named, so a later "another card revealed this way" reads it. Only that exact shape.
 *
 * `drainDefendingMana` (CR 605.3b, 106.4, 506.4, 510.1, 603.7; Pygmy Hippo): the controller may have the defending player activate a mana ability of each land they control and lose all unspent mana; if they do, the
 * source assigns no combat damage this turn and at the beginning of the controller's next main phase this turn the controller adds that many {C}. Only that exact shape, for the defending player.
 *
 * `tokenPerSharedManaValue` (CR 608.2c, 202.3, 111.1, 701.20a): "For each of those cards that has the same mana value as another card revealed this way, create a Treasure token.": one token
 * for each card of the group just revealed whose mana value another card of the group has too. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { bind } from './steps-util';
import { tokenText } from './steps-zones';
import { alt, numWord } from './text';

const sorted = (v: unknown): unknown => (Array.isArray(v) ? v.map(sorted) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

function revealUpToFromHand(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'chooseObjects' || b?.op !== 'reveal' || a.as === undefined || b.as === undefined) return null;
  if (a.guard !== undefined || a.random !== undefined || a.distinct !== undefined || a.groupLimit !== undefined || a.perPlayer !== undefined || a.startingWith !== undefined) return null;
  if (!same(a.who, { ref: 'you' }) || a.min !== 0 || typeof a.max !== 'number' || a.max < 2 || a.from.ref !== 'each' || !('filter' in a.from)) return null;
  const f = a.from.filter;
  if (f.zone !== 'hand' || f.owner !== 'you' || f.anyOf?.length !== 1 || Object.keys(f).some((k) => k !== 'zone' && k !== 'owner' && k !== 'anyOf')) return null;
  if (b.guard !== undefined || b.to !== undefined || b.anyNumber !== undefined || !same(b.who, { ref: 'you' }) || !same(b.what, { ref: 'bound', name: a.as }) || Object.keys(b).some((k) => !['op', 'who', 'what', 'as'].includes(k))) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"name":"${a.as}"`))) return null; // only the reveal's own name is read afterwards
  const cards = K.np({ ...f.anyOf[0]!, zone: 'hand' }, st, { det: 'none', plural: true, noZone: true });
  st.info.set(`r:${b.as}`, { nouns: ['card'], plural: true, thisWay: 'revealed this way' });
  bind(st, b.as, { nouns: ['card'], plural: true, hand: true });
  return { clauses: [plain(`reveal up to ${numWord(a.max)} ${cards} from your hand`, { standalone: true })], consumed: 2 };
}

function tokenPerSharedManaValue(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const c = list[i];
  if (c?.op !== 'createToken' || c.guard !== undefined || c.count === undefined || typeof c.count !== 'object') return null;
  const q = c.count as { q?: string; of?: { filter?: { is?: { name?: string } } } };
  const name = q.of?.filter?.is?.name;
  if (typeof name !== 'string') return null;
  const rev = { ref: 'bound', name };
  const exact = { op: 'createToken', who: { ref: 'you' }, count: { q: 'count', of: { ref: 'each', filter: { is: rev, sharesWith: { with: rev, quality: 'manaValue', other: true }, zone: 'hand', owner: { ref: 'you' } } } }, token: c.token };
  if (!same(c, exact)) return null;
  if (st.info.get(`r:${name}`) === undefined) return null;
  return { clauses: [plain(`for each of those cards that has the same mana value as another card revealed this way, create ${tokenText(c.token, 1, false, st)}`, { standalone: true })], consumed: 1 };
}

function drainDefendingMana(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const [m, f] = [list[i], list[i + 1]];
  const defending = { ref: 'defending' };
  const you = { ref: 'you' };
  const mayExact = { op: 'may', who: you, do: [{ op: 'activateManaAbilities', who: defending, of: { types: ['Land'] } }, { op: 'emptyManaPool', who: defending, as: 'lostMana' }] };
  if (m?.op !== 'may' || f?.op !== 'if') return null;
  if (!same(stripNames(m), mayExact)) return null;
  if (typeof m.as !== 'string' || !same(f.cond, { cond: 'did', step: m.as })) return null;
  const then = [{ op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'rule', rule: 'assignsNoCombatDamage', of: { is: { ref: 'self' } } }] },
    { op: 'let', name: 'delayedMana', value: { q: 'resultCount', step: 'lostMana' } },
    { op: 'delay', when: { at: 'step', step: 'main1', whose: 'you', next: true, anyMain: true }, duration: { d: 'endOfTurn' }, once: true, do: [{ op: 'addMana', who: you, dynamic: { kind: 'ofType', type: 'C', count: { q: 'var', name: 'delayedMana' } } }] }];
  if (!same(stripNames(f.then), then) || (f as { else?: unknown }).else !== undefined) return null;
  return { clauses: [plain('you may have defending player activate a mana ability of each land they control and lose all unspent mana', { standalone: true }),
    plain(`if you do, ~ assigns no combat damage this turn and at the beginning of your next main phase this turn, you add an amount of {C} equal to the amount of mana ${alt('that player', 'the defending player')} lost this way`, { standalone: true })], consumed: 2 };
}

/** The steps without their bookkeeping (`as` of the may step is read by the caller; `sentence`/`span` are display data). */
function stripNames(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(stripNames);
  if (v !== null && typeof v === 'object') {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) if (k !== 'sentence' && k !== 'span' && !(k === 'as' && x === 'did')) o[k] = stripNames(x);
    return o;
  }
  return v;
}

export function foldEdhJ368(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return revealUpToFromHand(list, i, st) ?? tokenPerSharedManaValue(list, i, st) ?? drainDefendingMana(list, i, st);
}
