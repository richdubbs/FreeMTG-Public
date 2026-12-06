/**
 * edh-j-617: the fold of its template (parser/templates/zz-cloud/edh-j-617.json), called from render/fold.ts#foldAtPlain. It applies only when every part is exactly what the idiom says.
 * A new fold file never imports a value from render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([k, x]) => x !== undefined && k !== 'sentence').map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/**
 * `chooseRevealLowestCreaturePutsOntoBattlefield` (CR 608.2d, 101.4, 202.3, 110.2a; Stronghold Gambit, eff.edhj617.eachPlayer.revealsChosenHandCard.lowestCreaturePutsOntoBattlefield):
 * "Each player chooses a card in their hand. Then each player reveals their chosen card. The owner of each creature card revealed this way with the lowest mana value puts it onto the
 * battlefield.": every player picks one card of their own hand, the picks are shown together, and of the creature cards shown those with the least mana value (all of them when tied) enter
 * under their owners' control.
 */
function chooseRevealLowestCreaturePutsOntoBattlefield(list: EffectStep[], i: number): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (i !== 0 || list.length !== 2 || a?.op !== 'forEach' || b?.op !== 'move' || typeof a.gather !== 'string') return null;
  const it = { ref: 'iterating' };
  const g = a.gather;
  const set = { zone: 'hand', types: ['Creature'], is: { ref: 'bound', name: g } };
  const loop = { op: 'forEach', over: { ref: 'each', who: 'player' }, as: a.as, gather: g, revealChoices: true, do: [{ op: 'chooseObjects', who: it, from: { ref: 'each', filter: { zone: 'hand', owner: it } }, min: 1, max: 1, as: g, secret: true }] };
  const move = { op: 'move', what: { ref: 'each', filter: { ...set, manaValue: { op: '==', value: { q: 'stat', stat: 'manaValue', of: { ref: 'each', filter: set }, agg: 'min' } } } }, to: { zone: 'battlefield', controller: 'owner' } };
  if (!same(a, loop) || !same(b, move)) return null;
  return { clauses: [plain('each player chooses a card in their hand. then each player reveals their chosen card. the owner of each creature card revealed this way with the lowest mana value puts it onto the battlefield', { standalone: true })], consumed: 2 };
}

export function foldEdhJ617(list: EffectStep[], i: number): Folded | null {
  return chooseRevealLowestCreaturePutsOntoBattlefield(list, i);
}
