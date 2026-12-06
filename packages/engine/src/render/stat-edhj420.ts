/**
 * edh-j-420 (CR 614.1a, 700.4, 400.3, 402.3, 601.3; Firestorm Phoenix, template rep.edhj420.self.dies.returnHand.holdRevealed): "If ~ would die, return it to its owner's hand
 * instead. Until that player's next turn, that player plays with that card revealed in their hand and can't play it.", in its one exact form: the replacement of the object's own
 * death by a return to its owner's hand, and the hold (`holdRevealed`) of the card that arrived there until its owner's next turn. Null for any other static ability.
 * CR cites from memory: unverified.
 */
import type { StaticAbilityDef } from '../types/ability';

const WANT = JSON.stringify({
  s: 'replace',
  replaces: { ev: 'zoneChange', subject: { self: true }, from: 'battlefield', to: 'graveyard' },
  body: {
    b: 'modify', destination: { zone: 'hand' },
    then: { as: 'heldCard', do: [{ op: 'holdRevealed', what: { ref: 'bound', name: 'heldCard' }, whose: { ref: 'ownerOf', object: { ref: 'bound', name: 'heldCard' } } }] },
  },
});

export function diesReturnHandHoldRevealed(def: StaticAbilityDef): string | null {
  if (def.zone !== undefined || def.otherwise !== undefined || def.keyword !== undefined || def.chosenMode !== undefined || def.condition !== undefined || def.effects.length !== 1) return null;
  if (JSON.stringify(def.effects[0]) !== WANT) return null;
  return "if ~ would die, return it to its owner's hand instead. until that player's next turn, that player plays with that card revealed in their hand and can't play it.";
}
