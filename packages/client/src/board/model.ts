/**
 * The board's read model: everything the game board shows, derived from a `GameView` (docs/design/m8-client.md "Data flow": the UI renders only views from
 * `viewFor`, never a raw state). Pure functions, no engine calls except the read-only characteristics helpers (`getChars`, `isSummoningSick`) asked through
 * the view. A hidden object (`defId === HIDDEN_DEF`, CR 400.2) is never asked anything: its card back is all the board knows about it.
 */
import {
  FACE_DOWN_DEF_IDS, HIDDEN_DEF, STEP_ORDER, getChars, isByHandKind, isSummoningSick, readingStable, regenerationShieldIndexes, withOwnNameQuoted, withViewSummary,
  type CardDef, type Chars, type GameObject, type GameState, type GameView, type LegalAction, type ObjectId, type PlayerId, type PlayerState, type Step,
} from '@openmtg/engine';
import { faceDownName, isFaceDownObject } from '../cards/objectStatus';
import { gameOf, hookpoints } from '@openmtg/engine';
import { roman } from '../cards/objectStatus';

/** The view as the read-only engine helpers expect a state: the parts a view leaves out are never read by them. Cached per view (the engine caches per state object). */
const AS_STATE = new WeakMap<GameView, GameState>();
export function stateOfView(view: GameView): GameState {
  let s = AS_STATE.get(view);
  if (!s) {
    const { viewer: _viewer, midAction: _midAction, ...rest } = view;
    s = { ...rest, seed: '', rng: [0, 0, 0, 0], suspended: null };
    AS_STATE.set(view, s);
  }
  return s;
}

export function isHidden(o: GameObject): boolean {
  return o.defId === HIDDEN_DEF;
}

/**
 * Performance: what the board reads of a view, kept per view. A view never changes once made (the connection hands out a new
 * view with each change; PacedConnection snapshots them), and every function memoized here is a pure function of the view and its arguments, so each is
 * worked out once per view instead of once per component that asks (a redraw used to ask the engine for the same card's characteristics about six times,
 * each call checking the engine's characteristics cache by walking the whole view).
 */
interface ViewMemo {
  /** `charsOf` of every visible object, filled in one `readingStable` pass on the first question. */
  chars: Map<ObjectId, Chars | null> | null;
  /** `isSummoningSick` of every permanent with known characteristics, filled in one `readingStable` pass. */
  sick: Map<ObjectId, boolean> | null;
  names: Map<ObjectId, string>;
  perms: Map<ObjectId, PermanentInfo>;
  /** Host id -> the battlefield ids attached to it, in battlefield order. */
  attached: Map<ObjectId, ObjectId[]> | null;
  rows: Map<PlayerId, BattlefieldRows>;
  stack: StackItem[] | null;
  targeted: Map<string, ObjectId[]> | null;
}
const MEMO = new WeakMap<GameView, ViewMemo>();
function memoOf(view: GameView): ViewMemo {
  let m = MEMO.get(view);
  if (!m) {
    m = { chars: null, sick: null, names: new Map(), perms: new Map(), attached: null, rows: new Map(), stack: null, targeted: null };
    MEMO.set(view, m);
  }
  return m;
}

/** The characteristics of `id` worked out from the view, corrected with the summary the engine made from the whole game (`GameView.chars`). */
function charsOrNull(view: GameView, s: GameState, id: ObjectId): Chars | null {
  try {
    return withViewSummary(getChars(s, id), view.chars?.[id]);
  } catch {
    return null;
  }
}

/** The characteristics of every visible object of a view, in one engine scope (the characteristics cache is checked once, not once per object). */
function allCharsOf(view: GameView): Map<ObjectId, Chars | null> {
  const out = new Map<ObjectId, Chars | null>();
  const s = stateOfView(view);
  readingStable(s, () => {
    for (const o of Object.values(view.objects)) if (!isHidden(o) && view.defs[o.defId]) out.set(o.id, charsOrNull(view, s, o.id));
  });
  return out;
}

/** The characteristics of a visible object after the layers (CR 613); null for a hidden object or when the engine can't compute them from the view. */
export function charsOf(view: GameView, o: GameObject): Chars | null {
  if (isHidden(o) || !view.defs[o.defId]) return null;
  const m = memoOf(view);
  m.chars ??= allCharsOf(view);
  let c = m.chars.get(o.id);
  if (c === undefined) {
    // Not one of the view's visible objects (the engine answers by id, so this is the question asked before the memo): asked once, then kept.
    c = charsOrNull(view, stateOfView(view), o.id);
    m.chars.set(o.id, c);
  }
  return c;
}

/** Summoning sickness (CR 302.6) of a permanent of the view, worked out for all its permanents in one engine scope. */
function summoningSickOf(view: GameView, o: GameObject, chars: Chars): boolean {
  const m = memoOf(view);
  if (m.sick === null) {
    const sick = new Map<ObjectId, boolean>();
    const s = stateOfView(view);
    readingStable(s, () => {
      for (const id of view.zones.battlefield) {
        const p = view.objects[id];
        const c = p ? charsOf(view, p) : null;
        if (p && c) sick.set(id, sickOrFalse(s, p, c));
      }
    });
    m.sick = sick;
  }
  const hit = view.objects[o.id] === o && charsOf(view, o) === chars ? m.sick.get(o.id) : undefined;
  return hit ?? sickOrFalse(stateOfView(view), o, chars);
}

function sickOrFalse(s: GameState, o: GameObject, chars: Chars): boolean {
  try {
    return isSummoningSick(s, o, chars);
  } catch {
    return false;
  }
}

const NO_IDS: ObjectId[] = [];
/** The permanents attached to an object (Auras, Equipment, Fortifications; CR 301.5, 303.4), in battlefield order, from one index per view. */
export function attachmentsOf(view: GameView, id: ObjectId): readonly ObjectId[] {
  const m = memoOf(view);
  if (m.attached === null) {
    const index = new Map<ObjectId, ObjectId[]>();
    for (const a of view.zones.battlefield) {
      const host = view.objects[a]?.attachedTo;
      if (host === undefined || host === null) continue;
      const list = index.get(host);
      if (list) list.push(a);
      else index.set(host, [a]);
    }
    m.attached = index;
  }
  return m.attached.get(id) ?? NO_IDS;
}

export function defOf(view: GameView, o: GameObject): CardDef | null {
  if (isHidden(o)) return null;
  const own = view.defs[o.defId] ?? null;
  return own ? (copiedDefOf(view, o, own) ?? own) : null;
}

const DEFS_BY_NAME = new WeakMap<GameView['defs'], Map<string, CardDef>>();

/**
 * A permanent or spell that is a copy of a card (Clone, Spark Double, a copied spell) has that card's copiable values: its name, text and picture (CR 707.2,
 * 707.3). Its own definition stays the card it is; the card it copies is found by its name after the layers, among the definitions of the view. Null when
 * the object is not such a copy (its name is one of its own card's, it is face down, or no card of the view has that name: a name-changing effect).
 */
