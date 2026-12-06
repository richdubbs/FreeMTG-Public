/**
 * edh-e-154 (Commander group E, concept groups graveyard / copy / tokens / dice-random / modes-counterspell): the folds of its templates and of the parse-right cards whose
 * steps the general renderer said differently, called from render/fold.ts#foldAt. Each applies only when every part is exactly what the idiom says, with no guard, name, duration
 * or link on any step it does not expect.
 *
 *   `chooseRandomCraftedThenCast`  "Choose an exiled card used to craft ~ at random. You may cast that card without paying its mana cost." (Cosmium Catalyst; CR 702.167c, 607.2a)
 *   `revealPutOneGainLifeRestGraveyard`  "Reveal the top three cards of your library and put one of them into your hand. You gain life equal to that card's mana value. Put all other cards revealed this way into your graveyard." (Reviving Vapors; CR 701.20a, 608.2c)
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const keysAre = (o: object, keys: string[]): boolean => Object.keys(o).filter((k) => (o as Record<string, unknown>)[k] !== undefined).sort().join(',') === [...keys].sort().join(',');
const mentions = (list: EffectStep[], from: number, name: string): boolean => list.slice(from).some((x) => JSON.stringify(x).includes(`"${name}"`));

/** The random choice among the cards the craft cost exiled and the optional free cast of the chosen card, as the two sentences Cosmium Catalyst prints. */
function chooseRandomCraftedThenCast(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, c] = [list[i], list[i + 1]];
  if (a?.op !== 'chooseObjects' || a.as === undefined || !keysAre(a, ['op', 'who', 'from', 'min', 'max', 'random', 'as'])) return null;
  if (!same(a.who, { ref: 'you' }) || !same(a.from, { ref: 'linked', link: 'craft' }) || a.min !== 1 || a.max !== 1 || a.random !== true) return null;
  if (c?.op !== 'cast' || !keysAre(c, ['op', 'who', 'what', 'free', 'optional']) || !same(c.who, { ref: 'you' }) || !same(c.what, { ref: 'bound', name: a.as }) || c.free !== true || c.optional !== true) return null;
  if (mentions(list, i + 2, a.as)) return null;
  const self = K.obj({ ref: 'self' }, st, 'object').text;
  return { clauses: [plain(`choose an exiled card used to craft ${self} at random. you may cast that card without paying its mana cost`, { standalone: true })], consumed: 2 };
}

/** The reveal of the top N cards of your library, your choice of one into your hand, the life gained equal to its mana value, and the rest into your graveyard. */
function revealPutOneGainLifeRestGraveyard(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [r, ch, mv, gl, rest] = [list[i], list[i + 1], list[i + 2], list[i + 3], list[i + 4]];
  if (r?.op !== 'reveal' || r.as === undefined || !keysAre(r, ['op', 'who', 'what', 'as']) || !same(r.who, { ref: 'you' })) return null;
  if (r.what.ref !== 'topCards' || !same(r.what.player, { ref: 'you' }) || typeof r.what.count !== 'number' || r.what.count < 2) return null;
  if (ch?.op !== 'chooseObjects' || ch.as === undefined || !keysAre(ch, ['op', 'who', 'from', 'min', 'max', 'as']) || !same(ch.who, { ref: 'you' }) || ch.min !== 1 || ch.max !== 1) return null;
  if (!same(ch.from, { ref: 'each', filter: { is: { ref: 'bound', name: r.as }, zone: 'library' } })) return null;
  if (mv?.op !== 'move' || !keysAre(mv, ['op', 'what', 'to']) || !same(mv.what, { ref: 'bound', name: ch.as }) || !same(mv.to, { zone: 'hand' })) return null;
  if (gl?.op !== 'gainLife' || !keysAre(gl, ['op', 'who', 'amount']) || !same(gl.who, { ref: 'you' }) || !same(gl.amount, { q: 'stat', stat: 'manaValue', of: { ref: 'bound', name: ch.as } })) return null;
  if (rest?.op !== 'move' || !keysAre(rest, ['op', 'what', 'to']) || !same(rest.to, { zone: 'graveyard' })) return null;
  if (!same(rest.what, { ref: 'each', filter: { is: { ref: 'bound', name: r.as }, not: { is: { ref: 'bound', name: ch.as } }, zone: 'library' } })) return null;
  if (mentions(list, i + 5, r.as) || mentions(list, i + 5, ch.as)) return null;
  const n = K.qty(r.what.count, st);
  return { clauses: [plain(`reveal the top ${n} cards of your library and put one of them into your hand. you gain life equal to that card's mana value. put all other cards revealed this way into your graveyard`, { standalone: true })], consumed: 5 };
}


