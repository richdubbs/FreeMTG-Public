/**
 * Card names a player may choose (CR 201.4): the name of each face of a split card but not both together (CR 201.4b, 709.4a), a flip card's or an
 * adventurer card's alternative name (CR 201.4c, 201.4f), either face of a double-faced card (CR 201.4d, 712.19), never a token's name unless a card has it.
 */
import { HIDDEN_DEF, type GameView } from '@openmtg/engine';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Closed-list filter: names that start with the query first, then names that contain it (case and accents ignored). */
export function filterNames(options: readonly string[], query: string): string[] {
  const q = norm(query);
  if (!q) return [...options];
  const starts = options.filter((o) => norm(o).startsWith(q));
  const contains = options.filter((o) => !norm(o).startsWith(q) && norm(o).includes(q));
  return [...starts, ...contains];
}

/** std-rx28 (CR 201.3): a land card name or a nonland card name only (ChooseNameDecision.cardKind); a face says it by its type line or its types. */
/** edh-next-146 (CR 201.3): or a creature card name only ('creature', Psychic Paper). */
export type CardKind = 'land' | 'nonland' | 'creature' | 'artifact' | 'nonartifactNonland' | 'noncreatureNonland' | 'nonbasicLand' | 'notBasicLandName'; // edh-e-8: the two after 'creature' (Dispossess, Lost Legacy); edh-e-126: the last three (Council of the Absolute, Alpine Moon, Necromentia)
/** The words of a kind for the search label: "a creature card name", "an artifact card name", "a nonartifact, nonland card name" (as types/card.ts#cardNameKindWords in the engine). */
export function cardKindLabel(kind: CardKind): string {
  if (kind === 'notBasicLandName') return 'a card name other than a basic land card name';
  const adj = kind === 'nonartifactNonland' ? 'nonartifact, nonland' : kind === 'noncreatureNonland' ? 'noncreature, nonland' : kind === 'nonbasicLand' ? 'nonbasic land' : kind;
  return `${/^[aeiou]/.test(adj) ? 'an' : 'a'} ${adj} card name`;
}
type NameFace = { name: string; typeLine?: string; types?: readonly string[] };
const isLandFace = (f: NameFace): boolean => (f.types !== undefined ? f.types.includes('Land') : /\bLand\b/.test(f.typeLine ?? ''));
const isCreatureFace = (f: NameFace): boolean => (f.types !== undefined ? f.types.includes('Creature') : /\bCreature\b/.test(f.typeLine ?? ''));
const isArtifactFace = (f: NameFace): boolean => (f.types !== undefined ? f.types.includes('Artifact') : /\bArtifact\b/.test(f.typeLine ?? ''));
const isBasicLandFace = (f: NameFace): boolean => isLandFace(f) && /\bBasic\b/.test(f.typeLine ?? '');
const fitsKind = (f: NameFace, kind?: CardKind): boolean => kind === undefined || (kind === 'noncreatureNonland' ? !isCreatureFace(f) && !isLandFace(f) : kind === 'nonbasicLand' ? isLandFace(f) && !isBasicLandFace(f) : kind === 'notBasicLandName' ? !isBasicLandFace(f) : kind === 'creature' ? isCreatureFace(f) : kind === 'artifact' ? isArtifactFace(f) : kind === 'nonartifactNonland' ? !isArtifactFace(f) && !isLandFace(f) : isLandFace(f) === (kind === 'land'));

/** The names a card can be named by: each face's name when it has several faces ("Fire", "Ice"; never "Fire // Ice"), else its name; of `kind` only, when given. */
export function nameableNames(card: { name: string; faces: readonly NameFace[] }, kind?: CardKind): string[] {
  if (kind !== undefined) return [...new Set(card.faces.filter((f) => fitsKind(f, kind)).map((f) => (card.faces.length > 1 ? f.name : card.name)))];
  return card.faces.length > 1 ? [...new Set(card.faces.map((f) => f.name))] : [card.name];
}

/** The nameable names of search results that match the query (the server's search also matches rules text), prefix matches first, without repeats. */
export function namesMatching(cards: readonly { name: string; faces: readonly NameFace[] }[], query: string, kind?: CardKind): string[] {
  return filterNames([...new Set(cards.flatMap((c) => nameableNames(c, kind)))], query);
}

/** The names of the cards in this game (offline fallback when the card search is not available): every non-token card definition the view knows. */
export function gameCardNames(view: GameView, kind?: CardKind): string[] {
  const names = Object.values(view.defs)
    .filter((def) => def.id !== HIDDEN_DEF && !def.isToken)
    .flatMap((def) => nameableNames(def, kind));
  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}

/** The names of the cards on the battlefield the viewer can see (no tokens, no face-down permanents), of `kind` only when given: the opponents' first, each part sorted. */
export function battlefieldCardNames(view: GameView, kind?: CardKind): string[] {
  const theirs: string[] = [];
  const mine: string[] = [];
  for (const o of Object.values(view.objects)) {
    if (o.zone !== 'battlefield' || o.kind !== 'card' || o.faceDown) continue;
    const def = view.defs[o.defId];
    if (def === undefined || def.id === HIDDEN_DEF || def.isToken) continue;
    (o.controller === view.viewer ? mine : theirs).push(...nameableNames(def, kind));
  }
  const sorted = (a: string[]) => [...new Set(a)].sort((x, y) => x.localeCompare(y));
  return [...new Set([...sorted(theirs), ...sorted(mine)])];
}

/** The search filter that keeps the server's page of results to cards that can have a name of `kind` (a face of that type), so other cards don't crowd them out. */
export function kindSearchTypes(kind?: CardKind): string | undefined {
  return kind === 'land' || kind === 'nonbasicLand' ? 'land' : kind === 'creature' ? 'creature' : kind === 'artifact' ? 'artifact' : undefined;
}

/**
 * The creature types of the viewer's own cards (their permanents on the battlefield and the cards in their hand, as printed), most common first: a "choose a
 * creature type" question lists these first. A card with every creature type (changeling, CR 702.73a) favours none, so it is not counted.
 */
export function ownCreatureTypes(view: GameView, options: readonly string[]): string[] {
  const allowed = new Set(options);
  const count = new Map<string, number>();
  for (const o of Object.values(view.objects)) {
    const mine = (o.zone === 'battlefield' && o.controller === view.viewer) || (o.zone === 'hand' && o.owner === view.viewer);
    if (!mine || o.faceDown) continue;
    const def = view.defs[o.defId];
    if (def === undefined || def.id === HIDDEN_DEF) continue;
    for (const f of def.faces) {
      if (!(f.types.includes('Creature') || f.types.includes('Kindred')) || f.keywords.includes('Changeling')) continue;
      for (const t of new Set(f.subtypes)) if (allowed.has(t)) count.set(t, (count.get(t) ?? 0) + 1);
    }
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
}
