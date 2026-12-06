/**
 * Plain words under the priority buttons, for players who don't know the rules terms on them. The button keeps its rules name (its accessible name too);
 * the note is a second, smaller line that says what pressing it does (the same wording as the "To let it resolve, press Pass priority." line).
 */

/** Under "Pass priority": with something on the stack, passing lets it happen once everyone passes (CR 117.4); with nothing there, the game moves on (CR 500.2). */
export function passNote(stackHasItems: boolean): string {
  return stackHasItems ? 'let it happen' : 'move on';
}

/** Under "Resolve all": keep passing until everything on the stack has happened. */
export const RESOLVE_ALL_NOTE = 'let it all happen';

/** Under "Hold priority": stop at every chance to act until the turn ends (CR 117.3c). */
export function holdNote(holding: boolean): string {
  return holding ? 'stopping at every step' : 'stop at every step';
}
