/**
 * A token copy of a card is drawn with that card's picture (CR 111.10, 707.2). The exceptions of the copy effect that made it (CR 707.9a, 707.9b: "except
 * it has haste", "except it's an artifact in addition to its other types", "except it has 'At the beginning of the end step, exile this token.'", "except
 * it isn't legendary") are part of the token's own definition, so the picture does not show them. This module names them, by comparing the token's
 * definition with the printed card of the same name among the view's definitions. Nothing when the view has no such card.
 */
import type { CardDef, FaceDef, GameObject, GameView } from '@openmtg/engine';

/** The card (not a token definition) of this name among the view's definitions, if any. */
function printedCardNamed(view: GameView, name: string): CardDef | undefined {
  return Object.values(view.defs).find((d) => d.name === name && d.layout !== 'token' && d.isToken !== true && !d.id.startsWith('copy:'));
}

const norm = (t: string): string => t.trim().replace(/\.$/, '').toLowerCase();
const upper = (t: string): string => (t === '' ? t : t[0]!.toUpperCase() + t.slice(1));

/** The words of one face's exceptions: types and supertypes added or taken away, abilities added. */
function faceExtras(copy: FaceDef, printed: FaceDef): string[] {
  const out: string[] = [];
  const added = [...copy.supertypes.filter((t) => !printed.supertypes.includes(t)), ...copy.types.filter((t) => !printed.types.includes(t as never))];
  const removed = [...printed.supertypes.filter((t) => !copy.supertypes.includes(t)), ...printed.types.filter((t) => !copy.types.includes(t as never))];
  const addedSubs = copy.subtypes.filter((t) => !printed.subtypes.includes(t));
  if (added.length > 0 || addedSubs.length > 0) out.push(`also ${[...added, ...addedSubs].join(' ')}`);
  if (removed.length > 0) out.push(`not ${removed.join(' ')}`.replace(/\bnot Legendary\b/, 'not legendary'));
  const printedTexts = new Set(printed.abilities.map((a) => norm(a.text)));
  for (const a of copy.abilities) {
    if (a.text === '' || printedTexts.has(norm(a.text))) continue;
    out.push(a.kind === 'keyword' ? `has ${upper(a.text)}` : `has "${upper(a.text)}"`);
  }
  return out;
}

/**
 * "Copy exception: also Artifact; has Haste" for a token copy on the battlefield whose definition differs from the printed card it copies; null otherwise.
 * Token copies and their exceptions are public (CR 707.2), so both players see the same words.
 */
export function tokenCopyExtrasText(view: GameView, o: GameObject): string | null {
  if (o.kind !== 'token' || o.zone !== 'battlefield' || o.faceDown) return null;
  const own = view.defs[o.defId];
  if (!own || !own.id.startsWith('copy:')) return null;
  const printed = printedCardNamed(view, own.name);
  if (!printed) return null;
  const face = Math.min(o.face ?? 0, own.faces.length - 1);
  const copyFace = own.faces[face];
  const printedFace = printed.faces[Math.min(face, printed.faces.length - 1)];
  if (!copyFace || !printedFace) return null;
  const extras = faceExtras(copyFace, printedFace);
  return extras.length > 0 ? `Copy exception: ${extras.join('; ')}` : null;
}
