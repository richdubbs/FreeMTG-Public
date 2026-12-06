/**
 * Primitives for objects on the stack that the proposal pipeline has no form for (design 8.5 lists none): countering an ability (it is removed and ceases to
 * exist, CR 701.6a, 113.7a) and putting a copy of a spell or ability onto the stack (CR 707.10). Added by WP14; the `counter` and `copy` op handlers call them
 * (design 8.6 stage 4: "the performer of a non-proposable action").
 *
 * WP14 INTERFACE CHANGE (new module outside WP14's files, declared in the WP14 review): state-writing performers the design 8.5 table does not list yet (see
 * rules/status.ts). `removeFromStack` calls core/zones.ts#moveObject directly: an ability leaving the stack is no zone change of a card, so no replacement
 * effect can apply to it (CR 113.7a), which is why it does not go through `propose`.
 */
import type { Game } from '../core/game';
import { freshObject, moveObject } from '../core/zones';
import { FACE_DOWN_DEF_IDS } from '../types/card';
import type { DefId, ObjectId, PlayerId } from '../types/ids';
import type { GameObject, StackInfo, TargetChoice } from '../types/state';

/** CR 701.6a, 113.7a: a countered ability is removed from the stack and ceases to exist (an ability is not a card and goes nowhere). */
export function removeFromStack(g: Game, id: ObjectId): void {
  moveObject(g, id, 'graveyard', { cause: 'counter' }); // core/zones.ts: an ability leaving the stack just ends
  g.emit({ type: 'abilityCountered', objectId: id });
}

/** "That spell can't be countered" from the mana spent on it (CR 106.6, actions/cast.ts FLAG_CANT_BE_COUNTERED): a rider of the spell that was CAST, not copiable. */
const CAST_ONLY_FLAGS = new Set(['cantBeCountered']);

/** The choices of a spell or ability on the stack, as a copy or a card put onto the stack without being cast has them (CR 707.10): every choice, none of the casting. */
function uncastStackInfo(info: StackInfo, targets: TargetChoice[][]): StackInfo {
  const stack: StackInfo = JSON.parse(JSON.stringify(info)) as StackInfo; // plain data: the copy never aliases the original's choices (design 4.3)
  delete stack.pendingId; // std-copy-6 (CR 707.10): a copy is not the trigger the original was
  delete stack.castOrdinal; // pc-exile-play-2 (CR 707.10): a copy was not cast, so it is no "first spell cast"; a copy that IS cast (CR 707.12) gets its own ordinal in actions/cast.ts
  delete stack.controlCaster; // edh-k-42 (CR 707.10; Word of Command): "while that spell is resolving" is about the spell cast, not a copy of it
  delete stack.controlOf;
  delete stack.castFrom; // CR 707.10: a copy isn't cast, so it wasn't cast from anywhere (the costs paid, kicker and alternative costs, ARE copied)
  // CR 607.2q, 707.10: a linked ability refers only to cards exiled to pay the cost of the spell that became that permanent; a copy isn't cast and paid no
  // cost, so the permanent it becomes is linked to nothing the original's cost exiled (FAST5X E11 review: Champion of the Clachan and its cycle)
  delete stack.costsPaid.costLinks;
  delete stack.castValues; // edh-next-126 (CR 707.10, 601.2i): nor any "as you cast" number
  delete stack.castChecks; // edh-next-37 review (CR 707.10, 601.2i): a copy is not cast, so no "as you cast" condition held for it (Draconic Roar's ruling 2015-02-25: only a revealed Dragon card counts for a copy)
  delete stack.costsPaid.convoked; // edh-mana-keywords-8 (CR 702.51a, 707.10): no creature convoked a copy; it was not cast
  stack.targets = targets.map((list) => list.map((t) => ({ ...t })));
  if (stack.flags) {
    stack.flags = stack.flags.filter((f) => !CAST_ONLY_FLAGS.has(f));
    if (stack.flags.length === 0) delete stack.flags;
  }
  return stack;
}

/**
 * CR 707.10, 400.7, 608.2h (Ertai's Meddling: "the player puts it onto the stack as a copy of the original spell"): the card `cardId` (in exile) itself is put onto
 * the stack under `controller`, with every choice made for `original`, the spell it was as it last existed on the stack (its targets, X, modes); it was not cast.
 * It is the card, not a copy object: it resolves as that card does (a permanent spell becomes the card on the battlefield) and the card is no longer in exile.
 * Returns the spell's id, or null if the card did not move (a replacement effect, CR 800.4b).
 */