function copiedDefOf(view: GameView, o: GameObject, own: CardDef): CardDef | null {
  if ((o.zone !== 'battlefield' && o.zone !== 'stack') || o.faceDown || o.kind === 'ability' || view.objects[o.id] !== o) return null;
  const chars = charsOf(view, o);
  // A face-up copy of a face-down permanent has its copiable values: a nameless 2/2 creature (CR 707.2, 708.2a), drawn as the face-down profile's
  // definition (with ward {2} for that profile), not as its own card.
  // A copy of a Room with every door locked has no name either (CR 709.5, 709.5b): drawn as the Room its copy effect copied
  if (chars?.name === '' && chars.subtypes.includes('Room')) {
    const room = latestCopiedDef(view, o);
    if (room !== undefined && room.layout === 'split') return room;
  }
  if (chars?.name === '' && own.name !== '') return view.defs[chars.keywords.some((k) => k.keyword === 'ward') ? FACE_DOWN_DEF_IDS.ward2 : FACE_DOWN_DEF_IDS.plain] ?? null;
  const name = chars?.name;
  if (!name || own.name === name || own.faces.some((f) => f.name === name)) return null;
  let byName = DEFS_BY_NAME.get(view.defs);
  if (!byName) {
    byName = new Map();
    for (const d of Object.values(view.defs)) if (d.layout !== 'token' && !byName.has(d.name)) byName.set(d.name, d);
    // a card of several faces ("Akki Lavarunner // Tok-Tok, Volcano Born", "Delver of Secrets // Insectile Aberration") by the name of its front face, and
    // of a flip card's flipped half too: the half drawn follows the copy's own flipped status (CR 707.3, 710.2), while a copy of a back face would be drawn
    // with the copy's own face up, so it is not looked up
    for (const d of Object.values(view.defs)) {
      if (d.layout === 'token' || d.isToken === true || d.faces.length < 2) continue;
      for (const f of d.layout === 'flip' ? d.faces : d.faces.slice(0, 1)) if (f.name !== '' && !byName.has(f.name)) byName.set(f.name, d);
    }
    DEFS_BY_NAME.set(view.defs, byName);
  }
  // a copy of a token (a Clone of a Wolves of the Hunt token, CR 707.2, 111.4): no card has its name; drawn as the token its copy effect copied
  const token = byName.has(name) ? undefined : latestCopiedDef(view, o);
  return byName.get(name) ?? (token !== undefined && token.name === name ? token : null);
}

/** The copiable values of the latest copy effect applying to the object (CR 613.2a, 707.2), if any. */
function latestCopy(view: GameView, o: GameObject) {
  const fx = view.continuousEffects.filter((e) => {
    const a = e.copy !== undefined && 'affects' in e.effect ? e.effect.affects : undefined;
    return a !== undefined && a.ref === 'fixed' && 'objects' in a && a.objects.some((h) => h.id === o.id);
  });
  return fx.length > 0 ? fx[fx.length - 1]!.copy : undefined;
}

/** The definition the latest copy effect applying to the object copies (CR 613.2a, 707.2), if the view has it. */
function latestCopiedDef(view: GameView, o: GameObject): CardDef | undefined {
  const cv = latestCopy(view, o);
  return cv !== undefined ? view.defs[cv.defId] : undefined;
}

/**
 * The face whose copiable values a copy effect gives a permanent (CR 707.2, 707.8: the face that was up on the copied double-faced permanent, the back
 * face of a transformed one too), if the view has it. A Clone of Moonrage Brute is drawn with its own picture (`defOf`), yet its colors and type line are
 * Moonrage Brute's because it is a copy, not because an effect changed them (CR 613.1e, 613.1d).
 */
export function copiedFaceOf(view: GameView, o: GameObject): CardDef['faces'][number] | undefined {
  if (o.zone !== 'battlefield' && o.zone !== 'stack') return undefined;
  const cv = latestCopy(view, o);
  const def = cv !== undefined && Object.hasOwn(view.defs, cv.defId) ? view.defs[cv.defId] : undefined;
  return def?.faces[Math.min(cv!.face, def.faces.length - 1)];
}

/**
 * A token whose definition is a card's (a token copy of a permanent or a card, CR 111.10, 707.2): its picture is that card's own, so the board marks it as a
 * token. A token made from a token definition ("Token Creature — Soldier") is not one: its picture already says token.
 */
export function isTokenCopy(o: GameObject, def: CardDef | null): boolean {
  if (o.kind !== 'token' || !def) return false;
  // the engine's definition of a token copy (effects/handlers/token-defs.ts#tokenDefFromCopied) is a token layout with a "copy:" id
  if (def.id.startsWith('copy:')) return true;
  return def.layout !== 'token' && !def.faces.some((f) => /\bToken\b/.test(f.typeLine));
}

/**
 * A face-down object whose card the viewer may look at (their own face-down permanent or face-down exiled card, CR 708.5, 406.3): drawn as a card back on the
 * board, the real card only in the zoom. Face-down status means nothing in a hand or library (CR 708.2a).
 */
export function isKnownFaceDown(o: GameObject): boolean {
  return !isHidden(o) && o.faceDown === true && o.zone !== 'hand' && o.zone !== 'library';
}

/**
 * The face of a visible object that is up, mirroring the engine's `faceIndexOf` (rules/base-chars.ts): on the stack the cast face, on the battlefield the
 * flipped half of a flip card (CR 710.2) or the face up of a double-faced card (CR 711, 712), the front face everywhere else.
 */
export function shownFace(def: CardDef, o: GameObject): number {
  const last = Math.max(0, def.faces.length - 1);
  switch (o.zone) {
    case 'stack':
      return Math.min(o.stack?.face ?? o.face, last);
    case 'battlefield':
      if (def.layout === 'flip') return o.flipped && last >= 1 ? 1 : 0;
      return Math.min(o.face, last);
    default:
      return 0;
  }
}

/** "1 card", "3 cards". */
export function cardCount(n: number): string {
  return `${n} card${n === 1 ? '' : 's'}`;
}

export function playerName(view: GameView, id: PlayerId): string {
  return view.players.find((p) => p.id === id)?.name ?? id;
}

/** A display name for an object: its name after the layers, the source of an ability, or "Hidden card". */
export function objectName(view: GameView, id: ObjectId): string {
  const names = memoOf(view).names;
  let name = names.get(id);
  if (name === undefined) names.set(id, (name = nameOf(view, id)));
  return name;
}

