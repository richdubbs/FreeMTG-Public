/**
 * The reason a by-hand prompt shows the player ("Why by hand"). A run-time reason is written for players ("a copy with exceptions of a split card is not
 * automated yet (CR 707.9b)") and is kept; the card compiler's own notes (which template failed, which reference had no antecedent, the engine features
 * missing) mean nothing at the table and stay in the card's automation data: the player is told plainly that this part of the card is theirs to do.
 */
const COMPILER_NOTE = /\b(?:no template|template|antecedents?|design \d|needs-engine|contagion|not understood|tainted by|render gate|lint|fallback|parser-error|unknown-keyword|guard G\d+|readings with different meanings)\b|^budget$/i;

export const BY_HAND_REASON = "the game can't carry out this part of the card by itself yet: do what it says by hand";

export function readableReason(reason: string): string {
  return reason.trim() === '' || COMPILER_NOTE.test(reason) ? BY_HAND_REASON : reason;
}