export function putExiledCardOnStack(g: Game, cardId: ObjectId, original: GameObject, controller: PlayerId): ObjectId | null {
  const stack = uncastStackInfo(original.stack!, original.stack!.targets);
  delete stack.isCopy;
  stack.notCast = true; // not cast: no cast record, no rider of the original's cast (CR 707.10, 400.7)
  // CR 601.2h, 707.10: a card that was not cast had no mana spent to cast it and no caster ("the amount of mana spent to cast this spell" is 0)
  delete stack.costsPaid.manaSpent;
  delete stack.costsPaid.assisted;
  delete stack.caster;
  const id = moveObject(g, cardId, 'stack', { controller, face: original.face, cause: 'effect' });
  if (id === null) return null;
  const o = g.s.objects[id];
  if (!o || o.zone !== 'stack') return null;
  o.stack = stack;
  if (original.prototyped === true) o.prototyped = true; // CR 719.3c
  if (original.bestowed === true) o.bestowed = true; // CR 702.103b
  const seen = new Set<string>();
  for (const t of stack.targets.flat()) {
    const key = `${t.kind}:${t.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    g.emit({ type: 'becameTarget', objectId: t.id, byStackId: id, byController: controller }); // CR 603.2, 115
  }
  return id;
}

/**
 * CR 707.10: put a copy of `original` (a spell or ability as it is, or as it last was on the stack) onto the stack under `controller`, who also owns a copy of a
 * spell. The copy has the original's characteristics (`defId`, face) and every choice made for it: modes, X, division, the costs paid (CR 707.10: an effect of the
 * copy that refers to objects used to pay its costs uses the original's), the triggering event; `targets` are the copy's (the original's, or new ones chosen
 * under CR 707.10c). A copy of a spell is a spell but was not cast (no `spellCast` event; `spellCopied` instead, CR 707.10); where the original was cast from is
 * not a choice made for it, so the copy has no `castFrom` ("if this spell was cast from your hand" is false for it). A copy of an ability is not a spell and
 * emits no `spellCopied` (CR 113.1, 707.10: "whenever you cast or copy a spell" doesn't see it). Returns the copy's id.
 */
/** CLOUD std-misc (CR 707.9b, 707.10): `defId`, the definition of a copy with exceptions (effects/handlers/token-defs.ts#exceptedSpellDef); else the original's. */
export function putCopyOnStack(g: Game, original: GameObject, controller: PlayerId, targets: TargetChoice[][], defId?: DefId): ObjectId {
  const stack = uncastStackInfo(original.stack!, targets);
  stack.isCopy = true;
  const kind = original.kind === 'ability' ? 'ability' : 'spellCopy';
  // CR 707.2, 708.2, 707.10 (A-8): a face-down spell's copiable values are its face-down characteristics (a nameless 2/2), so the copy is made from the profile
  // definition, face up (the copy is not face down itself; the token it becomes is a face-up nameless 2/2, as a copy of a face-down permanent is, statics/copy.ts)
  const faceDownCopy = defId === undefined && kind === 'spellCopy' && original.faceDown && original.zone === 'stack';
  const copyDefId = faceDownCopy ? FACE_DOWN_DEF_IDS[original.faceDownInfo?.profile === 'ward2' ? 'ward2' : 'plain'] : defId ?? original.defId;
  const o = freshObject(g, { kind, defId: copyDefId, owner: controller, controller, face: faceDownCopy ? 0 : original.face }, 'stack'); // CR 707.10: owned and controlled by that player
  o.stack = stack;
  if (kind === 'spellCopy' && original.prototyped === true) o.prototyped = true; // CR 719.3c: a copy of a prototyped spell is also a prototyped spell
  if (kind === 'spellCopy' && original.bestowed === true) o.bestowed = true; // std-ry7 (CR 702.103b, 707.10; cite unverified): a copy of a bestowed Aura spell is one too
  g.s.objects[o.id] = o;
  g.s.zones.stack.push(o.id); // it becomes the topmost object (CR 405.2)
  if (kind === 'spellCopy') g.emit({ type: 'spellCopied', objectId: o.id, copyOf: original.id }); // CR 707.10: only a copy of a spell is a spell
  if (kind === 'ability') g.emit({ type: 'abilityCopied', objectId: o.id, copyOf: original.id, player: controller }); // edh-j-178 (CR 707.10, 405.1): a copy of an ability is put onto the stack too
  // CR 603.2, 115: the copy's targets become targets of a spell or ability (ward and "becomes the target" triggers see the copy).
  const seen = new Set<string>();
  for (const t of stack.targets.flat()) {
    const key = `${t.kind}:${t.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    g.emit({ type: 'becameTarget', objectId: t.id, byStackId: o.id, byController: controller });
  }
  return o.id;
}

/**
 * FAST5X E26 (CR 707.12, 702.192a): create a copy of a card in `zone` (paradigm: "create a copy of this object in exile"), owned and controlled by `controller`,
 * with the characteristics of `original` (its definition and face; the original may be last known information, CR 608.2h). A copy of a card is never a card
 * (`kind: 'spellCopy'`): the `cast` op casts it at once (CR 707.12), and one left outside the stack ceases to exist (CR 707.10a, 704.5e). Returns its id.
 */
export function createCardCopy(g: Game, original: Pick<GameObject, 'defId' | 'face'>, controller: PlayerId, zone: 'exile' | 'hand', handOwner?: PlayerId): ObjectId {
  // edh-e-115 (CR 707.12, 112.2a; Reversal of Fortune ruling 2004-12-01): with `handOwner`, the copy is created in THAT player's hand (it sits there as that player's object), and the spell it becomes when
  // its creator casts it is owned by the creator (`ownedByCaster`, actions/cast.ts)
  const owner = zone === 'hand' && handOwner !== undefined ? handOwner : controller;
  const o = freshObject(g, { kind: 'spellCopy', defId: original.defId, owner, controller: owner, face: original.face }, zone);
  if (owner !== controller) o.ownedByCaster = true;
  g.s.objects[o.id] = o;
  if (zone === 'hand') g.s.zones.hand[owner]!.push(o.id); // edh-next-132 (CR 707.12; God-Eternal Kefnet ruling 2019-05-03): the copy is created in its controller's hand
  else g.s.zones[zone].push(o.id);
  return o.id;
}