function nameOf(view: GameView, id: ObjectId): string {
  const o = view.objects[id];
  if (!o) {
    const l = view.lki[id];
    return l ? (l.chars?.name || view.defs[l.object.defId]?.name || 'a card') : 'a card';
  }
  if (isHidden(o)) return o.faceDown ? 'Face-down permanent' : 'Hidden card';
  if (o.kind === 'ability') return `Ability of ${o.stack?.sourceName || view.defs[o.defId]?.name || 'a permanent'}`;
  const def = view.defs[o.defId];
  const chars = charsOf(view, o);
  if (isKnownFaceDown(o)) {
    // CR 708.2a: a face-down permanent is a nameless 2/2 unless effects change it; its controller may look at it (CR 708.5), so the real name follows.
    // M6-11: another player's face-down permanent or spell has the engine's pseudo-definition (no real name in the view): it is named by what is public,
    // how it came to be face down (CR 708.6), never by its card.
    const creature = chars !== null && chars.types.includes('Creature') && chars.power !== undefined && chars.toughness !== undefined;
    if (isFaceDownObject(o)) return faceDownName(view, o, creature ? chars : null);
    const real = def?.name ?? 'a card';
    return creature ? `Face-down ${chars.power}/${chars.toughness} creature (${real})` : `Face-down card (${real})`;
  }
  // `||`, not `??`: a name after the layers can be '' (CR 708.2a), which is no label: a face-up nameless creature (a copy of a face-down one) says so.
  if (chars?.name === '' && (o.zone === 'battlefield' || o.zone === 'stack')) return namelessName(chars);
  return chars?.name || (def ? def.faces[shownFace(def, o)]?.name : undefined) || def?.name || 'a card';
}

/** The label of a face-up object with no name (a copy of a face-down permanent, CR 707.2, 708.2a): what it is, as a face-down one is named. */
export function namelessName(chars: Chars): string {
  const creature = chars.types.includes('Creature') && chars.power !== undefined && chars.toughness !== undefined;
  return creature ? `Nameless ${chars.power}/${chars.toughness} creature` : 'Nameless permanent';
}

/** Name of a player or an object. */
export function targetName(view: GameView, id: string): string {
  return view.players.some((p) => p.id === id) ? playerName(view, id) : objectName(view, id);
}

/**
 * Which player sits at the bottom: the viewer; for a spectator view (hot-seat hand-off, CR 400.2) `stay` when given (the player who sat there a moment ago,
 * so the table does not turn around while the last move plays out), else the active player. The others sit at the top in turn order starting after the
 * bottom player.
 */
export function seating(view: GameView, stay?: PlayerId | null): { bottom: PlayerState; top: PlayerState[] } {
  const id = view.viewer ?? (stay && view.players.some((p) => p.id === stay) ? stay : view.turn.activePlayer);
  const i = Math.max(0, view.players.findIndex((p) => p.id === id));
  const order = [...view.players.slice(i), ...view.players.slice(0, i)];
  return { bottom: order[0]!, top: order.slice(1) };
}

// ---- permanents ------------------------------------------------------------------------------------------------------------------

export interface CombatRole {
  /** Attacking (CR 508.1): what it attacks (a player or a planeswalker or battle), null once that left combat (CR 506.4c). */
  attacking?: { defender: string | null; blocked: boolean; /** CR 702.22c: the band it attacks in, when it was declared in one. */ band?: number; /** The player it attacked, when that player has left the game. */ leftPlayer?: PlayerId };
  /** Blocking (CR 509.1): the attackers it blocks. */
  blocking?: ObjectId[];
}

export function combatRole(view: GameView, id: ObjectId): CombatRole {
  const c = view.combat;
  if (!c) return {};
  const role: CombatRole = {};
  const a = c.attackers.find((x) => x.id === id);
  if (a) role.attacking = { defender: a.defender, blocked: a.blocked, ...(a.band !== undefined ? { band: a.band } : {}) };
  if (a && a.defender === null && a.defendingPlayer && view.players.some((p) => p.id === a.defendingPlayer && (p.left !== undefined || p.hasLost))) role.attacking!.leftPlayer = a.defendingPlayer;
  const b = c.blockers.find((x) => x.id === id);
  if (b) role.blocking = [...b.blocking];
  return role;
}

export interface PermanentInfo {
  id: ObjectId;
  obj: GameObject;
  hidden: boolean;
  name: string;
  chars: Chars | null;
  isLand: boolean;
  isCreature: boolean;
  /** CR 302.6: a creature that came under its controller's control since their most recent turn began (and has no haste). */
  summoningSick: boolean;
  combat: CombatRole;
  /** Auras, Equipment and Fortifications attached to it (CR 301.5, 303.4). */
  attachments: ObjectId[];
  /** Regeneration shields on it not used yet (CR 701.19a): public, like the effects that made them. */
  regenShields: number;
}

/** The board's facts about a permanent; kept per view (the same object for every component that asks about the view's own object). */
export function permanentInfo(view: GameView, o: GameObject): PermanentInfo {
  const perms = memoOf(view).perms;
  const hit = perms.get(o.id);
  if (hit && hit.obj === o) return hit;
  const info = permanentInfoOf(view, o);
  if (view.objects[o.id] === o) perms.set(o.id, info);
  return info;
}

function permanentInfoOf(view: GameView, o: GameObject): PermanentInfo {
  const chars = charsOf(view, o);
  const sick = chars ? summoningSickOf(view, o, chars) : false;
  return {
    id: o.id,
    obj: o,
    hidden: isHidden(o),
    name: objectName(view, o.id),
    chars,
    isLand: chars?.types.includes('Land') ?? false,
    isCreature: chars?.types.includes('Creature') ?? false,
    summoningSick: sick,
    combat: combatRole(view, o.id),
    attachments: attachmentsOf(view, o.id) as ObjectId[],
    regenShields: regenShieldsOf(view, o.id),
  };
}

/**
 * The unused regeneration shields on a permanent (CR 701.19a), as the engine finds the ones a destruction would use (rules/destroy.ts): each shield counts
 * its uses left.
 */
export function regenShieldsOf(view: GameView, id: ObjectId): number {
  const s = stateOfView(view);
  if (!s.objects[id]) return 0;
  return regenerationShieldIndexes(s, id).reduce((n, i) => {
    const e = s.continuousEffects[i]!;
    const uses = e.effect.s === 'replace' ? e.effect.shield?.uses : undefined;
    return n + (e.usesLeft ?? (typeof uses === 'number' ? uses : 1));
  }, 0);
}

export interface BattlefieldRows {
  creatures: PermanentInfo[];
  lands: PermanentInfo[];
  others: PermanentInfo[];
}

/**
 * A player's permanents split into the battlefield's groups: the main line holds only creatures (a land creature too, and a
 * permanent whose characteristics are unknown), the lands sit at the left of the row behind it, and every other permanent (artifacts, enchantments,
 * planeswalkers, battles) at the right of that row. Attachments are listed under their host instead of on their own, so an Aura or Equipment on a creature
 * stays with it on the main line.
 */
export function battlefieldRows(view: GameView, player: PlayerId): BattlefieldRows {
  const rows = memoOf(view).rows;
  let r = rows.get(player);
  if (!r) rows.set(player, (r = rowsOf(view, player)));
  return r;
}

function rowsOf(view: GameView, player: PlayerId): BattlefieldRows {
  const creatures: PermanentInfo[] = [];
  const lands: PermanentInfo[] = [];
  const others: PermanentInfo[] = [];
  for (const id of view.zones.battlefield) {
    const o = view.objects[id];
    if (!o || o.controller !== player) continue;
    // Attached to a permanent that is on the battlefield: shown with its host (an Aura on another player's creature stays with that creature).
    if (o.attachedTo && view.objects[o.attachedTo]?.zone === 'battlefield') continue;
    const info = permanentInfo(view, o);
    (info.isCreature || !info.chars ? creatures : info.isLand ? lands : others).push(info);
  }
  return { creatures: tokensTogether(creatures), lands: byName(lands), others: tokensTogether(byName(others)) };
}

