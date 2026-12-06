/**
 * Whose a targeted permanent or spell is, for the log (targets are public, CR 601.2c, 115.1): " (Bob's)" after its name when another player controls an
 * object of the same name in that zone too, and always in a game of three or more players. When the same player has two or more of that name, which one:
 * " (copy)", " (token copy)", " (#2)", " (Bob's, token, #1)". A face-down object or one in another zone: nothing.
 * Also read for the lines that say what happened to a permanent or spell (destroyed, exiled, returned, countered, tapped, dealt damage): read it before the
 * object moves.
 */
import type { ObjectId } from '../types/ids';
import type { Game } from '../core/game';
import type { GameObject } from '../types/state';
import { isCopyPermanent } from '../statics/copy';

const BEFORE = new WeakMap<Game, ReadonlyMap<ObjectId, string>>();

/**
 * Notes whose each of `ids` is before any of them leaves (core/zones.ts#leavingTogether: a board wipe, permanents that die together), so the line of the
 * last one still names whose it was when its twin left first. Returns the function that forgets the note (an outer note is kept).
 */
export function noteWhoseBefore(g: Game, ids: readonly ObjectId[]): () => void {
  const outer = BEFORE.get(g);
  const next = new Map(outer ?? []);
  for (const id of ids) if (!next.has(id)) next.set(id, whoseNow(g, id));
  BEFORE.set(g, next);
  return () => { if (outer !== undefined) BEFORE.set(g, outer); else BEFORE.delete(g); };
}

export function whoseTarget(g: Game, id: ObjectId): string {
  return BEFORE.get(g)?.get(id) ?? whoseNow(g, id);
}

/** As `whoseTarget`, for a line that already names the controller ("Alice attacks with ..."): only which one of theirs it is. */
export function whichOfTheirs(g: Game, id: ObjectId): string {
  return whoseNow(g, id, true);
}

/** As `whoseTarget`, but only beside a twin of the same name, in any number of players: for the source of a line ("Serra Angel (Bob's) deals 4 damage ..."). */
export function whichTwin(g: Game, id: ObjectId): string {
  return whoseNow(g, id, false, true);
}

function whoseNow(g: Game, id: ObjectId, controllerNamed = false, twinsOnly = false): string {
  const o = g.s.objects[id];
  if (o === undefined || (o.zone !== 'battlefield' && o.zone !== 'stack') || o.faceDown === true) return '';
  const index = namesIndex(g);
  const group = index.byName[o.zone].get(g.nameOf(id)) ?? [id];
  const parts: string[] = [];
  // three or more players: always say whose; two: when the other player has one of that name too
  if (!controllerNamed && ((g.s.players.length > 2 && !twinsOnly) || group.some((other) => g.s.objects[other]!.controller !== o.controller))) parts.push(`${g.player(o.controller).name}'s`);
  const mine = group.filter((other) => g.s.objects[other]!.controller === o.controller);
  if (mine.length > 1) {
    // one player has two or more of that name: a copy or a token says so, and those that still read alike are numbered in the order they are in the zone,
    // as the question chips number them ("Serra Angel #2", client prompts/names.ts)
    const tag = index.tag(id);
    const alike = mine.filter((other) => index.tag(other) === tag);
    if (tag !== '') parts.push(tag);
    if (alike.length > 1) parts.push(`#${alike.indexOf(id) + 1}`);
  }
  return parts.length > 0 ? ` (${parts.join(', ')})` : '';
}

interface NamesIndex {
  stamp: string;
  byName: Record<'battlefield' | 'stack', Map<string, ObjectId[]>>;
  tag: (id: ObjectId) => string;
}
const INDEX = new WeakMap<Game, NamesIndex>();

/**
 * The face-up permanents and spells of each name, in zone order, kept until an object, an effect or a timestamp is added or an object leaves the zone (a
 * combat of hundreds of creatures names each one without reading every name again).
 */
function namesIndex(g: Game): NamesIndex {
  const c = g.s.counters;
  const stamp = `${g.s.actionCount}|${c.object}|${c.timestamp}|${c.effect}|${g.s.zones.battlefield.length}|${g.s.zones.stack.length}`;
  const known = INDEX.get(g);
  if (known !== undefined && known.stamp === stamp) return known;
  const byName = { battlefield: new Map<string, ObjectId[]>(), stack: new Map<string, ObjectId[]>() };
  for (const zone of ['battlefield', 'stack'] as const) {
    for (const other of g.s.zones[zone]) {
      const x = g.s.objects[other];
      if (x === undefined || x.faceDown === true) continue;
      const name = g.nameOf(other);
      const list = byName[zone].get(name);
      if (list) list.push(other); else byName[zone].set(name, [other]);
    }
  }
  const tags = new Map<ObjectId, string>();
  const tag = (other: ObjectId): string => {
    let t = tags.get(other);
    if (t === undefined) tags.set(other, (t = kindTag(g, g.s.objects[other]!)));
    return t;
  };
  const next = { stamp, byName, tag };
  INDEX.set(g, next);
  return next;
}

/**
 * "copy" for a copy of a spell or a permanent a copy effect applies to (CR 707.1, 707.10), "token copy" for a token made as a copy of a card (CR 111.10,
 * 707.2), "token" for another token (CR 111.1), '' for a card.
 */
function kindTag(g: Game, o: GameObject): string {
  if (o.kind === 'spellCopy' || o.stack?.isCopy === true || (o.zone === 'battlefield' && isCopyPermanent(g.s, o))) return 'copy';
  if (o.kind !== 'token') return '';
  return isTokenCopy(g, o) ? 'token copy' : 'token';
}

/** A token made as a copy of a card (CR 111.10, 707.2): its name is the card's ("Krenko, Mob Boss"), not a token's ("Goblin Token"). */
export function isTokenCopy(g: Game, o: GameObject): boolean {
  if (o.kind !== 'token') return false;
  const def = g.s.defs[o.defId];
  return def !== undefined && (def.id.startsWith('copy:') || (def.layout !== 'token' && !def.faces.some((f) => /\bToken\b/.test(f.typeLine))));
}
