/**
 * edh-h-6 (group F, round edh-h-6): the folds of its templates (parser/templates/zz-cloud/edh-h-6.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only. A new fold file never imports a value from render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const CHOSEN_NAME = { link: 'cardName', quality: 'cardName' };

/**
 * `revealDamagePerNameSearchExile` (CR 701.20a, 402.3, 120.3, 607.2d, 201.4, 701.23a, 406.1; Thought Hemorrhage, eff.edhh6.revealHand.damagePerChosenName.searchZones.exile): "Target
 * player reveals their hand. ~ deals 3 damage to that player for each card with the chosen name revealed this way. Search that player's graveyard, hand, and library for all cards
 * with that name and exile them.": the target player reveals their hand, the source deals N times the number of revealed cards with the chosen name as ONE damage event to that
 * player, then you search that player's three zones for every card with that name and exile them. Only those four steps, after a name was chosen.
 */
function revealDamagePerNameSearchExile(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [r, d, s, m] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
  if (r?.op !== 'reveal' || d?.op !== 'damage' || s?.op !== 'search' || m?.op !== 'move' || r.who.ref !== 'target' || typeof r.as !== 'string' || typeof s.as !== 'string') return null;
  const amount = d.amount as { q?: string; op?: string; args?: unknown[] };
  const n = amount.args?.[0];
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 1) return null;
  const who = r.who;
  if (!same([r, d, s, m], [
    { op: 'reveal', who, what: { ref: 'each', filter: { zone: 'hand', owner: who } }, as: r.as },
    { op: 'damage', source: { ref: 'self' }, to: who, amount: { q: 'math', op: '*', args: [n, { q: 'count', of: { ref: 'each', filter: { is: { ref: 'bound', name: r.as }, zone: 'hand', chosen: CHOSEN_NAME } } }] } },
    { op: 'search', who: { ref: 'you' }, owner: who, zone: 'graveyard', alsoZones: ['hand', 'library'], allZones: true, publicRequired: true, filter: { chosen: CHOSEN_NAME }, min: 0, max: 'any', as: s.as },
    { op: 'move', what: { ref: 'bound', name: s.as }, to: { zone: 'exile' } },
  ])) return null;
  // the name must have been chosen by an earlier instruction of the same ability ("the chosen name"), and nothing later reads the revealed cards or the cards found
  const before = list.slice(0, i).some((x) => x.op === 'chooseValue' && x.what === 'cardName' && x.link === 'cardName');
  if (!before || list.slice(i + 4).some((x) => JSON.stringify(x).includes(`"${r.as}"`) || JSON.stringify(x).includes(`"${s.as}"`))) return null;
  const reveal = K.clause(r, st);
  return {
    clauses: [
      reveal,
      plain(`~ deals ${n} damage to that player for each card with the chosen name revealed this way`, { standalone: true }),
      plain("search that player's graveyard, hand, and library for all cards with that name and exile them", { standalone: true }),
    ],
    consumed: 4,
  };
}

export function foldEdhH6(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return revealDamagePerNameSearchExile(list, i, st);
}