/**
 * The lands and the other permanents gathered by name, so the same card is found in one place in a crowded row: the names in the order their first
 * permanent arrived (a new card joins its name's group and the groups keep their places), and in each name the untapped ones before the tapped ones
 * (CR 701.26a), each part in battlefield order. The creatures keep battlefield order: a new creature is added at the end.
 */
export function byName(cards: readonly PermanentInfo[]): PermanentInfo[] {
  const groups = new Map<string, PermanentInfo[]>();
  for (const p of cards) {
    const g = groups.get(p.name);
    if (g) g.push(p);
    else groups.set(p.name, [p]);
  }
  return [...groups.values()].flatMap((g) => [...g.filter((p) => !p.obj.tapped), ...g.filter((p) => p.obj.tapped)]);
}

/**
 * A permanent that may be drawn in a pile with its neighbours of the same key in its row: same name, same kind (card or token), the same tapped state,
 * and nothing that sets it apart (no counters, nothing attached, not face down or hidden, the same Class level and Case state). Null for a permanent that is always drawn on its own.
 */
export function pileKey(p: PermanentInfo): string | null {
  const o = p.obj;
  if (p.hidden || o.faceDown || p.attachments.length > 0 || o.damage > 0) return null;
  if (Object.values(o.counters ?? {}).some((n) => n > 0)) return null;
  // a Class's level and a Case's solved designation set it apart too (CR 716.2b, 719.3b): a pile shows only its top card's level or marker
  return `${o.kind}|${p.name}|${o.tapped ? 'T' : 'U'}|${o.classLevel ?? 1}|${o.solved === true ? 'S' : ''}`;
}

/**
 * Each card's place in a pile of identical permanents next to each other (`pileKey`): `tucked` for every card of a pile but the first (it covers most of
 * the card before it, which shows a strip), and the pile's size on its last card, the one shown whole.
 */
export function pileRuns(cards: readonly PermanentInfo[]): { tucked: boolean; count: number }[] {
  const out = cards.map(() => ({ tucked: false, count: 1 }));
  let start = 0;
  for (let i = 1; i <= cards.length; i++) {
    const key = i < cards.length ? pileKey(cards[i]!) : null;
    if (key !== null && key === pileKey(cards[start]!)) continue;
    const n = i - start;
    if (n > 1 && pileKey(cards[start]!) !== null) {
      for (let j = start + 1; j < i; j++) out[j]!.tucked = true;
      out[i - 1]!.count = n;
    }
    start = i;
  }
  return out;
}

/**
 * What tells a token apart from another on the board (CR 111.1): its name and definition, power and toughness, counters, damage, tapped or not, summoning
 * sickness and its part in combat. Null for a card, a token with something attached, or one whose characteristics are hidden: those are never moved.
 */
export function tokenPileKey(info: PermanentInfo): string | null {
  const o = info.obj;
  if (o.kind !== 'token' || info.hidden || !info.chars || info.attachments.length > 0) return null;
  const counters = Object.entries(o.counters ?? {}).filter(([, n]) => n).sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify([info.name, o.defId, info.chars.power, info.chars.toughness, counters, o.damage ?? 0, !!o.tapped, info.summoningSick, info.combat]);
}

/**
 * Identical tokens side by side: a token made after other permanents moves next to the last token like it, so twelve Soldiers made over three turns read
 * as one run instead of being scattered among the Beasts and Spirits made in between. Cards and tokens unlike any earlier one keep their order.
 */
export function tokensTogether(row: PermanentInfo[]): PermanentInfo[] {
  const out: PermanentInfo[] = [];
  const lastOf = new Map<string, PermanentInfo>();
  for (const info of row) {
    const key = tokenPileKey(info);
    const prev = key === null ? undefined : lastOf.get(key);
    if (prev) out.splice(out.indexOf(prev) + 1, 0, info);
    else out.push(info);
    if (key !== null) lastOf.set(key, info);
  }
  return out;
}

/** Up to this many identical tokens are shown individually; more than this collapse into one stacked card with a count badge (`×N`). */
export const TOKEN_STACK_THRESHOLD = 5;

export interface StackedPermanent {
  /** The visible representative permanent for this slot. */
  card: PermanentInfo;
  /** How many identical tokens are collapsed into this slot (1 for individual cards/tokens, > TOKEN_STACK_THRESHOLD for a collapsed token stack). */
  stackCount: number;
  /** All object IDs represented by this slot. */
  ids: ObjectId[];
}

export interface TokenStackContext {
  selected?: ReadonlySet<string>;
  selectable?: ReadonlySet<string>;
  playable?: ReadonlySet<ObjectId>;
  targeted?: ReadonlyMap<string, ObjectId[]>;
  marks?: Readonly<Record<string, string>>;
}

/**
 * Collapses contiguous runs of more than `TOKEN_STACK_THRESHOLD` (5) identical tokens into a single stacked slot with `stackCount`.
 * Tokens targeted on the stack stay individual so target arrows remain exact; tokens differing in selection/highlight/mark state stay separate
 * so clicking a stack peels one off cleanly (and selecting all merges them into one selected stack).
 */
export function collapseTokenRuns(cards: readonly PermanentInfo[], ctx?: TokenStackContext): StackedPermanent[] {
  const keyOf = (p: PermanentInfo): string | null => {
    const base = tokenPileKey(p);
    if (base === null) return null;
    if (ctx?.targeted?.has(p.id)) return null;
    const sel = ctx?.selected?.has(p.id) ? '1' : '0';
    const able = ctx?.selectable?.has(p.id) ? '1' : '0';
    const play = ctx?.playable?.has(p.id) ? '1' : '0';
    const mark = ctx?.marks?.[p.id] ?? '';
    return `${base}|${sel}${able}${play}|${mark}`;
  };
  const out: StackedPermanent[] = [];
  let i = 0;
  while (i < cards.length) {
    const k = keyOf(cards[i]!);
    if (k === null) {
      out.push({ card: cards[i]!, stackCount: 1, ids: [cards[i]!.id] });
      i++;
      continue;
    }
    let end = i + 1;
    while (end < cards.length && keyOf(cards[end]!) === k) end++;
    const count = end - i;
    if (count > TOKEN_STACK_THRESHOLD) {
      out.push({ card: cards[i]!, stackCount: count, ids: cards.slice(i, end).map((x) => x.id) });
    } else {
      for (let j = i; j < end; j++) out.push({ card: cards[j]!, stackCount: 1, ids: [cards[j]!.id] });
    }
    i = end;
  }
  return out;
}

// ---- the stack -------------------------------------------------------------------------------------------------------------------

