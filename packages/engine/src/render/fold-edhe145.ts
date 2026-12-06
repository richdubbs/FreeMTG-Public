/**
 * edh-e-145 (Commander group E): the folds of its templates (parser/templates/zz-cloud/edh-e-145.json), called from render/fold.ts#foldAt. Each applies only when every part is
 * exactly what the idiom says, with no guard, name, duration or link on any step.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `attachToAnotherSharing` (CR 701.3a-b, 303.4a, 303.4d, 608.2d, 109.4, 205.2; Simic Guildmage, Enchantment Alteration; eff.edhe145.attach.toAnotherSameController, eff.edhe145.attach.toAnotherOfThatType;
 * family attach-to-another-sharing): "Attach target Aura attached to a permanent to another permanent with the same controller." and "Attach target Aura attached to a creature or land to
 * another permanent of that type.": its controller chooses the permanent as the ability resolves (only the Aura is targeted), among the permanents other than the one the Aura is attached to
 * that it could enchant and that share the controller (or a card type of the creature-or-land kind) with the permanent it is attached to, and attaches the Aura to it. Only those two steps.
 */
function attachToAnotherSharing(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, a] = [list[i], list[i + 1]];
  if (c?.op !== 'chooseObjects' || a?.op !== 'attach' || c.as === undefined) return null;
  if (c.guard !== undefined || a.guard !== undefined || a.as !== undefined || a.hostAs !== undefined || a.asCreature !== undefined) return null;
  if (!same(c.who, { ref: 'you' }) || c.min !== 1 || c.max !== 1 || c.random !== undefined || c.distinct !== undefined || c.groupLimit !== undefined || c.perPlayer !== undefined || c.startingWith !== undefined) return null;
  if (c.from.ref !== 'each' || !same(a.to, { ref: 'bound', name: c.as })) return null;
  const f = c.from.filter;
  if (f.auraMovesTo === undefined || !same(a.what, f.auraMovesTo)) return null;
  const tail = same(f, { auraMovesTo: f.auraMovesTo }) ? 'another permanent it can enchant' // eff.edhe145.attach.toAnotherItCanEnchant (Aura Graft)
    : same(f, { auraMovesTo: f.auraMovesTo, auraMovesToSharing: { controller: true } }) ? 'another permanent with the same controller'
    : same(f, { auraMovesTo: f.auraMovesTo, auraMovesToSharing: { cardTypes: ['Creature', 'Land'] } }) ? 'another permanent of that type' : null;
  if (tail === null) return null;
  // only an Aura is moved this way (an Equipment is attached to creatures only, by another rule): the target must be described as an Aura
  const auraSpec = a.what.ref === 'target' ? st.specs.get(a.what.id) : undefined;
  if (auraSpec === undefined || !(auraSpec.filter?.subtypes ?? []).includes('Aura')) return null;
  // "of that type" names the kind of host the Aura's own description gave: exactly "a creature or land"
  if (tail === 'another permanent of that type' && !same(auraSpec.filter?.attachedToObject, { ref: 'each', filter: { anyOf: [{ types: ['Creature'] }, { types: ['Land'] }] } })) return null;
  const aura = K.obj(a.what, st, 'object');
  if (aura.plural) return null;
  return { clauses: [plain(`attach ${aura.text} to ${tail}`, { standalone: true })], consumed: 2 };
}

export function foldEdhE145(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return attachToAnotherSharing(list, i, st);
}
