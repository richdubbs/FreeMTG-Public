/**
 * edh-j-721 (Commander group B/D, worker J): the fold of its template (parser/templates/zz-cloud/edh-j-721.json), called from render/fold.ts#foldAt. Compares the whole step JSON,
 * so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `opponentChoosesCreatureReturnAttachedOrNonAura` (CR 608.2d, 303.4a, 303.4f, 614.1c, 613.1d, 613.1f, 607.2d; Takklemaggot, eff.edhj721.opponentChoosesCreature.returnAttachedOrNonAuraEnchantment): the
 * dead creature's controller chooses a creature the Aura could enchant; the Aura returns attached to it, or, with none chosen, as an enchantment that is not an Aura, without "enchant creature" and
 * with the upkeep damage ability. Exactly these two steps.
 */
function opponentChoosesCreature(list: EffectStep[], i: number): Folded | null {
  const [c, f] = [list[i], list[i + 1]];
  if (c === undefined || f === undefined || c.op !== 'chooseObjects' || f.op !== 'if' || typeof c.as !== 'string') return null;
  const who = { ref: 'controllerOf', object: { ref: 'event', role: 'subject' } };
  const self = { ref: 'self', moved: true };
  const link = { ref: 'linked', link: 'thatPlayer' };
  const na = (f.else as unknown as { to?: { asNonAura?: { abilities?: { effect?: { steps?: { amount?: unknown }[] } }[] } } }[] | undefined)?.[0]?.to?.asNonAura;
  const amount = na?.abilities?.[0]?.effect?.steps?.[0]?.amount;
  if (typeof amount !== 'number') return null;
  if (!same(c, { op: 'chooseObjects', who, from: { ref: 'each', filter: { types: ['Creature'], enchantableBy: self } }, min: 1, max: 1, as: c.as })) return null;
  const ability = { kind: 'triggered', text: `At the beginning of that player's upkeep, ~ deals ${amount} damage to that player.`, trigger: { on: [{ ev: 'step', step: 'upkeep', whose: link }] }, effect: { targets: [], steps: [{ op: 'damage', source: { ref: 'self' }, to: link, amount }] } };
  const want = {
    op: 'if', cond: { cond: 'compare', left: { q: 'resultCount', step: c.as }, op: '>=', right: 1 },
    then: [{ op: 'move', what: self, to: { zone: 'battlefield', controller: { ref: 'you' }, attachedTo: { ref: 'bound', name: c.as } } }],
    else: [{ op: 'move', what: self, to: { zone: 'battlefield', controller: { ref: 'you' }, asNonAura: { abilities: [ability], link: { link: 'thatPlayer', player: who } } } }],
  };
  if (!same(f, want)) return null;
  const text = `that creature's controller chooses a creature that ~ could enchant. If the player does, return ~ to the battlefield under your control attached to that creature. If they don't, return ~ to the battlefield under your control as a non-Aura enchantment. It loses "enchant creature" and gains "At the beginning of that player's upkeep, ~ deals ${amount} damage to that player."`;
  return { clauses: [plain(text, { standalone: true })], consumed: 2 };
}

export function foldEdhJ721(list: EffectStep[], i: number): Folded | null {
  return opponentChoosesCreature(list, i);
}