export interface StackItem {
  id: ObjectId;
  kind: 'spell' | 'activated' | 'triggered';
  name: string;
  /** The ability's text ("~" replaced by its source's name), or the spell's rules text. */
  text: string;
  controller: PlayerId;
  /** Chosen targets in announcement order (CR 601.2c): object or player ids. */
  targets: string[];
  x?: number;
  isCopy: boolean;
  /** How a spell was cast, when it was not for its mana cost alone: its alternative cost ("evoke") and kicker (CR 601.2b, 118.9). */
  castWith?: string;
  /** The texts of the modes chosen for a modal spell or ability (CR 700.2a, 603.3c: chosen as it is put on the stack, and public). */
  chosenModes?: string[];
  /** The amount each target gets of a divided effect ("3 damage divided as you choose", CR 601.2d), parallel to `targets`; undefined for a target with no share. */
  amounts?: (number | undefined)[];
  /** The player who chose the modes when it was not the controller ("An opponent chooses one --", CR 700.2e). */
  modeChooser?: PlayerId;
  /** Of a storm trigger ("copy it for each spell cast before it this turn", CR 702.40a): the spells cast before its spell this turn, by all players, so the copies it makes. */
  stormCount?: number;
  /** An attack trigger: the attacking creature that triggered it and what that creature attacks (CR 508.1, 603.2), so "the player it's attacking" or "defending player" is named. */
  attack?: { attacker: ObjectId; defender: string };
  /** Of a trigger on damage dealt whose text says "that much" or "that many" (Boros Reckoner, Spitemare, Brash Taunter): the damage dealt in the event, the amount it uses (CR 603.2, 120.3). */
  thatMuch?: number;
  /** Why the spell can't be countered (CR 101.2, 701.6a): its own text, a static ability of another object, or the mana spent on it (CR 106.6). */
  cantBeCountered?: string;
  /** Of a Saga's chapter ability, which chapter triggered ("Chapter II"), and on the final chapter that the Saga is sacrificed afterwards (CR 715.2c, 715.4, 704.5s). */
  chapter?: string;
  /** Of an ability whose source has left the battlefield (it died, or was sacrificed to pay for it): that it is gone and what it was as it last existed (CR 400.7, 608.2h). */
  sourceGone?: string;
  /** Of an activated ability: the other permanents sacrificed to pay for it, as they last existed ("the sacrificed creature's power", CR 602.2b, 608.2h). */
  sacrificed?: string[];
  /** Of a triggered ability that triggered an additional time (CR 603.2d), why: "Triggered an additional time because of Panharmonicon". */
  extraTrigger?: string;
  /**
   * Of an inherent triggered ability of the monarch or the initiative (CR 726.2, 727.2: they have no source): the player it is for and what that player
   * does, so a multiplayer table sees who takes the designation or draws, not only the player who controls the trigger (the old monarch, for a steal).
   */
  designation?: { player: PlayerId; does: string };
  /** Of an activated or triggered ability: the object it comes from (CR 113.7, 603.3a), so the table can mark that card while the ability waits. */
  sourceId?: ObjectId;
  /** Of an ability whose source is a card in a graveyard or in exile (Bloodghast, Prized Amalgam, suspend): where that card is ("Bloodghast is in Alice's graveyard."). */
  sourceWhere?: string;
}

/**
 * The announced division of each target (CR 601.2d), parallel to the flattened targets. The division is kept by target-word id, and the view does not say
 * which group of targets a word id is; a division is placed on the one group of targets of its length (in practice a spell divides among one group), and left
 * out when that is ambiguous.
 */
function divisionAmounts(groups: readonly (readonly unknown[])[], division: Record<string, number[]> | undefined): (number | undefined)[] | undefined {
  if (!division) return undefined;
  const per: (number[] | undefined)[] = groups.map(() => undefined);
  for (const shares of Object.values(division)) {
    const fits = groups.map((g, i) => (g.length === shares.length && per[i] === undefined ? i : -1)).filter((i) => i >= 0);
    if (fits.length === 1) per[fits[0]!] = shares;
  }
  if (per.every((p) => p === undefined)) return undefined;
  return groups.flatMap((g, i) => g.map((_, j) => per[i]?.[j]));
}

