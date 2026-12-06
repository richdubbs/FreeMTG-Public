/**
 * edh-j-383 (Commander group B/D, worker J): the fold of its template (parser/templates/zz-cloud/edh-j-383.json), called from render/fold.ts#foldAt. Compares the whole step JSON,
 * so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `chooseAtRandomAuraCanEnchantReturnAttached` (CR 608.2d, 303.4a, 303.4f, 400.7; Infectious Rage, eff.edhj383.chooseAtRandom.thisAuraCanEnchant.returnAttached): the game picks one creature
 * on the battlefield the Aura's enchant restriction accepts, and the Aura card returns from the graveyard to the battlefield attached to it. Exactly these two steps.
 */
function chooseAtRandomThenReturnAttached(list: EffectStep[], i: number): Folded | null {
  const [c, m] = [list[i], list[i + 1]];
  if (c === undefined || m === undefined || c.op !== 'chooseObjects' || typeof c.as !== 'string') return null;
  const self = { ref: 'self', moved: true };
  if (!same(c, { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { anyOf: [{ types: ['Creature'] }], enchantableBy: self } }, min: 1, max: 1, random: true, as: c.as })) return null;
  if (!same(m, { op: 'move', what: self, to: { zone: 'battlefield', controller: { ref: 'you' }, attachedTo: { ref: 'bound', name: c.as } } })) return null;
  return { clauses: [plain('choose a creature at random ~ can enchant. Return ~ to the battlefield attached to that creature', { standalone: true })], consumed: 2 };
}

export function foldEdhJ383(list: EffectStep[], i: number): Folded | null {
  return chooseAtRandomThenReturnAttached(list, i);
}
