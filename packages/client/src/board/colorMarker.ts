/**
 * The current colors of a visible card, permanent or spell when an effect has changed them (CR 105.3, 613.1e): the picture shows the printed colors only,
 * so a recolored object says its colors in its marker strip ("Color now: black, blue", "Color now: colorless"). The colors are compared with the object's
 * base characteristics (CR 109.3: the face that applies, a fused split spell's both halves, a prototype's own cost), and a copy with the card it copies
 * (CR 707.2: copiable values are not a color change). An ability on the stack has no color (CR 113.7a): no marker.
 */
import { baseChars, type CardDef, type GameObject, type GameView } from '@openmtg/engine';
import { charsOf, copiedFaceOf, defOf, stateOfView } from './model';

const COLOR_WORDS: Record<string, string> = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
const ORDER = 'WUBRG';

/** The marker text of an object whose current colors differ from its base colors; null when they are the same or unknown. */
export function changedColorText(view: GameView, o: GameObject): string | null {
  if (o.faceDown || o.kind === 'ability') return null;
  const own = view.defs[o.defId];
  const drawn = defOf(view, o);
  const chars = charsOf(view, o);
  if (!own || !drawn || !chars) return null;
  let base: readonly string[];
  try {
    // a copy: the copied card's colors on the face it shows; otherwise the object's own base characteristics
    // (a copy of a transformed permanent's back face is drawn with its own picture: its copied face's colors, CR 707.8, 712.8e)
    const copied = copiedFaceOf(view, o);
    // a Room, or a token copy of one (CR 709.5, 709.5b): its colors come from its unlocked doors' mana costs, so a locked one is colorless by the rules
    const room = own.layout === 'split' && own.faces.length > 1 && own.faces.every((f) => f.subtypes.includes('Room'));
    if (room) base = baseChars(stateOfView(view), o).colors;
    else base = copied !== undefined ? copied.colors : drawn !== own ? drawn.faces[0]?.colors ?? [] : baseChars(stateOfView(view), o).colors;
    // a token copy of a card is drawn with that card's picture (CR 111.10, 707.2): colors an exception changed (eternalize's black Zombie, CR 702.129a;
    // embalm's white one, CR 702.128a; CR 707.9b) differ from the picture, so they are compared with the printed card
    const printedCard = own.id.startsWith('copy:') ? printedCardNamed(view, own.name) : undefined;
    if (printedCard !== undefined && !room) base = printedCard.faces[0]?.colors ?? base;
  } catch {
    return null;
  }
  const printed = new Set<string>(base);
  const now = [...new Set<string>(chars.colors)].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  if (now.length === printed.size && now.every((c) => printed.has(c))) return null;
  return `Color now: ${now.length === 0 ? 'colorless' : now.map((c) => COLOR_WORDS[c] ?? c).join(', ')}`;
}

/** The card (not a token definition) of this name among the view's definitions, if any. */
function printedCardNamed(view: GameView, name: string): CardDef | undefined {
  return Object.values(view.defs).find((d) => d.name === name && d.layout !== 'token' && !d.id.startsWith('copy:'));
}