/** "Cast with evoke", "Kicked": an alternative cost by its name (one of the engine's own names, a permission's, is "an alternative cost") and kicker. */
function castWithText(paid: { alternative?: string; kicked?: number; additional?: string[] } | undefined): string | undefined {
  if (!paid) return undefined;
  const bits: string[] = [];
  const alt = paid.alternative?.replace(/:\d+$/, '');
  if (alt) bits.push(/^[a-z][a-z' -]*$/.test(alt) && alt !== 'granted' && alt !== 'alternative' ? `Cast with ${alt}` : 'Cast for an alternative cost');
  if (paid.kicked) bits.push(paid.kicked > 1 ? `Kicked ${paid.kicked} times` : 'Kicked');
  // a named optional additional cost that was paid (buyback, entwine, bargain, offspring, squad; CR 601.2b, 118.8): kicker is counted above
  const named = new Map<string, number>();
  for (const n of paid.additional ?? []) if (!/^(?:multi)?kicker(?::\d+)?$/.test(n) && n !== 'additional' && n !== 'splice') named.set(n, (named.get(n) ?? 0) + 1); // splice: splicedText names the cards
  for (const [n, times] of named) {
    const words = n.replace(/:\d+$/, '').replace(/([a-z])([A-Z])/g, (_, a: string, b: string) => `${a} ${b.toLowerCase()}`);
    if (!/^[a-z][a-z' -]*$/.test(words)) continue;
    const note = words === 'buyback' ? ': returns to its owner\'s hand as it resolves' : '';
    bits.push(`Paid ${words}${times > 1 ? ` ${times} times` : ''}${note}`);
  }
  return bits.length ? bits.join(', ') : undefined;
}

/** CR 702.47b: the cards spliced onto a spell and the text each adds, which the spell's card picture does not show (a copy has them too, CR 707.10). */
function splicedText(spliced: readonly { name: string; text: string }[] | undefined): string | undefined {
  if (!spliced?.length) return undefined;
  return `Spliced onto it: ${spliced.map((c) => `${c.name} ("${c.text.replace(/[~¤]/g, c.name)}")`).join(', ')}`;
}

function abilityText(view: GameView, o: GameObject): string {
  const st = o.stack;
  if (!st) return '';
  const source = st.sourceName ?? view.defs[o.defId]?.name ?? '';
  let text = st.inline?.text;
  if (text === undefined && st.abilityRef && (st.abilityRef.source === 'printed' || st.abilityRef.source === 'keyword')) {
    text = view.defs[o.defId]?.faces[st.abilityRef.face]?.abilities[st.abilityRef.index]?.text;
  }
  text = text?.replace(/--/g, '—'); // the parser's normalized "--" is the em dash the card prints ("Cycling—Pay 2 life.")
  return quotedSelf(view, text ?? '', source).replace(/[~¤]/g, source); // r4-static: "¤", the card's own name inside a quoted ability it grants
}

/**
 * A "~" inside a quoted ability is the object that has that ability (the token a trigger creates: the Pest's "When this token dies, you gain 1 life.", CR
 * 201.5), not the source: it reads as the Oracle text of the source's card words it ("this token"), as the engine's log line does.
 */
function quotedSelf(view: GameView, text: string, source: string): string {
  if (!text.includes('"')) return text;
  const oracle = Object.values(view.defs).filter((def) => def.name === source || def.faces.some((f) => f.name === source)).flatMap((def) => def.faces.map((f) => f.oracleText ?? ''));
  return withOwnNameQuoted(text, source, oracle);
}

/** The stack, top first (CR 405.2: the last object put on it is on top). Kept per view: callers must not change the list. */
/** The attacker and what it attacks of an `attacks` trigger event (CR 508.1, 603.2): the planeswalker or battle it attacks, else the player. */
function attackOfEvent(ev: NonNullable<GameObject['stack']>['event'] | undefined): StackItem['attack'] {
  if (ev?.ev !== 'attacks') return undefined;
  const roles = ev.roles as Partial<Record<string, { objects?: { id: ObjectId }[]; players?: PlayerId[] }>>;
  const attacker = (roles['attacker'] ?? roles['subject'])?.objects?.[0]?.id;
  const defender = roles['defender']?.objects?.[0]?.id ?? roles['defender']?.players?.[0] ?? ev.defendingPlayer;
  return attacker !== undefined && defender !== undefined ? { attacker, defender } : undefined;
}

/** The damage dealt in a damage event that a trigger reading "that much" / "that many" uses (CR 120.3, 603.2); undefined for any other event or text. */
function thatMuchOf(ev: NonNullable<GameObject['stack']>['event'] | undefined, text: string): number | undefined {
  if (ev?.ev !== 'damage' || typeof ev.amount !== 'number' || !/\bthat (much|many)\b/i.test(text)) return undefined;
  return ev.amount;
}

/** The player and the action of a monarch or initiative trigger (core/designations.ts makes them with the player fixed in their one step). */
function designationOf(st: GameObject['stack'] | undefined): StackItem['designation'] {
  if (st?.sourceId !== 'rule:monarch' && st?.sourceId !== 'rule:initiative') return undefined;
  const step = (st.inline as { effect?: { steps?: unknown[] } } | undefined)?.effect?.steps?.[0] as { op?: string; what?: string; action?: string; who?: { ref?: string; players?: PlayerId[] } } | undefined;
  const player = step?.who?.ref === 'fixed' ? step.who.players?.[0] : undefined;
  if (player === undefined) return undefined;
  const does = step?.op === 'draw' ? 'draws a card' : step?.op === 'designate' && step.what === 'monarch' ? 'becomes the monarch'
    : step?.op === 'designate' && step.what === 'initiative' ? 'takes the initiative' : step?.op === 'action' && step.action === 'venture' ? 'ventures into Undercity' : undefined;
  return does !== undefined ? { player, does } : undefined;
}

export function stackItems(view: GameView): StackItem[] {
  const m = memoOf(view);
  return (m.stack ??= stackItemsOf(view));
}

function stackItemsOf(view: GameView): StackItem[] {
  const out: StackItem[] = [];
  for (const id of [...view.zones.stack].reverse()) {
    const o = view.objects[id];
    if (!o) continue;
    const st = o.stack;
    const kind = st?.kind ?? (o.kind === 'ability' ? 'activated' : 'spell');
    const def = defOf(view, o);
    const face = st?.face ?? o.face;
    // M6-11, CR 708.2a, 708.4: a face-down spell is a nameless 2/2 creature spell with no text (another player's has only the pseudo-definition).
    const faceDown = kind === 'spell' && isFaceDownObject(o);
    const item: StackItem = {
      id,
      kind,
      // a fused split spell is both halves, named "Wear // Tear" (CR 702.102c, 709.4)
      name: faceDown ? objectName(view, id) : kind === 'spell' ? ((st?.fused === true ? def?.name : def?.faces[face]?.name) || objectName(view, id)) : (st?.sourceName ?? def?.name ?? 'an ability'),
      text: faceDown ? '' : kind === 'spell' ? (def?.faces[face]?.oracleText ?? '') : abilityText(view, o),
      controller: o.controller,
      targets: (st?.targets ?? []).flat().map((t) => t.id),
      isCopy: st?.isCopy === true || o.kind === 'spellCopy',
    };
    // an ability shows an X only when its text has one (CR 107.3): a cast or turned-face-up trigger carries the event's X even when it reads none
    if (st?.x !== undefined && (kind === 'spell' || item.text === '' || /\bX\b/.test(item.text))) item.x = st.x; // a cast trigger keeps the spell's X for the rules (cascade has none to show)
    // an ability of a source that shares its name with another permanent: the modes its source has used tell the two apart (the board shows them, CR 700.2)
    const src = kind !== 'spell' && st?.sourceId !== undefined ? view.objects[st.sourceId] : undefined;
    const srcDef = src ? defOf(view, src) : undefined;
    const used = src && srcDef && src.zone === 'battlefield' && view.zones.battlefield.some((b) => b !== src.id && objectName(view, b) === objectName(view, src.id)) ? usedModes(srcDef, src) : null;
    if (used !== null) item.name = `${item.name} (modes used: ${used.numbers.join(', ')})`;
    const chosen = chosenModeTexts(st, kind === 'spell' ? def?.faces[face]?.abilities.find((a) => a.kind === 'spell') : st?.inline ?? printedAbility(srcDef ?? def, st?.abilityRef), item.name);
    if (chosen !== undefined) item.chosenModes = chosen;
    if (chosen !== undefined && st?.modeChooser !== undefined && st.modeChooser !== o.controller) item.modeChooser = st.modeChooser;
    const amounts = divisionAmounts(st?.targets ?? [], st?.division);
    if (amounts !== undefined) item.amounts = amounts;
    const castWith = [kind === 'spell' && !item.isCopy ? castWithText(st?.costsPaid) : undefined, kind === 'spell' ? splicedText(st?.splice) : undefined].filter((t) => t !== undefined).join(', ') || undefined; // a copy was not cast (CR 707.10), but has the spliced text
    if (castWith !== undefined) item.castWith = castWith;
    const before = st?.event?.spellsBefore;
    if (kind === 'triggered' && typeof before === 'number' && (st?.keywordId === 'storm' || /\beach other spell that was cast before it this turn\b/i.test(item.text))) item.stormCount = before; // only storm counts every player's spells of every type: "each other instant and sorcery spell you've cast before it" counts fewer
    const attack = kind === 'triggered' ? attackOfEvent(st?.event) : undefined;
    if (attack !== undefined) item.attack = attack;
    const thatMuch = kind === 'triggered' ? thatMuchOf(st?.event, item.text) : undefined;
    if (thatMuch !== undefined) item.thatMuch = thatMuch;
    const uncounterable = kind === 'spell' && !faceDown ? cantBeCounteredText(view, id) : undefined;
    if (uncounterable !== undefined) item.cantBeCountered = uncounterable;
    const designation = kind === 'triggered' ? designationOf(st) : undefined;
    if (designation !== undefined) item.designation = designation;
    if (kind === 'triggered' && st?.chapter !== undefined) item.chapter = `Chapter ${roman(st.chapter)}${st.finalChapter === true ? ' (final chapter): the Saga is sacrificed after this resolves' : ''}`;
    const gone = kind !== 'spell' ? sourceGoneText(view, st?.sourceId, st?.costsPaid?.sacrificed ?? []) : undefined;
    if (gone !== undefined) item.sourceGone = gone;
    const sacrificed = kind === 'activated' ? (st?.costsPaid?.sacrificed ?? []).filter((s) => s !== st?.sourceId) : [];
    if (sacrificed.length > 0) item.sacrificed = sacrificed.map((s) => lastKnownName(view, s));
    if (kind !== 'spell' && st?.sourceId !== undefined && view.objects[st.sourceId] !== undefined) item.sourceId = st.sourceId;
    const where = kind !== 'spell' && gone === undefined ? sourceWhereText(view, st?.sourceId) : undefined;
    if (where !== undefined) item.sourceWhere = where;
    if (kind === 'triggered' && st?.extraBy !== undefined) item.extraTrigger = `Triggered an additional time because of ${st.extraBy}`;
    out.push(item);
  }
  return out;
}

/** An object that has left the battlefield, as the viewer may know it last existed (CR 608.2h): the source's last known characteristics, or undefined. */
export function lastKnownChars(view: GameView, id: ObjectId | undefined): Chars | null | undefined {
  if (id === undefined || view.objects[id]?.zone === 'battlefield') return undefined;
  const l = view.lki[id];
  if (l === undefined || l.leftZone !== 'battlefield') return undefined;
  return l.object.faceDown ? null : l.chars;
}

/** A permanent that has left, by name, with its power and toughness when it was a creature ("Festering Goblin (1/1)"). */
function lastKnownName(view: GameView, id: ObjectId): string {
  const c = lastKnownChars(view, id);
  const pt = c && c.types.includes('Creature') && c.power !== undefined && c.toughness !== undefined ? ` (${c.power}/${c.toughness})` : '';
  return `${objectName(view, id)}${pt}`;
}

/** "Bloodghast is in Alice's graveyard." for an ability whose source is a public card in a graveyard or face up in exile; undefined otherwise. */
function sourceWhereText(view: GameView, id: ObjectId | undefined): string | undefined {
  const o = id !== undefined ? view.objects[id] : undefined;
  if (!o || id === undefined || (o.zone !== 'graveyard' && o.zone !== 'exile') || o.faceDown) return undefined;
  return `${objectName(view, id)} is ${o.zone === 'graveyard' ? `in ${playerName(view, o.owner)}'s graveyard` : 'in exile'}.`;
}

/** Every permanent or card whose activated or triggered ability is on the stack, with those abilities (top first). */
export function sourcedBy(view: GameView): Map<ObjectId, ObjectId[]> {
  const m = new Map<ObjectId, ObjectId[]>();
  for (const item of stackItems(view)) if (item.sourceId !== undefined) m.set(item.sourceId, [...(m.get(item.sourceId) ?? []), item.id]);
  return m;
}

/** "Dreadhorde Butcher is no longer on the battlefield; the ability uses it as it last existed (3/3)." Undefined while the source is still there. */
function sourceGoneText(view: GameView, id: ObjectId | undefined, sacrificed: readonly ObjectId[]): string | undefined {
  const c = lastKnownChars(view, id);
  if (c === undefined || id === undefined) return undefined;
  const pt = c && c.types.includes('Creature') && c.power !== undefined && c.toughness !== undefined ? ` (${c.power}/${c.toughness})` : '';
  const how = sacrificed.includes(id) ? 'was sacrificed to pay for this ability' : 'is no longer on the battlefield';
  return `${objectName(view, id)} ${how}; the ability uses it as it last existed${pt}.`;
}

/**
 * Why a spell on the stack can't be countered (CR 101.2, 701.6a, 106.6), as the engine's counter step judges it with no counterspell named; undefined when it
 * can be. "Not allowed: " is dropped from the engine's denial so the line reads as a statement.
 */
function cantBeCounteredText(view: GameView, id: ObjectId): string | undefined {
  try {
    const denial = hookpoints.canBeCountered(gameOf(stateOfView(view)), id);
    return denial ? denial.message.replace(/^Not allowed: /, '') : undefined;
  } catch {
    return undefined;
  }
}

/** A copy effect applies to the permanent (CR 707.2, 613.2a: a layer 1 copy record that names it). */
export function isCopyingObject(view: GameView, id: ObjectId): boolean {
  return view.continuousEffects.some((r) => {
    if (r.copy === undefined) return false;
    const affects = r.effect.s === 'continuous' ? r.effect.affects : undefined;
    return affects !== undefined && 'ref' in affects && affects.ref === 'fixed' && 'objects' in affects && affects.objects.some((h) => h.id === id);
  });
}

/**
 * What a permanent a copy effect applies to really is (CR 707.2, 613.2a), as one line: the object it copies, how long ("until end of turn": Cytoshape,
 * CR 611.2a, 514.2) and the card it really is when that differs ("Copy of Shivan Dragon until end of turn (card: Llanowar Elves)"). Its picture and name are
 * the copied object's, so this is all that tells it from the real one and says it changes back. The latest copy effect wins (CR 613.7). Null when none applies.
 */
export function copyEffectText(view: GameView, o: GameObject): string | null {
  if (o.zone !== 'battlefield' || o.faceDown) return null;
  let latest: (typeof view.continuousEffects)[number] | undefined;
  for (const r of view.continuousEffects) {
    if (r.copy === undefined) continue;
    const affects = r.effect.s === 'continuous' ? r.effect.affects : undefined;
    if (affects === undefined || !('ref' in affects) || affects.ref !== 'fixed' || !('objects' in affects) || !affects.objects.some((h) => h.id === o.id)) continue;
    if (!latest || r.timestamp >= latest.timestamp) latest = r;
  }
  if (!latest?.copy) return null;
  const copiedDef = view.defs[latest.copy.defId];
  const faceDownCopy = latest.copy.defId === FACE_DOWN_DEF_IDS.plain || latest.copy.defId === FACE_DOWN_DEF_IDS.ward2;
  const copied = faceDownCopy ? 'a face-down permanent' : copiedDef?.faces[latest.copy.face]?.name || copiedDef?.name || 'another permanent';
  const d = latest.duration.d;
  const until = d === 'endOfTurn' ? ' until end of turn' : d === 'endOfCombat' ? ' until end of combat' : '';
  const card = o.kind === 'card' ? view.defs[o.defId]?.name : undefined;
  const real = card && card !== copied ? ` (card: ${card})` : '';
  return `Copy of ${copied}${until}${real}`;
}

/** The printed ability a stack object's ability reference names (CR 113.7), if any. */
function printedAbility(def: CardDef | null | undefined, ref: { source: string; face: number; index: number } | undefined): unknown {
  return def && ref?.source === 'printed' && ref.index >= 0 ? def.faces[ref.face]?.abilities[ref.index] : undefined;
}

/** The texts of the modes chosen for a stack object (CR 700.2a), "~" replaced by its name; undefined when none were chosen or the modes can't be read. */
function chosenModeTexts(st: { modes?: number[] } | undefined, ability: unknown, name: string): string[] | undefined {
  const options = (ability as { effect?: { modes?: { options?: { text: string }[] } } } | undefined)?.effect?.modes?.options;
  if (!st?.modes || st.modes.length === 0 || !options) return undefined;
  const texts = st.modes.map((i) => options[i]?.text).filter((t): t is string => typeof t === 'string');
  return texts.length === st.modes.length ? texts.map((t) => t.replace(/~/g, name)) : undefined;
}

/**
 * The modes of this object's "choose one that hasn't been chosen" abilities that were chosen since it became this object (the engine remembers them on the
 * object as the link "modes:<ability key>", actions/announce.ts#rememberModes; a new object remembers nothing, CR 400.7), numbered from 1 in printed
 * order, with their texts; null when none was chosen.
 */
export function usedModes(def: CardDef, o: Pick<GameObject, 'links'>): { numbers: number[]; total: number; texts: string[] } | null {
  for (const [link, v] of Object.entries(o.links ?? {})) {
    // a printed triggered ability ("printed:F:I:..."), a copied one ("copied:F:I:...", of the card the copy is drawn as), a printed activated one ("p:F:I");
    // other memories (granted, reflexive, delayed abilities) do not name a printed ability
    const m = /^modes:(?:(?:printed|copied):(\d+):(\d+)(?::.*)?|p:(\d+):(\d+))$/.exec(link);
    if (!m || !v.values || v.values.length === 0) continue;
    const face = Number(m[1] ?? m[3]);
    const ability = def.faces[face]?.abilities[Number(m[2] ?? m[4])] as { effect?: { modes?: { options: { text: string }[] } } } | undefined;
    const options = ability?.effect?.modes?.options;
    if (!options) continue;
    const idx = [...new Set(v.values.map(Number))].filter((i) => Number.isInteger(i) && i >= 0 && i < options.length).sort((a, b) => a - b);
    if (idx.length === 0) continue;
    return { numbers: idx.map((i) => i + 1), total: options.length, texts: idx.map((i) => options[i]!.text.replace(/~/g, def.faces[face]?.name ?? def.name)) };
  }
  return null;
}

/** Every object or player some spell or ability on the stack targets, with the stack objects targeting it. */
export function targetedBy(view: GameView): Map<string, ObjectId[]> {
  const memo = memoOf(view);
  return (memo.targeted ??= targetedByOf(view));
}

function targetedByOf(view: GameView): Map<string, ObjectId[]> {
  const m = new Map<string, ObjectId[]>();
  // one entry per stack object: a spell with two modes that both target the same player (Collective Brutality) marks that player once, so each marker
  // has its own key and none is left behind when the spell leaves the stack
  for (const item of stackItems(view)) for (const t of item.targets) if (!(m.get(t) ?? []).includes(item.id)) m.set(t, [...(m.get(t) ?? []), item.id]);
  return m;
}

// ---- turn structure ----------------------------------------------------------------------------------------------------------------

export const STEP_LABELS: Record<Step, string> = {
  untap: 'Untap', upkeep: 'Upkeep', draw: 'Draw', main1: 'Main 1', beginCombat: 'Combat', declareAttackers: 'Attackers',
  declareBlockers: 'Blockers', combatDamage: 'Damage', endCombat: 'End combat', main2: 'Main 2', end: 'End', cleanup: 'Cleanup',
};

/** Short step labels for narrow windows (below 1200px); the full label stays for screen readers and in the tooltip. */
export const STEP_SHORT: Record<Step, string> = {
  untap: 'Unt', upkeep: 'Upk', draw: 'Drw', main1: 'M1', beginCombat: 'Cmb', declareAttackers: 'Atk',
  declareBlockers: 'Blk', combatDamage: 'Dmg', endCombat: 'EoC', main2: 'M2', end: 'End', cleanup: 'Cln',
};

/**
 * The current step's label: with a creature with first strike or double strike in the combat, the two combat damage steps are named apart (CR 510.4,
 * 702.7b): "First-strike damage" while the regular step is still to come, "Regular damage" after it.
 */
export function currentStepLabel(view: GameView, short = false): string {
  const step = view.turn.step;
  const c = view.combat;
  if (step === 'combatDamage' && c && c.firstStrikers.length > 0) {
    if (c.extraDamageStep) return short ? 'FS' : 'First-strike damage';
    return short ? 'Reg' : 'Regular damage';
  }
  return short ? STEP_SHORT[step] : STEP_LABELS[step];
}

/** The step a change is playing on the board before its new view is shown (fx/plan.ts `during`); `damage` names one of two combat damage steps (CR 510.4). */
export interface PlayingStep {
  step: Step;
  damage?: 'first' | 'regular';
}

/** The step bar's name for the step on screen: the one a change is playing when there is one, else the view's (`currentStepLabel`). */
export function shownStepLabel(view: GameView, playing: PlayingStep | null, short = false): string {
  if (!playing) return currentStepLabel(view, short);
  if (playing.step === 'combatDamage' && playing.damage === 'first') return short ? 'FS' : 'First-strike damage';
  if (playing.step === 'combatDamage' && playing.damage === 'regular') return short ? 'Reg' : 'Regular damage';
  return short ? STEP_SHORT[playing.step] : STEP_LABELS[playing.step];
}

/** Steps in which no player normally receives priority, so a stop there means nothing: untap (CR 502.4) and cleanup (CR 514.3). */
export const NO_PRIORITY_STEPS: readonly Step[] = ['untap', 'cleanup'];

export const STEPS: readonly Step[] = STEP_ORDER;

// ---- legal actions -----------------------------------------------------------------------------------------------------------------

/**
 * The objects the shown player can do something with right now (CR 117.1): cards to play or cast and permanents with abilities. Mana abilities alone
 * (CR 605.3a) put an object in `manaOnly`: they are highlighted more quietly, like Arena. The by-hand tools for manual text (`manualTrigger`,
 * `manualStatic`, engine `isByHandKind`) never make an object playable: a source with nothing else to do is in `byHand`, marked as having a
 * by-hand tool (docs/design/m8-client.md "the by-hand tools") rather than as playable.
 */
export function playableObjects(actions: readonly LegalAction[]): { playable: Set<ObjectId>; manaOnly: Set<ObjectId>; byHand: Set<ObjectId> } {
  const playable = new Set<ObjectId>();
  const mana = new Set<ObjectId>();
  const byHand = new Set<ObjectId>();
  for (const a of actions) {
    if (a.kind === 'pass' || a.object === undefined) continue;
    (isByHandKind(a.kind) ? byHand : a.isMana ? mana : playable).add(a.object);
  }
  for (const id of playable) {
    mana.delete(id);
    byHand.delete(id);
  }
  for (const id of mana) byHand.delete(id);
  return { playable, manaOnly: mana, byHand };
}

// ---- log ----------------------------------------------------------------------------------------------------------------------------

/** The turns that have log entries, in order (for the log's turn filter). */
export function logTurns(view: GameView): number[] {
  return [...new Set(view.log.map((e) => e.turn))].sort((a, b) => a - b);
}
