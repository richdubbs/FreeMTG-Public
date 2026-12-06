/**
 * edh-j-738 (CR 123.1, 123.2, 123.3c, 123.7, 123.8): a compiled Unfinity sticker sheet (a card of the type Stickers whose lines are `stickerLine` abilities) as the sticker sheet a
 * player's game configuration gives them (`PlayerConfig.stickerSheets`, core/create.ts). Pure; fails closed: a sheet with a line that is not understood, or any other card, is no sheet.
 */
import type { AbilityDef, StickerLineDef } from '../types/ability';
import type { CardDef } from '../types/card';
import type { PlayerConfig } from '../core/create';

export type StickerSheetConfig = NonNullable<PlayerConfig['stickerSheets']>[number];

const hasManual = (a: AbilityDef): boolean => a.kind === 'manual' || ('abilities' in a && Array.isArray(a.abilities) && a.abilities.some(hasManual));

/** The sheet of `def`, or null when it is not a sticker sheet or one of its lines is not automated. */
export function stickerSheetOf(def: CardDef): StickerSheetConfig | null {
  const face = def.faces[0];
  if (def.faces.length !== 1 || face === undefined || face.typeLine !== 'Stickers' || face.abilities.length === 0) return null;
  const stickers: NonNullable<StickerSheetConfig['stickers']> = [];
  for (const a of face.abilities) {
    if (a.kind !== 'stickerLine') return null;
    const line: StickerLineDef = a;
    if (!Number.isInteger(line.cost) || line.cost < 1) return null;
    if (line.abilities !== undefined) {
      if (line.abilities.length === 0 || line.abilities.some(hasManual)) return null;
      stickers.push({ kind: 'ability', text: line.text.replace(/^(?:\{TK\})+ -- /i, ''), cost: line.cost, abilities: line.abilities });
    } else if (line.power !== undefined && line.toughness !== undefined) stickers.push({ kind: 'powerToughness', power: line.power, toughness: line.toughness, cost: line.cost });
    else return null;
  }
  return { name: def.name, nameStickers: [], stickers };
}
