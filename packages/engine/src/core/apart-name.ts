/**
 * Names that tell objects of one name apart in the log and in labels (CR 707.2, 111.10): a permanent or spell that is not the card it is named as says which
 * card it is ("Kiki-Jiki, Mirror Breaker (card: Phantasmal Image)"), a token copy says so ("Kiki-Jiki, Mirror Breaker (token copy)"). The words match the
 * client's object chips.
 */
import type { ObjectId } from '../types/ids';
import type { Game } from './game';

export function apartName(g: Game, id: ObjectId): string {
  const name = g.nameOf(id);
  const o = g.s.objects[id];
  if (o === undefined || o.faceDown || (o.zone !== 'battlefield' && o.zone !== 'stack')) return name;
  const def = g.s.defs[o.defId];
  if (def === undefined) return name;
  if (o.kind === 'card') return def.name === name || def.faces.some((f) => f.name === name) ? name : `${name} (card: ${def.name})`;
  // the engine's definition of a token copy is a "copy:" one, or the copied card's own (effects/handlers/token-defs.ts)
  const copy = def.id.startsWith('copy:') || (def.layout !== 'token' && !def.faces.some((f) => /\bToken\b/.test(f.typeLine)));
  return o.kind === 'token' && copy ? `${name} (token copy)` : name;
}
