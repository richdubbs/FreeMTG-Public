/**
 * edh-f-32 (group F): the folds of its templates (parser/templates/zz-cloud/edh-f-32.json), called from render/fold.ts#foldAtPlain. Each applies only when every part is exactly
 * what the idiom says. A new fold file never imports a value from render/fold.ts (an import cycle).
 */
import type { EffectStep, ObjRef, PlayerRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
export type { ObjRef, PlayerRef };

/**
 * `flipLoseChosenOpponentGainsControl` (CR 705.1-705.2, 608.2c-d, 108.4, 611.2a; Goblin Festival, eff.edhf32.flipCoin.lose.chosenOpponentGainsControlOfSelf): "Flip a coin. If you
 * lose the flip, choose one of your opponents. That player gains control of ~.": on a lost flip an opponent of your choice gains control of the object for good. The step's own
 * name (`as: 'festival'`) keeps this wording apart from "an opponent gains control of ~", which builds the same control change.
 */
function flipLoseChosenOpponentGainsControl(list: EffectStep[], i: number): Folded | null {
  const shape = { op: 'flipCoin', who: { ref: 'you' }, onLose: [{ op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: { ref: 'self' }, mods: [{ layer: 2, controller: { ref: 'anOpponent' } }] }], as: 'festival' }] };
  if (!same(list[i], shape)) return null;
  return { clauses: [plain('flip a coin', { standalone: true }), plain('if you lose the flip, choose one of your opponents', { standalone: true }), plain('that player gains control of ~', { standalone: true })], consumed: 1 };
}

/**
 * `eachShufflesHandAndPermanentsDrawsThatMany` (CR 701.24a, 108.3, 121.1, 608.2e, 111.8; The Great Aurora, eff.edhf32.eachPlayer.shufflesHandAndOwnedPermanents.drawsThatMany): "Each
 * player shuffles all cards from their hand and all permanents they own into their library, then draws that many cards.": every hand and every permanent goes to its owner's
 * library, every player shuffles, and each player draws as many cards as the objects they own that were moved (tokens count).
 */
function eachShufflesHandAndPermanentsDrawsThatMany(list: EffectStep[], i: number): Folded | null {
  const everyone = { ref: 'each', who: 'player' };
  const mine = (step: string): unknown => ({ q: 'resultCount', step, which: { owner: { ref: 'iterating' } } });
  const shape = [
    { op: 'move', what: { ref: 'each', filter: { zone: 'hand' } }, to: { zone: 'library' }, as: 'auroraA' },
    { op: 'move', what: { ref: 'each', filter: {} }, to: { zone: 'library' }, as: 'auroraB' },
    { op: 'shuffle', who: everyone },
    { op: 'draw', who: everyone, count: { q: 'math', op: '+', args: [mine('auroraA'), mine('auroraB')] } },
  ];
  if (!same(list.slice(i, i + 4), shape)) return null;
  return { clauses: [plain('each player shuffles all cards from their hand and all permanents they own into their library, then draws that many cards', { standalone: true })], consumed: 4 };
}

/**
 * `revealTopTenMillPerBlueSymbol` (CR 701.20a, 107.4, 202.1, 701.17a, 401.4; Sanity Grinding, eff.edhf32.revealTopTen.millPerBlueSymbol.revealedToBottom): "Reveal the top ten cards
 * of your library. For each blue mana symbol in the mana costs of the revealed cards, target opponent mills a card. Then put the cards you revealed this way on the bottom of your
 * library in any order.": the player mills as many cards as there are blue mana symbols in the mana costs of the revealed cards, then those cards go to the bottom in your order.
 */
function revealTopTenMillPerBlueSymbol(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const b = list[i + 1];
  if (list[i]?.op !== 'reveal' || b?.op !== 'mill') return null;
  const you = { ref: 'you' };
  const seen = { ref: 'bound', name: 'grind' };
  const shape = [
    { op: 'reveal', who: you, what: { ref: 'topCards', player: you, count: 10 }, as: 'grind' },
    { op: 'mill', who: b.who, count: { q: 'symbolsAmong', of: seen, color: 'U' } },
    { op: 'move', what: { ref: 'each', filter: { is: seen, zone: 'library' } }, to: { zone: 'library', position: 'bottom', order: 'chosen' } },
  ];
  if (!same(list.slice(i, i + 3), shape)) return null;
  return { clauses: [
    plain('reveal the top ten cards of your library', { standalone: true }),
    plain(`for each blue mana symbol in the mana costs of the revealed cards, ${K.player(b.who, st, 'subject').text} mills a card`, { standalone: true }),
    plain('then put the cards you revealed this way on the bottom of your library in any order', { standalone: true }),
  ], consumed: 3 };
}

const FOLDS: readonly ((list: EffectStep[], i: number, st: RenderState) => Folded | null)[] = [
  revealTopTenMillPerBlueSymbol,
  (list, i) => eachShufflesHandAndPermanentsDrawsThatMany(list, i),
  (list, i) => flipLoseChosenOpponentGainsControl(list, i),
];

export function foldEdhF32(list: EffectStep[], i: number, st: RenderState): Folded | null {
  void plain; void K; void same;
  for (const f of FOLDS) { const r = f(list, i, st); if (r !== null) return r; }
  return null;
}