type EffectOp = Extract<EffectStep, { op: 'effect' }>;
type Replace = EffectOp['effects'][number] & { s: 'replace' };

/**
 * `redirectNextCombatByItselfToYou` (CR 614.9, 615.7, 510.2, 611.2a; Goblin Psychopath, eff.edhe154.redirect.nextCombat.obj.toYou): "the next time it would deal combat damage this turn, it deals
 * that damage to you instead": the one shield on the combat damage the ability's own source would deal, redirected to you. Only that shape, with the source said "it".
 */
function redirectNextCombatByItselfToYou(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const e = list[i];
  if (e?.op !== 'effect' || !keysAre(e, ['op', 'duration', 'effects']) || e.effects.length !== 1) return null;
  const r = e.effects[0]! as Replace;
  if (r.s !== 'replace' || r.condition !== undefined || r.optional !== undefined || r.selfReplacement !== undefined) return null;
  if (!same(r.replaces, { ev: 'damage', combat: true, source: { is: { ref: 'self' } } }) || !same(r.body, { b: 'redirect', to: { ref: 'you' } }) || !same(r.shield, { uses: 1 })) return null;
  const dur = K.dur(e.duration, st);
  return { clauses: [plain(`the next time it would deal combat damage${dur ? ` ${dur}` : ''}, it deals that damage to you instead`, { standalone: true })], consumed: 1 };
}

/**
 * `rollAddManaValueOfChosenReturn` (CR 706.2, 706.3b, 115.1, 202.3; Song of Inspiration): "Choose up to two target permanent cards in your graveyard. Roll a d20 and add the total mana value of those
 * cards. 1-14 | Return those cards to your hand. 15+ | Return those cards to your hand. You gain life equal to their total mana value.": the one roll with the total mana value of the one target group
 * as its modifier and the two rows. Only that shape (the targets are announced by the first sentence, not inside the roll).
 */
function rollAddManaValueOfChosenReturn(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const r = list[i];
  if (r?.op !== 'rollDie' || !keysAre(r, ['op', 'who', 'sides', 'modifier', 'table']) || !same(r.who, { ref: 'you' }) || r.sides !== 20 || r.table === undefined || r.table.length !== 2) return null;
  const t = { ref: 'target', id: 't0' };
  const total = { q: 'stat', stat: 'manaValue', of: t, sum: true };
  if (!same(r.modifier, total)) return null;
  const spec = st.specs.get('t0');
  if (spec === undefined || spec.kind !== 'object' || spec.min !== 0 || spec.max !== 2 || list.length !== 1) return null;
  const targetText = K.specPhrase(spec, st);
  const back = { op: 'move', what: t, to: { zone: 'hand' } };
  const [a, b] = [r.table[0]!, r.table[1]!];
  if (!keysAre(a, ['min', 'max', 'do']) || !keysAre(b, ['min', 'max', 'do']) || a.min !== 1 || a.max !== 14 || b.min !== 15 || b.max < 20) return null;
  if (!same(a.do, [back]) || !same(b.do, [back, { op: 'gainLife', who: { ref: 'you' }, amount: total }])) return null;
  st.used.add('t0');
  const text = `choose ${targetText.toLowerCase()}. roll a d20 and add the total mana value of those cards. 1-14 | return those cards to your hand. 15+ | return those cards to your hand. you gain life equal to their total mana value`;
  return { clauses: [plain(text, { standalone: true })], consumed: 1 };
}

export function foldEdhE154(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooseRandomCraftedThenCast(list, i, st) ?? revealPutOneGainLifeRestGraveyard(list, i, st) ?? redirectNextCombatByItselfToYou(list, i, st) ?? rollAddManaValueOfChosenReturn(list, i, st);
}
