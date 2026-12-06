/**
 * Commander round edh-b-49: the folds of the steps its templates build (render/fold.ts#foldAt tries `foldEdhB49` among the other slices' own folds). A fold applies only when every
 * part is exactly what the idiom says. CR cites are from the Comprehensive Rules text of 2026-09-25.
 *
 * `bidding` (CR 608.2d, 101.4, 119.3; Illicit Auction, Mages' Contest, Pain's Reward; eff.edhb49.bid.*): a `bid` step, the loss of life equal to the high bid by the high bidder, and what
 * the card gives the high bidder: control of the target creature the bidding is for, the draw of cards, or (for you alone) the counter of the target spell whose controller bid against you.
 * The procedure's own sentences are the same on every card.
 */
import type { EffectStep, ObjectFilter, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const keysAre = (x: object, keys: readonly string[]): boolean => Object.keys(x).every((k) => keys.includes(k));
const BIDDER = { ref: 'bound', name: 'bidder' };
const RULES = 'in turn order, each player may top the high bid. the bidding ends if the high bid stands. the high bidder loses life equal to the high bid';

function bidding(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [b, l, x] = [list[i], list[i + 1], list[i + 2]];
  if (b?.op !== 'bid' || l?.op !== 'loseLife' || x === undefined) return null;
  if (!keysAre(b, ['op', 'who', 'start', 'as', 'amountAs']) || b.as !== 'bidder' || b.amountAs !== 'bid') return null;
  if (!same(l, { op: 'loseLife', who: BIDDER, amount: { q: 'var', name: 'bid' } })) return null;
  const say = (head: string, start: string, tail: string): Folded => ({ clauses: [plain(`${head}. you start the bidding with a bid of ${start}. ${RULES}${tail}`, { standalone: true })], consumed: 3 });
  const everyone = same(b.who, { ref: 'each', who: 'player' });
  // Pain's Reward: every player, an opening bid of your choice, the high bidder draws
  if (everyone && b.start === 'any' && x.op === 'draw' && keysAre(x, ['op', 'who', 'count']) && same(x.who, BIDDER) && typeof x.count === 'number' && x.count >= 1) {
    return say('each player may bid life', 'any number', ` and draws ${numWord(x.count)} ${x.count === 1 ? 'card' : 'cards'}`);
  }
  if (typeof b.start !== 'number' || b.start < 0) return null;
  // Illicit Auction: every player, for control of the one target creature, which the high bidder gets for good
  if (everyone && x.op === 'effect' && keysAre(x, ['op', 'duration', 'effects']) && same(x.duration, { d: 'permanent' }) && x.effects.length === 1) {
    const e = x.effects[0]!;
    if (e.s !== 'continuous' || !keysAre(e, ['s', 'affects', 'mods']) || e.affects.ref !== 'target' || !same(e.mods, [{ layer: 2, controller: BIDDER }])) return null;
    const spec = st.specs.get((e.affects as { id: string }).id);
    if (spec === undefined || spec.kind !== 'object' || spec.min !== 1 || spec.max !== 1 || !same(spec.filter, { types: ['Creature'] })) return null;
    const what = K.obj(e.affects as ObjRef, st, 'object').text;
    if (what !== 'target creature') return null;
    return say(`each player may bid life for control of ${what}`, String(b.start), ' and gains control of the creature');
  }
  // Mages' Contest: you and the controller of the one target spell; you counter it if you are the high bidder
  if (x.op === 'if' && keysAre(x, ['op', 'cond', 'then']) && same(x.cond, { cond: 'playerIs', who: BIDDER, is: 'you' }) && x.then.length === 1 && b.who.ref === 'controllerOf') {
    const c = x.then[0]!;
    const spell = (b.who as { object: ObjRef }).object;
    if (c.op !== 'counter' || !keysAre(c, ['op', 'what']) || spell.ref !== 'target' || !same(c.what, spell)) return null;
    const spec = st.specs.get((spell as { id: string }).id);
    if (spec === undefined || spec.kind !== 'spell' || spec.min !== 1 || spec.max !== 1 || Object.keys(spec).some((k) => !['id', 'kind', 'min', 'max', 'text'].includes(k))) return null;
    const what = K.obj(spell, st, 'possessive').text;
    if (what !== "target spell's") return null;
    return say(`you and ${what} controller bid life`, String(b.start), '. if you win the bidding, counter that spell');
  }
  return null;
}

/**
 * `youThenOthersChoose` (CR 608.2c, 608.2d, 101.4, 701.8a; Fortunate Few, eff.edhb49.choose.youThenOthers.notControlled.destroyOther): "Choose a nonland permanent you don't control, then
 * each other player chooses a nonland permanent they don't control that hasn't been chosen this way. Destroy all other nonland permanents.": your choice, then each other player's in turn
 * order from the player whose turn it is (ruling 2017-08-25), each among the permanents that player does not control and no one chose before, then the destruction of every permanent
 * of the description that was not chosen.
 */
function youThenOthersChoose(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b, x] = [list[i], list[i + 1], list[i + 2]];
  if (a?.op !== 'chooseObjects' || b?.op !== 'chooseObjects' || x?.op !== 'destroy') return null;
  const mine = { ref: 'bound', name: 'chosen' };
  if (!keysAre(a, ['op', 'who', 'from', 'min', 'max', 'as']) || !same(a.who, { ref: 'you' }) || a.min !== 1 || a.max !== 1 || a.as !== 'chosen') return null;
  const af = a.from.ref === 'each' && 'filter' in a.from ? (a.from.filter as ObjectFilter) : undefined;
  if (af === undefined || !keysAre(af, ['anyOf', 'controller']) || af.controller !== 'opponent' || af.anyOf?.length !== 1) return null;
  if (!keysAre(b, ['op', 'who', 'startingWith', 'from', 'min', 'max', 'unchosen', 'as']) || !same(b.who, { ref: 'each', who: 'opponent' }) || !same(b.startingWith, { ref: 'active' }) || b.min !== 1 || b.max !== 1
    || b.unchosen !== true || b.as !== 'chosen2') return null;
  const bf = b.from.ref === 'each' && 'filter' in b.from ? (b.from.filter as ObjectFilter) : undefined;
  if (bf === undefined || !keysAre(bf, ['anyOf', 'not']) || bf.anyOf?.length !== 1 || !same(bf.not, { anyOf: [{ controller: { ref: 'iterating' } }, { is: mine }] })) return null;
  if (!keysAre(x, ['op', 'what']) || x.what.ref !== 'each' || !('filter' in x.what)) return null;
  const xf = x.what.filter as ObjectFilter;
  if (!keysAre(xf, ['anyOf', 'not']) || xf.anyOf?.length !== 1 || !same(xf.not, { is: { ref: 'union', of: [mine, { ref: 'bound', name: 'chosen2' }] } })) return null;
  const [f, g, h] = [af.anyOf[0]!, bf.anyOf[0]!, xf.anyOf[0]!];
  if ([f, g, h].some((d) => d.zone !== undefined || d.controller !== undefined || d.owner !== undefined || d.is !== undefined || d.not !== undefined)) return null;
  return { clauses: [plain(`choose ${K.np(f, st, { det: 'a' })} you don't control, then each other player chooses ${K.np(g, st, { det: 'a' })} they don't control that hasn't been chosen this way. destroy all other ${K.np(h, st, { det: 'none', plural: true })}`, { standalone: true })], consumed: 3 };
}

/** The folds of edh-b-49 (render/fold.ts#foldAt). */
export function foldEdhB49(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return bidding(list, i, st) ?? youThenOthersChoose(list, i, st);
}
