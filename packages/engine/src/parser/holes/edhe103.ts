/**
 * edhe103 (CR 702.55b, 702.55c, 607.2a; haunt): "the creature it haunts" / "the creature this card haunts" (Oracle's "this card" is `~`), the object a haunting card in exile
 * is linked to. As the subject of an event ("When this creature enters or the creature it haunts dies", "When the creature this card haunts dies"): the description `is`
 * what the source's link `haunting` remembers (keywords/data/haunt.json writes it through `move.remember`; rules/filter.ts reads it), whatever that object is now: it is
 * "the object targeted by the haunt ability, regardless of whether or not that object is still a creature" (CR 702.55b).
 */
import type { ObjectFilter } from '../../types/ability';
import type { HoleCtx } from './core';
import { P, anyPhraseAt } from './core';

const W_HAUNTED = [P('the creature it haunts'), P('the creature ~ haunts')];

/** The haunted creature as a subject at `pos`: its end and description, or none. */
export function hauntedCreatureAt(ctx: HoleCtx, pos: number): { end: number; filter: ObjectFilter }[] {
  const end = anyPhraseAt(ctx, pos, W_HAUNTED);
  return end < 0 ? [] : [{ end, filter: { is: { ref: 'linked', link: 'haunting' } } }];
}
