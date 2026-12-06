/**
 * edh-k-38 (CR 707.12, 201.3; Garth One-Eye): the names of the cards a definition makes copies of by name. An ability that "creates a copy of the card with the chosen name" (a `cast`
 * or `copy` step with `namedCard`) copies a card that is in no zone, so the definition of that card has to come with the card that names it (`CardDef.named`): whoever compiles the
 * card for a game (the server's definitions route) asks this which names to compile and attach. The names are those listed by the card-name choice (`chooseValue`, `what: 'cardName'`,
 * `options`) that keeps the link the copy step reads. A definition with no such step has none.
 */
import type { CardDef } from '../types/card';

type Json = unknown;

const isRec = (v: Json): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Every object in the value that has the given `op`, depth first. */
function steps(v: Json, out: Record<string, Json>[] = []): Record<string, Json>[] {
  if (Array.isArray(v)) for (const x of v) steps(x, out);
  else if (isRec(v)) {
    if (typeof v['op'] === 'string') out.push(v);
    for (const [k, x] of Object.entries(v)) if (k !== 'named') steps(x, out);
  }
  return out;
}

/** The distinct card names (in the order the choices list them) a definition's abilities copy cards by name, or none. */
export function namedCardRefs(def: Pick<CardDef, 'faces'>): string[] {
  const all = steps(def.faces);
  const links = new Set(all.filter((s) => (s['op'] === 'cast' || s['op'] === 'copy') && typeof s['namedCard'] === 'string').map((s) => s['namedCard'] as string));
  if (links.size === 0) return [];
  const names: string[] = [];
  for (const s of all) {
    if (s['op'] !== 'chooseValue' || s['what'] !== 'cardName' || typeof s['link'] !== 'string' || !links.has(s['link']) || !Array.isArray(s['options'])) continue;
    for (const n of s['options']) if (typeof n === 'string' && !names.includes(n)) names.push(n);
  }
  return names;
}
