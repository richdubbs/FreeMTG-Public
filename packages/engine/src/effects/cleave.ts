/**
 * Cleave (CR 702.148a-b): a spell cast for its cleave cost uses the effect without the bracketed words (`SpellAbilityDef.cleave`, parser/cleave.ts). A spell ability with no
 * such effect can't be cast so: the cast refuses it (actions/cast.ts), fail closed. CR cites written, unchecked against rules/cr.
 */
import type { SpellAbilityDef } from '../types/ability';

/** The name of the alternative cost (`CostsPaid.alternative`) of a spell cast for its cleave cost. */
export const CLEAVE = 'cleave';

/** The effect of a spell ability as it is cast for its cleave cost (the cleaved one) or as printed. */
export const effectFor = (def: SpellAbilityDef, cleaved: boolean) => (cleaved && def.cleave !== undefined ? def.cleave : def.effect);

/**
 * CR 702.148a: the text of a spell with cleave as it is read for this cast: cast for its cleave cost the words in square brackets are gone ("Search your library for a
 * card, put it into your hand"); cast for its mana cost they stay and only the brackets go ("for a basic land card, reveal it, put"). Questions and notes of the
 * resolution quote this reading, not the printed one. A spell ability without cleave keeps its text.
 */
export function textFor(def: SpellAbilityDef, cleaved: boolean): string {
  if (def.cleave === undefined) return def.text;
  if (!cleaved) return def.text.replace(/\[([^\]]*)\]/g, '$1');
  return def.text.replace(/(^|\s)\[[^\]]*\]/g, '').replace(/^\s+/, '');
}
