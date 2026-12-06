/**
 * A card's text in the parser's line indexing: per face, the normalized Oracle lines (reminder text removed, "~" for the card's own name, ability-word
 * labels removed). A pack check uses them to find card text in an entry (pack/card-text.ts). Pure.
 *
 * Line indices are exactly the parser's (the engine's front end, `preprocessFace`), so `src: [i]` of a stored ability names the same line the pipeline
 * hydrates.
 */
import { faceContexts, preprocessFace, type OracleCard, type ParseOptions } from '@openmtg/engine';

/** The normalized lines of every face ('' for a blank or reminder-only line). Never throws (an unreadable face has no lines). */
export function faceLines(card: OracleCard, opts: Partial<ParseOptions> = {}): string[][] {
  let contexts;
  try {
    contexts = faceContexts(card, opts);
  } catch {
    return [];
  }
  return contexts.map((ctx) => {
    try {
      const pre = preprocessFace(ctx, opts);
      return pre.lines.map((l) => (l.blank || l.reminderOnly ? '' : pre.parse.slice(l.body[0], l.body[1]).replace(/\s+/g, ' ').trim()));
    } catch {
      return [];
    }
  });
}
