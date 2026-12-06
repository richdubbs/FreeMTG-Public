/**
 * M6-11 (docs/design/m6-replacement-copy-faces.md section 5 "M6-11", 3.4, 3.6, 3.7): what a player may read about a game object beyond its card picture, from
 * a `GameView` only (the client never sees a raw state): how a face-down permanent or spell is shown (CR 708), which face of a double-faced card is up
 * (CR 712), what a melded permanent is (CR 712.4a), a Saga's chapter (CR 715), a Class's level (CR 717), a leveler's level (CR 711), a Case's solved state
 * (CR 720.3b), a prototyped permanent (CR 719.3b) and a prepared one (CR 723.3). Pure functions, shared by the board (markers, zoom, stack) and the prompts
 * (names), so both say the same thing.
 *
 * Face down (CR 708.5): a viewer who may not look at a face-down permanent or spell gets it with one of the engine's pseudo-definitions
 * (`FACE_DOWN_DEF_IDS`: a nameless 2/2 creature, ward {2} for disguise and cloak) and `faceDownInfo.by` = the public method (a megamorph is announced as a
 * morph, CR 702.37b-c). Nothing here can name the hidden card: the view does not have it. The controller's view has the real definition, so the real name is
 * shown to them (and to everybody once the engine reveals it, CR 708.9).
 */
import { attachmentsOf, charsOf, defOf, isHidden, objectName, playerName, stateOfView, usedModes } from '../board/model';
import { CREATURE_TYPES, FACE_DOWN_DEF_IDS, hasEveryCreatureType, creatureSourcesOf, dungeonOfObject, formatManaCost, ptSourcesOf, staticGoadersOf, type AbilityDef, type CardDef, type Chars, type FaceDownInfo, type GameObject, type GameView, type ViewChars, exiledPermittedFor, exiledPermitTerms } from '@openmtg/engine';

const PSEUDO: ReadonlySet<string> = new Set(Object.values(FACE_DOWN_DEF_IDS));

/** CR 708.5, m6 design D7: the object is shown with a face-down pseudo-definition (the viewer may not look at it): its real card is not in the view. */
export const isFaceDownProfile = (o: Pick<GameObject, 'defId'>): boolean => PSEUDO.has(o.defId);

/** A face-down permanent or spell (CR 708.2): face-down status means nothing in a hand or library (CR 708.2a), and a card exiled face down is no permanent. */
export const isFaceDownObject = (o: Pick<GameObject, 'faceDown' | 'zone'>): boolean => o.faceDown === true && (o.zone === 'battlefield' || o.zone === 'stack');

const HOW: Record<FaceDownInfo['by'], { text: string; rule: string }> = {
  morph: { text: 'morph', rule: 'CR 702.37' },
  megamorph: { text: 'megamorph', rule: 'CR 702.37b' },
  disguise: { text: 'disguise', rule: 'CR 702.168' },
  manifest: { text: 'manifested', rule: 'CR 701.40' },
  cloak: { text: 'cloaked', rule: 'CR 701.58' },
  effect: { text: 'turned face down', rule: 'CR 708.2' },
};

/** How it came to be face down (CR 708.6: public), as the viewer's view says it: "morph", "disguise", "manifested", "cloaked"; null when the view does not say. */
export function faceDownHow(o: Pick<GameObject, 'faceDownInfo'>): string | null {
  const by = o.faceDownInfo?.by;
  return by ? (HOW[by]?.text ?? null) : null;
}

/** The rule behind `faceDownHow` (for a tooltip). */
export function faceDownRule(o: Pick<GameObject, 'faceDownInfo'>): string {
  const by = o.faceDownInfo?.by;
  return by ? (HOW[by]?.rule ?? 'CR 708') : 'CR 708';
}

/** The real card's name of a face-down object the viewer may look at (their own, or one revealed, CR 708.5, 708.9); null for a pseudo-definition. */
export function faceDownRealName(view: GameView, o: GameObject): string | null {
  if (isFaceDownProfile(o)) return null;
  const def = view.defs[o.defId];
  if (!def) return null;
  return def.faces[o.face]?.name || def.name || null;
}

/**
 * The display name of a face-down permanent or spell (CR 708.2a: it has no name): "Face-down 2/2 creature (morph)" for another player's, "Face-down 2/2
 * creature (Grinning Demon, megamorph)" for the viewer's own, "Face-down creature spell (disguise)" on the stack. `pt` is its power and toughness after the
 * layers when the caller knows them (a face-down creature under an anthem is a 3/3).
 */
export function faceDownName(view: GameView, o: GameObject, pt?: { power?: number | string; toughness?: number | string } | null): string {
  const bits = [faceDownRealName(view, o), faceDownHow(o)].filter((b): b is string => !!b);
  const what =
    o.zone === 'stack'
      ? 'Face-down creature spell'
      : pt && pt.power !== undefined && pt.toughness !== undefined
        ? `Face-down ${pt.power}/${pt.toughness} creature`
        : 'Face-down creature';
  return bits.length > 0 ? `${what} (${bits.join(', ')})` : what;
}

// ---- layouts and double-faced cards ------------------------------------------------------------------------------------------------------

/** One line of status about an object (a marker on the board, a line in the zoom). `rule`: the rule it follows, for the tooltip. */
export interface StatusLine {
  key: string;
  text: string;
  rule: string;
}

/** Layouts with two printed sides whose back face can be up on the battlefield or the stack (CR 712.1). */
const DOUBLE_FACED: ReadonlySet<string> = new Set(['transform', 'modal_dfc', 'double_faced_token']);

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
/** Chapter numbers as printed on Sagas (CR 715.2a: roman numerals). */
export const roman = (n: number): string => ROMAN[n] ?? String(n);

/** The face of a visible object that is up (the engine's `faceIndexOf`): the cast face on the stack, the face up on the battlefield, the front face elsewhere. */
export function faceUp(def: CardDef, o: Pick<GameObject, 'zone' | 'face' | 'flipped' | 'stack'>): number {
  const last = Math.max(0, def.faces.length - 1);
  if (o.zone === 'stack') return Math.min(o.stack?.face ?? o.face, last);
  if (o.zone === 'battlefield') return def.layout === 'flip' ? (o.flipped && last >= 1 ? 1 : 0) : Math.min(o.face, last);
  return 0;
}

/** True for a double-faced card whose other face a player may want to look at (CR 712.1, 712.8): transforming and modal double-faced cards. */
export const hasOtherFace = (def: CardDef): boolean => DOUBLE_FACED.has(def.layout) && def.faces.length === 2;

/**
 * Whether the object itself is double-faced, `def` being the card it is drawn as (`defOf`): its own card must be double-faced too. A copy of a double-faced
 * permanent has only the characteristics of the face that is up and is not double-faced itself (CR 707.8, 712.1): a Clone of Delver of Secrets has no back
 * face and can't transform (CR 701.27d, as the engine judges it by the object's own card).
 */
export function doubleFaced(view: GameView, o: GameObject, def: CardDef | null): boolean {
  const own = Object.hasOwn(view.defs, o.defId) ? view.defs[o.defId] : undefined;
  return def !== null && hasOtherFace(def) && own !== undefined && hasOtherFace(own);
}

/**
 * The card a meld card melds into, with its partner's name (CR 712.4: the back of a meld card is half of the melded card), for a face-up card that is not
 * itself melded; null when the view does not carry the melded card's definition.
 */
export function meldResultOf(view: GameView, o: GameObject, def: CardDef | null): { result: CardDef; partner: string } | null {
  if (!def || def.layout !== 'meld' || def.meld?.isResult === true || def.meld?.result === undefined || o.faceDown || (o.components?.length ?? 0) > 1) return null;
  const result = Object.hasOwn(view.defs, def.meld.result) ? view.defs[def.meld.result] : undefined;
  return result ? { result, partner: def.meld.partner ?? 'its partner' } : null;
}

function abilitiesOf(def: CardDef, face: number): AbilityDef[] {
  return def.faces[face]?.abilities ?? [];
}

/**
 * CR 702.184a: what a Spacecraft's station abilities need: the charge-counter thresholds of its "N+ |" abilities, lowest first, and the one at which it becomes
 * an artifact creature (null when none makes it one). Null when the face has no station ability.
 */
export function stationThresholds(def: CardDef, face: number): { thresholds: number[]; creatureAt: number | null } | null {
  const statics = abilitiesOf(def, face).filter((a) => (a as { station?: boolean }).station === true);
  if (statics.length === 0) return null;
  const at = (a: AbilityDef): number | null => {
    const v = (a as { condition?: { filter?: { counters?: { kind?: string; cmp?: { value?: unknown } } } } }).condition?.filter?.counters;
    return v?.kind === 'charge' && typeof v.cmp?.value === 'number' ? v.cmp.value : null;
  };
  const makesCreature = (a: AbilityDef): boolean => ((a as { effects?: { mods?: { layer?: unknown; types?: { add?: string[] } }[] }[] }).effects ?? [])
    .some((e) => (e.mods ?? []).some((m) => m.layer === 4 && (m.types?.add ?? []).includes('Creature')));
  const thresholds = [...new Set(statics.map(at).filter((n): n is number => n !== null))].sort((a, b) => a - b);
  const creature = statics.filter(makesCreature).map(at).filter((n): n is number => n !== null);
  return { thresholds, creatureAt: creature.length > 0 ? Math.min(...creature) : null };
}

/** CR 702.122a: the N of a Vehicle's "Crew N" (the lowest, when it has more than one); null when it has none with a number. */
export function crewAmount(def: CardDef, face: number): number | null {
  const ns = abilitiesOf(def, face).flatMap((a) => (a.kind === 'keyword' && a.keyword === 'crew' && typeof a.amount === 'number' ? [a.amount] : []));
  return ns.length > 0 ? Math.min(...ns) : null;
}

/** CR 715.2a: the highest chapter number among a Saga face's chapter abilities (0 when it has none the engine knows). */
export function finalChapter(def: CardDef, face: number): number {
  let n = 0;
  for (const a of abilitiesOf(def, face)) if (a.kind === 'chapter') for (const c of a.chapters) n = Math.max(n, c);
  return n;
}

/**
 * The names of the cards and tokens a melded (or merged) permanent is represented by (CR 712.4a, 731.2), or null when the view does not carry every one's
 * definition (the engine's view sends the definitions of visible objects; a component's own definition is not one of them unless another visible object
 * uses it). A face-down component is never named (CR 731.2e, 708.5).
 */
function componentNames(view: GameView, o: GameObject): string[] | null {
  const names = (o.components ?? []).map((c) => (c.faceDown ? 'a face-down card' : view.defs[c.defId]?.name));
  return names.every((n): n is string => n !== undefined) ? names : null;
}

/**
 * Why a card in exile may be cast from there later, from what the card remembers (`chosen`, kept in the view for a card the viewer may see): foretold (CR
 * 702.143a, its foretell cost, on a later turn), plotted (CR 702.170d: free, as a sorcery, on a later turn), on an adventure (CR 716.3d: the creature, by the
 * player who cast the Adventure), warped (CR 702.185a: after the turn it was exiled), airbent (CR 701.65a: for {2}). A card face down that the viewer may
 * not look at remembers nothing in the view but that it is foretold (CR 702.143e); `hidden`: say only that, without its foretell cost.
 */
export function exileStatusLines(view: GameView, o: GameObject, hidden = false): StatusLine[] {
  if (o.zone !== 'exile' || o.kind !== 'card') return [];
  const permits = [...permitLines(view, o), ...(hidden ? [] : suspendedLines(view, o))];
  if (!o.chosen) return permits;
  const c = o.chosen as Record<string, unknown>;
  const now = view.turn.number;
  const later = (t: unknown): string => (typeof t === 'number' && t >= now ? 'on a later turn' : 'now or later');
  const out: StatusLine[] = [...permits];
  if (c['foretold'] !== undefined) {
    const def = hidden ? undefined : view.defs[o.defId];
    const kw = def?.faces[0]?.abilities.find((a) => a.kind === 'keyword' && a.keyword === 'foretell') as { cost?: { mana?: Parameters<typeof formatManaCost>[0] } } | undefined;
    const cost = kw?.cost?.mana ? formatManaCost(kw.cost.mana) : 'its foretell cost';
    const who = o.owner === view.viewer ? 'cast it' : 'its owner may cast it';
    out.push({ key: 'foretold', text: `Foretold: ${who} for ${cost} ${later(c['foretold'])}`, rule: 'CR 702.143a: cast from exile for its foretell cost on a turn after it was foretold' });
  }
  // a card the viewer may not look at shows only that it is foretold (CR 702.143e), nothing it remembers
  if (hidden) return out;
  if (c['plotted'] !== undefined) {
    const who = o.owner === view.viewer ? 'cast it' : 'its owner may cast it';
    out.push({ key: 'plotted', text: `Plotted: ${who} free, as a sorcery, ${later(c['plotted'])}`, rule: 'CR 702.170d: cast without paying its mana cost during your main phase, with the stack empty, on a turn after it was plotted' });
  }
  if (c['onAdventure'] === true) {
    const mine = c['adventurer'] === view.viewer;
    const by = typeof c['adventurer'] === 'string' && view.players.some((p) => p.id === c['adventurer']) ? playerName(view, c['adventurer']) : null;
    out.push({ key: 'adventure', text: mine ? 'On an adventure: you may cast the creature' : by ? `On an adventure: ${by} may cast the creature` : 'On an adventure', rule: 'CR 716.3d: the player who cast the Adventure may cast the creature from exile' });
  }
  if (c['warped'] !== undefined) {
    out.push({ key: 'warped', text: `Warped: its owner may cast it ${later(c['warped'])}`, rule: 'CR 702.185a: its owner may cast it from exile after the turn it was exiled, for as long as it stays exiled' });
  }
  if (c['airbent'] === true) out.push({ key: 'airbent', text: 'Airbent: its owner may cast it for {2}', rule: 'CR 701.65a: while it is exiled, its owner may cast it for {2} rather than its mana cost' });
  return out;
}

/**
 * A suspended card (CR 702.62b: in exile, with suspend and a time counter), its own suspend or one an effect gave it (Delay, The Parting of the Ways): a time counter
 * comes off at the beginning of each of its owner's upkeeps, and when the last is removed its owner may cast it without paying its mana cost (CR 702.62a).
 */
function suspendedLines(view: GameView, o: GameObject): StatusLine[] {
  const n = o.counters?.['time'] ?? 0;
  if (n <= 0 || !charsOf(view, o)?.keywords.some((k) => k.keyword === 'suspend')) return [];
  const mine = o.owner === view.viewer;
  const owner = mine ? 'your' : `${playerName(view, o.owner)}'s`;
  const who = mine ? 'you' : playerName(view, o.owner);
  return [{ key: 'suspended', text: `Suspended: a time counter comes off at the beginning of ${owner} upkeep; when the last is removed, ${who} may cast it without paying its mana cost`, rule: 'CR 702.62a-b: a suspended card is in exile with suspend and a time counter on it' }];
}

/**
 * Whether `player` may cast (or play) this exiled card from exile: an effect's permission for that player (CR 611.2a), or the owner's own way back
 * (foretold, plotted, warped, airbent: CR 702.143a, 702.170d, 702.185a, 701.65a), or the creature of an Adventure that player cast (CR 716.3d). A card
 * another player may play (Praetor's Grasp, Gonti, an opponent's Adventure) is not counted for its owner.
 */
export function exiledCastableBy(view: GameView, o: GameObject, player: string): boolean {
  if (o.zone !== 'exile' || o.kind !== 'card') return false;
  try {
    if (exiledPermittedFor(view, player).includes(o.id)) return true;
  } catch {
    // a view without the permission records: fall through to what the card remembers
  }
  const c = (o.chosen ?? {}) as Record<string, unknown>;
  if (o.owner === player && (c['foretold'] !== undefined || c['plotted'] !== undefined || c['warped'] !== undefined || c['airbent'] === true)) return true;
  return c['onAdventure'] === true && c['adventurer'] === player;
}

/**
 * Who may play an exiled card because an effect allows it, and until when (an impulse draw: Light Up the Stage, Act on Impulse, Laelia; CR 611.2a), for
 * every player, so the cards the opponent can still use are told apart from the rest of the pile (engine `exiledPermitTerms`, read from the view). Only who
 * and how long: nothing about a face-down card the viewer may not look at (the permission itself is public, CR 406.3).
 */
function permitLines(view: GameView, o: GameObject): StatusLine[] {
  const out: StatusLine[] = [];
  for (const p of view.players) {
    let t: ReturnType<typeof exiledPermitTerms>;
    try {
      if (!exiledPermittedFor(view, p.id).includes(o.id)) continue;
      t = exiledPermitTerms(view, p.id, o.id);
    } catch {
      continue;
    }
    const you = p.id === view.viewer;
    const who = you ? 'You' : p.name;
    const their = you ? 'your' : `${p.name}'s`;
    const verb = t.verb === 'cast' ? 'cast' : 'play';
    const until = t.until === 'turn' ? ' this turn' : t.until === 'nextTurn' ? ` until the end of ${their} next turn` : t.until === 'untilNextTurn' ? ` until ${their} next turn` : t.until === 'exiled' ? ' while it stays exiled' : '';
    out.push({ key: `permit:${p.id}`, text: `${who} may ${verb} it${t.free ? ' without paying its mana cost' : ''}${until}`, rule: 'CR 611.2a: an effect lets that player play the exiled card for as long as it says' });
  }
  return out;
}

/**
 * The layout and double-faced states of a visible object on the battlefield or the stack (m6 design 3.6, 3.7). A face-down object has none (CR 708.2a: a
 * nameless 2/2 with no abilities, whatever its card is).
 */
/** The words for an attachment: an Aura enchants (CR 303.4), an Equipment equips (CR 301.5), a Fortification fortifies (CR 301.6). */
function attachVerb(view: GameView, o: GameObject): { on: string; by: string } {
  const sub = charsOf(view, o)?.subtypes ?? [];
  if (sub.includes('Aura')) return { on: 'Enchanting', by: 'Enchanted by' };
  if (sub.includes('Equipment')) return { on: 'Equipping', by: 'Equipped with' };
  if (sub.includes('Fortification')) return { on: 'Fortifying', by: 'Fortified by' };
  return { on: 'Attached to', by: 'Has attached' };
}

/** "yours" for the viewer, "Bob's" for another player. */
export function whoseOf(view: GameView, player: string): string {
  return player === view.viewer ? 'yours' : `${view.players.find((p) => p.id === player)?.name ?? player}'s`;
}

/**
 * For the zoom: what this Aura, Equipment or Fortification is attached to, and what is attached to this permanent, each with its controller (CR 301.5,
 * 303.4, 301.6). On the table the attachments are tucked under their host with only their name bars showing; these lines name both sides and whose each is
 * (an Aura you control on another player's creature, an Equipment whose bonus the host's power shows).
 */
export function attachmentLines(view: GameView, o: GameObject): StatusLine[] {
  if (o.zone !== 'battlefield' || isHidden(o)) return [];
  const out: StatusLine[] = [];
  const host = o.attachedTo !== undefined && o.attachedTo !== null ? view.objects[o.attachedTo] : undefined;
  if (host && host.zone === 'battlefield') out.push({ key: 'attachedTo', text: `${attachVerb(view, o).on} ${objectName(view, host.id)} (${whoseOf(view, host.controller)})`, rule: 'CR 301.5, 303.4: attached to that permanent; its controller is in brackets' });
  for (const a of attachmentsOf(view, o.id)) {
    const att = view.objects[a];
    if (!att) continue;
    out.push({ key: `attached:${a}`, text: `${attachVerb(view, att).by} ${objectName(view, a)} (${whoseOf(view, att.controller)})`, rule: 'CR 301.5, 303.4: attached to this permanent; its controller is in brackets' });
  }
  return out;
}

/**
 * Where a creature's static +N/+M comes from (CR 613.4c, 611.3a): "+2/+2 from Glorious Anthem, +1/+1 from Benalish Marshal". The plate shows only the total;
 * an anthem's or a lord's bonus is not written on the creature. Only sources the viewer can see; two sources of one name are added up ("2 × Glorious Anthem").
 */
export function ptSourceLines(view: GameView, o: GameObject): StatusLine[] {
  if (o.zone !== 'battlefield' || isHidden(o) || o.faceDown) return [];
  let found: ReturnType<typeof ptSourcesOf>;
  try {
    found = ptSourcesOf(stateOfView(view), o.id);
  } catch {
    return [];
  }
  const groups = new Map<string, { name: string; n: number; power: number; toughness: number }>();
  for (const x of found) {
    const src = view.objects[x.source];
    if (!src || isHidden(src)) continue;
    const own = x.controller === o.controller;
    const name = x.source === o.id ? `${objectName(view, x.source)} (itself)` : own ? objectName(view, x.source) : `${objectName(view, x.source)} (${whoseOf(view, x.controller)})`;
    const g = groups.get(name) ?? { name, n: 0, power: 0, toughness: 0 };
    g.n += 1;
    g.power += x.power;
    g.toughness += x.toughness;
    groups.set(name, g);
  }
  if (groups.size === 0) return [];
  const signed = (n: number) => (n < 0 ? String(n) : `+${n}`);
  const parts = [...groups.values()].map((g) => `${signed(g.power)}/${signed(g.toughness)} from ${g.n > 1 ? `${g.n} × ` : ''}${g.name}`);
  return [{ key: 'ptSources', text: parts.join(', '), rule: 'CR 613.4c, 611.3a: static abilities of these permanents change its power and toughness' }];
}

/**
 * Why a card that is not printed as a creature is one, and where its base power and toughness come from, when another permanent's static ability does it (CR 613.1d,
 * 613.4b): "Is a creature with base power and toughness 4/4 because of March of the Machines (Bob's)". The plate shows only the result. Only sources the viewer can see.
 */
export function creatureSourceLines(view: GameView, o: GameObject): StatusLine[] {
  if (o.zone !== 'battlefield' || isHidden(o) || o.faceDown) return [];
  let found: ReturnType<typeof creatureSourcesOf>;
  try {
    found = creatureSourcesOf(stateOfView(view), o.id);
  } catch {
    return [];
  }
  const parts: string[] = [];
  for (const x of found) {
    const src = view.objects[x.source];
    if (!src || isHidden(src)) continue;
    const name = x.controller === o.controller ? objectName(view, x.source) : `${objectName(view, x.source)} (${whoseOf(view, x.controller)})`;
    const size = x.base ? `base power and toughness ${x.base.power}/${x.base.toughness}` : '';
    parts.push(x.makesCreature ? `Is a creature${size ? ` with ${size}` : ''} because of ${name}` : `Has ${size} because of ${name}`);
  }
  if (parts.length === 0) return [];
  return [{ key: 'creatureSources', text: parts.join('; '), rule: "CR 613.1d, 613.4b: another permanent's static ability makes it a creature or sets its base power and toughness" }];
}

/** CR 701.54c: The Ring emblem's abilities, one more each time the Ring tempts its owner (up to four). */
const RING_ABILITIES = [
  'it is legendary and can\'t be blocked by creatures with greater power',
  'whenever it attacks, its controller draws a card, then discards a card',
  'whenever it becomes blocked by a creature, that creature\'s controller sacrifices it at end of combat',
  'whenever it deals combat damage to a player, each opponent loses 3 life',
];
export function ringBearerRule(tempted: number): string {
  const n = Math.max(1, Math.min(4, tempted));
  const more = n < 4 ? `; when the Ring tempts again: ${RING_ABILITIES[n]}` : '';
  return `CR 701.54c: The Ring emblem gives it ${n} of 4: ${RING_ABILITIES.slice(0, n).join('; ')}${more}`;
}

/** CR 309.4, 309.5a: a dungeon in the command zone: the room its owner's venture marker is on, what that room did, and the rooms it can move to next. */
function dungeonLines(o: GameObject): StatusLine[] {
  const d = dungeonOfObject(o);
  if (!d) return [];
  const at = o.ventureRoom ?? 0;
  const room = d.rooms[at];
  if (!room) return [];
  const next = room.next.map((i) => d.rooms[i]).filter((r): r is NonNullable<typeof r> => r !== undefined).map((r) => `${r.name} (${r.text})`);
  return [{
    key: 'dungeon',
    text: `Venture marker on ${room.name} (room ${at + 1} of ${d.rooms.length}): ${room.text}`,
    rule: next.length > 0 ? `CR 309.5a: next venture moves to ${next.join(' or ')}` : 'CR 309.7: the last room: the dungeon is completed once this room\'s ability leaves the stack',
  }];
}

export function statusLines(view: GameView, o: GameObject): StatusLine[] {
  if (o.zone === 'command') return dungeonLines(o);
  // an ability on the stack is no card: its source's face, chapters or level are the source's, shown on the source (CR 113.7a)
  if (o.faceDown || o.kind === 'ability' || (o.zone !== 'battlefield' && o.zone !== 'stack')) return [];
  // the card the object is drawn as: a copy's is the card it copies (a copy of a Saga has its chapters, of a Class its levels, CR 707.2, 715, 717)
  const def = defOf(view, o);
  if (!def) return [];
  const face = faceUp(def, o);
  const out: StatusLine[] = [];
  if (doubleFaced(view, o, def)) {
    // the other face is the object's own card's: a double-faced card that copies another double-faced card can only ever turn into its own other face (CR 707.8, 712.8)
    const own = view.defs[o.defId] ?? def;
    const other = own.faces[1 - faceUp(own, o)]?.name ?? '';
    out.push(
      face === 1
        ? { key: 'dfc', text: `Back face up (front: ${other})`, rule: 'CR 712.8e: its back face\'s characteristics apply; point at it to see both faces' }
        : { key: 'dfc', text: `Front face up (back: ${other})`, rule: 'CR 712.8d: its front face\'s characteristics apply; point at it to see both faces' },
    );
  }
  if (o.components && o.components.length > 1) {
    const names = componentNames(view, o);
    const melded = def.meld?.isResult === true || def.layout === 'meld';
    out.push({
      key: 'components',
      text: names
        ? `${melded ? 'Melded' : 'Merged'} from ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
        : `${melded ? 'Melded' : 'Merged'}: one permanent, ${o.components.length} cards`,
      rule: melded ? 'CR 712.4a, 712.8g: one permanent represented by both cards' : 'CR 731.2: one permanent represented by all of its cards',
    });
  }
  if (o.zone === 'battlefield') {
    // CR 303.4e: an Aura with enchant player (a Curse) is attached to a player, who has no card on the table to draw it on
    const enchanted = o.attachedTo !== undefined ? view.players.find((p) => p.id === o.attachedTo) : undefined;
    // CR 310.9a-c: who protects a battle is public: that player alone blocks for it and can't attack it
    const protector = o.protector !== undefined && (def.faces[face]?.types ?? []).includes('Battle') ? view.players.find((p) => p.id === o.protector) : undefined;
    if (protector) out.push({ key: 'protector', text: `Protected by ${protector.id === view.viewer ? 'you' : protector.name}`, rule: 'CR 310.9b-c: only its protector can block creatures attacking it, and its protector can\'t attack it' });
    if (enchanted) out.push({ key: 'enchanting', text: `Enchanting ${enchanted.id === view.viewer ? 'you' : enchanted.name}`, rule: 'CR 303.4e: attached to a player' });
    const final = finalChapter(def, face);
    if (final > 0) {
      const lore = o.counters['lore'] ?? 0;
      // an effect took its chapter abilities (Blood Moon on Urza's Saga, CR 305.7): no lore counters are added and it is not sacrificed (CR 715.3c, 704.5s)
      const now = charsOf(view, o);
      if (now && !now.abilities.some((a) => a.def.kind === 'chapter')) {
        out.push({ key: 'saga', text: `${lore > 0 ? `Chapter ${roman(Math.min(lore, final))} of ${roman(final)}` : 'No chapter yet'}: it has no chapter abilities now`, rule: 'CR 715.2d, 715.3c, 704.5s: with no chapter abilities it gets no lore counters, nothing triggers and it is not sacrificed' });
      } else out.push({
        key: 'saga',
        text: lore > 0 ? `Chapter ${roman(Math.min(lore, final))} of ${roman(final)}` : `No chapter yet (final: ${roman(final)})`,
        rule: 'CR 715.2-715.4: a chapter ability triggers when lore counters reach its number; a lore counter is added in each of your precombat main phases; the Saga is sacrificed after its final chapter',
      });
    }
    const classLevels = abilitiesOf(def, face).filter((a): a is Extract<AbilityDef, { kind: 'classLevel' }> => a.kind === 'classLevel');
    if (classLevels.length > 0 || def.layout === 'class') {
      const top = Math.max(1, ...classLevels.map((a) => a.level));
      const nextLevel = classLevels.find((a) => a.level === (o.classLevel ?? 1) + 1);
      const nextCost = nextLevel?.cost?.mana ? `, next: ${formatManaCost(nextLevel.cost.mana)}` : '';
      out.push({ key: 'class', text: `Level ${o.classLevel ?? 1} of ${top}${nextCost}`, rule: 'CR 717.2: a Class gains its next level with its level-up ability, at sorcery speed; level 1 without one' });
    }
    const brackets = abilitiesOf(def, face).filter((a): a is Extract<AbilityDef, { kind: 'levelBracket' }> => a.kind === 'levelBracket');
    if (brackets.length > 0) {
      const level = o.counters['level'] ?? 0;
      const b = brackets.find((x) => level >= x.min && (x.max === null || level <= x.max));
      out.push({
        key: 'leveler',
        text: `Level ${level}${b ? ` (LEVEL ${b.min}${b.max === null ? '+' : `-${b.max}`})` : ''}`,
        rule: 'CR 711.2: the bracket its level counters are in gives its power, toughness and abilities',
      });
    }
    if (def.layout === 'case' || abilitiesOf(def, face).some((a) => a.kind === 'case')) {
      out.push(o.solved ? { key: 'case', text: 'Solved', rule: 'CR 720.3b-c: its "Solved" abilities work' } : { key: 'case', text: 'Not solved', rule: 'CR 720.3a: checked at the beginning of your end step' });
    }
    // CR 702.24a: what the next cumulative upkeep will ask, one more age counter than now
    const upkeep = cumulativeUpkeepText(abilitiesOf(def, face), (o.counters['age'] ?? 0) + 1);
    if (upkeep !== null && o.controller === view.viewer) out.push({ key: 'cumulative', text: `Next upkeep: pay ${upkeep} or sacrifice it`, rule: 'CR 702.24a: at your upkeep an age counter is added, then its cost is paid once for each age counter' });
    else if (upkeep !== null) out.push({ key: 'cumulative', text: `Next upkeep: ${upkeep} to keep it`, rule: 'CR 702.24a: at its controller\'s upkeep an age counter is added, then its cost is paid once for each age counter' });
    if (o.prepared) out.push({ key: 'prepared', text: 'Prepared', rule: 'CR 723.3a: its controller may cast the copy of its prepare spell in exile' });
    // The saddled designation (CR 702.171b)
    if (o.saddled) out.push({ key: 'saddled', text: 'Saddled', rule: 'CR 702.171b: saddled until end of turn or until it leaves the battlefield' });
    // CR 702.184a: a Spacecraft's charge counters against the thresholds of its station abilities
    const station = stationThresholds(def, face);
    if (station !== null && station.thresholds.length > 0) {
      const n = o.counters['charge'] ?? 0;
      const on = station.thresholds.filter((t) => n >= t);
      const next = station.thresholds.find((t) => n < t);
      const parts = [
        ...(on.length > 0 ? [`${on.map((t) => `${t}+`).join(', ')} on`] : []),
        ...(next !== undefined ? [`next at ${next}+${station.creatureAt === next ? ': becomes a creature' : ''}`] : []),
        ...(station.creatureAt !== null && n < station.creatureAt && station.creatureAt !== next ? [`a creature at ${station.creatureAt}+`] : []),
      ];
      out.push({ key: 'station', text: `Station: ${n} charge counter${n === 1 ? '' : 's'} (${parts.join('; ')})`, rule: 'CR 702.184a: its "N+" abilities work once it has that many charge counters; tap another creature you control as a sorcery to put charge counters equal to its power on it' });
    }
    // The doors of a Room (CR 709.5c): which halves are unlocked; a locked door has no name, mana cost or rules text on the battlefield (CR 709.5)
    if (def.layout === 'split' && def.faces.length > 1 && def.faces.every((f) => f.subtypes.includes('Room')) && !o.faceDown) {
      const open = new Set(o.unlocked ?? []);
      const doors = def.faces.map((f, i) => `${f.name} ${open.has(i) ? 'unlocked' : 'locked'}`);
      out.push({
        key: 'room',
        text: open.size >= def.faces.length ? 'Fully unlocked' : doors.join(', '),
        rule: 'CR 709.5c-e: a locked door has no name, mana cost or rules text; as a sorcery, its controller may pay the mana cost of a locked door to unlock it',
      });
    }
    // the modes "choose one that hasn't been chosen" already chose for this object (CR 700.2, 400.7): two permanents of one name read apart by them
    const used = usedModes(def, o);
    if (used !== null) out.push({ key: 'modes', text: `Modes used: ${used.numbers.join(', ')} of ${used.total}`, rule: `${used.texts.map((t) => `• ${t}`).join(' ')} (CR 700.2: a mode that has been chosen can't be chosen again)` });
    // The suspected designation (CR 701.60a-c)
    if (o.suspected !== undefined) out.push({ key: 'suspected', text: 'Suspected', rule: 'CR 701.60c: it has menace and "This creature can\'t block" for as long as it\'s suspected' });
    // CR 701.37b: monstrous is a designation of the permanent
    if (o.monstrous === true) out.push({ key: 'monstrous', text: 'Monstrous', rule: 'Monstrous designation' });
    // CR 702.112b: the renowned designation stays until the permanent leaves the battlefield
    if (o.renowned === true) out.push({ key: 'renowned', text: 'Renowned', rule: 'CR 702.112b: its renown ability won\'t trigger again, and abilities that care about renowned creatures apply; it stays renowned until it leaves the battlefield' });
    // CR 701.64: the harnessed designation stays until the permanent leaves the battlefield
    if (o.harnessed === true) out.push({ key: 'harnessed', text: 'Harnessed', rule: 'CR 701.64: its ∞ abilities work; it stays harnessed until it leaves the battlefield' });
    out.push(...goadedLines(view, o));
    // CR 702.95b: a soulbond pair lasts while both creatures are on the battlefield under the same controller
    if (o.pairedWith !== undefined) out.push({ key: 'paired', text: `Paired with ${objectName(view, o.pairedWith)}`, rule: 'Soulbond pair' });
    // CR 701.54a-b, 701.54e: Ring-bearer is a designation of the permanent, held only while its chooser controls it
    const ring = Object.entries(view.designations.ring ?? {}).find(([p, r]) => r.bearer === o.id && p === o.controller);
    if (ring) out.push({ key: 'ring', text: `${ring[0] === view.viewer ? 'Your' : `${view.players.find((p) => p.id === ring[0])?.name ?? ring[0]}'s`} Ring-bearer`, rule: ringBearerRule(ring[1].tempted ?? 0) });
    out.push(...enterChoiceLines(view, def, face, o));
  }
  if (o.prototyped) {
    const p = def.faces[0]?.prototype;
    out.push({
      key: 'prototype',
      text: p ? `Prototyped (${formatManaCost(p.manaCost)} ${p.power}/${p.toughness})` : 'Prototyped',
      rule: 'CR 719.3b: it has the prototype\'s mana cost, power, toughness and colors',
    });
  }
  return out;
}

/**
 * CR 701.15a-d: who goaded a permanent and what it means. The goad action's entries last until each goader's next turn (CR 701.15a); a static goad
 * ("equipped creature is goaded") lasts while its effect applies. The players are named for every viewer: goad is public.
 */
function goadedLines(view: GameView, o: GameObject): StatusLine[] {
  const timed = (o.goaded ?? []).map((g) => g.by);
  let lasting: readonly string[] = [];
  try {
    lasting = staticGoadersOf(stateOfView(view), o.id);
  } catch {
    lasting = [];
  }
  const by = [...new Set([...timed, ...lasting])];
  if (by.length === 0) return [];
  const who = (p: string): string => (p === view.viewer ? 'you' : view.players.find((x) => x.id === p)?.name ?? p);
  const names = by.map(who).join(' and ');
  const ends = [
    ...timed.filter((p) => !lasting.includes(p)).map((p) => `until ${p === view.viewer ? 'your' : `${who(p)}'s`} next turn`),
    ...(lasting.length > 0 ? ['while the effect that goads it applies'] : []),
  ];
  return [{
    key: 'goaded',
    text: `Goaded by ${names}`,
    rule: `CR 701.15b: it attacks each combat if able, and attacks a player other than ${names} if able; ${ends.join(', ')}`,
  }];
}

/** A type line as cards print it: supertypes, card types with Creature last ("Artifact Creature", "Land Creature"), a dash, subtypes. */
const typeLineOf = (t: { supertypes: readonly string[]; types: readonly string[]; subtypes: readonly string[] }): string => {
  const types = [...t.types.filter((x) => x !== 'Creature'), ...t.types.filter((x) => x === 'Creature')];
  return [[...t.supertypes, ...types].join(' '), t.subtypes.join(' ')].filter((x) => x !== '').join(' — ');
};

/** The colours of a mana cost (CR 105.2: a cost's coloured, hybrid and Phyrexian symbols), as a prototype's colours come from its cost (CR 719.3b). */
function colorsOfCost(cost: readonly { kind: string; color?: string; colors?: readonly string[] }[]): string[] {
  const out = new Set<string>();
  for (const m of cost) for (const c of m.color !== undefined ? [m.color] : (m.colors ?? [])) out.add(c);
  return [...out];
}

/**
 * What the picture of a visible permanent no longer shows: its type line after the layers when an effect changed it (Urborg's "is a Swamp", Blood Moon's
 * "are Mountains", CR 613.1d, 305.7), and that its printed abilities are gone (a land whose land type an effect set loses them, CR 305.7; an effect that
 * removes abilities, CR 613.1f), its colours when an effect changed them (CR 613.1e) and the keyword abilities an effect gave it (protection from a
 * colour, CR 702.16). `def` is the card the picture shows; `chars` the permanent's characteristics after the layers.
 */
export function currentCharsLines(o: GameObject, def: CardDef | null, chars: Chars | null, summary?: ViewChars, copied?: CardDef['faces'][number]): StatusLine[] {
  if (!def || !chars || o.faceDown || o.zone !== 'battlefield') return [];
  const face = def.faces[Math.min(chars.face, def.faces.length - 1)];
  if (!face) return [];
  // `copied`: the face a copy effect gives it (CR 707.2, 707.8); its type line and colors are that face's, not an effect's change
  const ref = copied ?? face;
  const out: StatusLine[] = [];
  const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));
  // every creature type (CR 205.3m) is said so, not listed type by type; a changeling prints it (CR 702.73a), so it is no change for one
  const every = hasEveryCreatureType(chars.subtypes);
  const creatureType = new Set<string>(CREATURE_TYPES);
  const otherSubtypes = (xs: readonly string[]) => xs.filter((t) => !creatureType.has(t));
  const printsEvery = ref.keywords.includes('Changeling') || ref.abilities.some((a) => (a as { keyword?: string }).keyword === 'changeling');
  const now = every ? typeLineOf({ ...chars, subtypes: ['every creature type', ...otherSubtypes(chars.subtypes)] }) : typeLineOf(chars);
  const sameSubtypes = every ? printsEvery && sameSet(otherSubtypes(chars.subtypes), otherSubtypes(ref.subtypes)) : sameSet(chars.subtypes, ref.subtypes);
  if (!(sameSet(chars.supertypes, ref.supertypes) && sameSet(chars.types, ref.types) && sameSubtypes)) {
    out.push({ key: 'types', text: `Now: ${now}`, rule: 'CR 613.1d, 205.1: an effect changed its types; CR 305.7: a land whose land type an effect sets loses its other land types and its rules text abilities' });
  }
  // a Room's locked doors have no name, mana cost or rules text (CR 709.5): what it should have is what its unlocked doors print, so a fully locked Room
  // (blinked or put onto the battlefield, CR 709.5d) has no abilities and no colors without any effect removing them
  const room = def.layout === 'split' && def.faces.length > 1 && def.faces.every((f) => f.subtypes.includes('Room'));
  const doors = room ? def.faces.filter((_, i) => (o.unlocked ?? []).includes(i)) : null;
  const printed = doors ? doors.some((f) => f.abilities.length > 0) : face.abilities.length > 0;
  // a copy's and a merged permanent's printed abilities come from the card the picture shows, keyed as copied (`c:`, CR 707.2, 702.140e)
  const kept = chars.abilities.some((a) => a.key.startsWith('p:') || a.key.startsWith('k:') || a.key.startsWith('c:'));
  if (printed && !kept) out.push({ key: 'abilities', text: 'Has none of its printed abilities', rule: 'CR 305.7, 613.1f: an effect removed them; abilities it gained still work' });
  // some of its printed keywords gone, the others kept ("All creatures lose flying" on Serra Angel, CR 613.1f): the picture still shows them
  const isCopy = chars.abilities.some((a) => a.key.startsWith('c:'));
  if (printed && kept && !isCopy) {
    const lost = face.abilities.flatMap((a, i) => {
      if (a.kind !== 'keyword' || !a.text) return [];
      const key = `p:${chars.face}:${i}`;
      return chars.abilities.some((x) => x.key === key || x.key.startsWith(`${key}:`)) ? [] : [a.text.replace(/\s*\(.*\)\s*$/, '')];
    });
    if (lost.length > 0) out.push({ key: 'lost', text: `Lost: ${lost.join(', ')}`, rule: 'CR 613.1f: an effect removed these printed abilities; the picture still shows them' });
  }
  // its printed abilities whose words a text-changing effect replaced (Magical Hack, Sleight of Mind, CR 612.1, 613.1c): the picture shows the old words
  const rewritten = chars.abilities.filter((a) => a.parent === undefined && a.key === `p:${a.face}:${a.index}` && a.face === chars.face).flatMap((a) => {
    const was = face.abilities[a.index]?.text;
    return was !== undefined && a.def.text !== undefined && a.def.text !== was ? [a.def.text.replace(/~/g, chars.name)] : [];
  });
  if (rewritten.length > 0) out.push({ key: 'text', text: `Text now: ${rewritten.join(' / ')}`, rule: 'CR 612.1, 613.1c: an effect changed words of its text' });
  // colours an effect set or changed (Darkest Hour, Painter's Servant, CR 613.1e, 105.3); a prototyped permanent's own colours are its prototype cost's (CR 719.3b)
  const ownColors = doors ? [...new Set(doors.flatMap((f) => f.colors))] : o.prototyped === true && ref.prototype ? colorsOfCost(ref.prototype.manaCost) : ref.colors;
  if (!sameSet(chars.colors, ownColors)) {
    const NAMES: Record<string, string> = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
    out.push({ key: 'colors', text: `Now ${chars.colors.length === 0 ? 'colorless' : chars.colors.map((c) => NAMES[c] ?? c).join(' and ')}`, rule: 'CR 613.1e, 105.3: an effect changed its colors' });
  }
  // keyword abilities an effect gave it (protection from a colour, flying ...): the picture shows only its printed text (CR 613.1f, 702.16)
  // the view's reading of a granted ability names a quality chosen as it was gained ("protection from red", not "from the chosen color", CR 608.2d)
  const readingOf = (key: string, text: string | undefined): string | undefined => {
    const read = summary?.abilities.find((x) => x.key === key)?.text;
    return read !== undefined && read !== '' && text !== undefined && /\bchosen\b|of your choice/i.test(text) ? read.charAt(0).toLowerCase() + read.slice(1) : text;
  };
  const gained = [...new Set(chars.abilities.filter((a) => a.key.startsWith('g:') && a.def.kind === 'keyword').map((a) => readingOf(a.key, a.def.text)?.replace(/[~¤]/g, chars.name)))].filter((t): t is string => t !== undefined && t !== '');
  if (gained.length > 0) out.push({ key: 'gained', text: `Has ${gained.join(', ')}`, rule: `CR 613.1f: abilities an effect gave it${gained.some((t) => /^protection\b/i.test(t)) ? ' (CR 702.16: protection)' : ''}` });
  // abilities a copy effect's exception gives it besides the copied text ("except ... it has 'When this creature becomes the target ...'", Phantasmal Image, CR
  // 707.9b), keyed `c:<effect>:x:<n>`; a merged permanent's components are shown apart (`mergedAbilityLines`)
  const extra = (o.components?.length ?? 0) > 1 ? [] : [...new Set(chars.abilities.filter((a) => /^c:[^:]+:x:\d+$/.test(a.key)).map((a) => (a.def.text ?? '').replace(/~/g, chars.name)))].filter((t) => t !== '');
  if (extra.length > 0) out.push({ key: 'copyExtra', text: `Also has: ${extra.join(' / ')}`, rule: 'CR 707.9b: the copy effect gives it this besides the text of the card it copies' });
  return out;
}

const CHOICE_TEXT: Partial<Record<string, string>> = {
  cardName: 'Named', color: 'Chosen color', creatureType: 'Chosen creature type', cardType: 'Chosen card type', landType: 'Chosen land type',
  player: 'Chosen player', opponent: 'Chosen player', number: 'Chosen number', planeswalkerType: 'Chosen planeswalker type',
};
const COLOR_WORDS: Record<string, string> = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless' };

/**
 * What a permanent's "As ~ enters, choose ..." abilities chose ("Named: Jace Beleren", "Chosen color: Blue"): the choice is part of the permanent and public
 * (CR 614.12a, 607.2d); a secret choice the viewer may not know is not in the view (its values are left out) and is not shown.
 */
function enterChoiceLines(view: GameView, def: CardDef, face: number, o: GameObject): StatusLine[] {
  const out: StatusLine[] = [];
  const seen = new Set<string>();
  for (const a of abilitiesOf(def, face)) {
    if (a.kind !== 'static') continue;
    for (const e of a.effects) {
      if (e.s !== 'replace' || e.body.b !== 'enters') continue;
      for (const ch of e.body.choose ?? []) {
        if (seen.has(ch.link) || !o.links || !Object.hasOwn(o.links, ch.link)) continue;
        seen.add(ch.link);
        const v = o.links[ch.link]!;
        const word = (x: string) => (ch.what === 'color' ? (COLOR_WORDS[x] ?? x) : x);
        // CR 608.2d: "each player chooses": what each player chose, by name (the permanent's effects read each player's own choice); never for a secret choice the view hides (no `values`)
        const byPlayer = v.byPlayer && v.values && Object.keys(v.byPlayer).length > 0 ? Object.entries(v.byPlayer).map(([p, x]) => `${word(x)} (${p === view.viewer ? 'you' : (view.players.find((q) => q.id === p)?.name ?? p)})`) : undefined;
        const words = byPlayer ?? v.values?.map(word)
          ?? v.players?.map((p) => view.players.find((q) => q.id === p)?.name ?? p);
        const label = CHOICE_TEXT[ch.what] ?? 'Chosen';
        // CR 608.2d: a secret choice ("secretly choose an opponent", Guardian Archon) the viewer may not know: say that one was made, never what it is
        if ((!words || words.length === 0) && v.secret !== undefined) {
          out.push({ key: `chosen:${ch.link}`, text: `${label}: chosen in secret`, rule: 'CR 608.2d, 614.12a: chosen in secret as it entered; you learn it only when it is revealed' });
          continue;
        }
        if (!words || words.length === 0) continue;
        // the chooser of a secret choice sees the value and that the others don't; a value the game picked at random says so (Haktos the Unscarred)
        const note = v.secret !== undefined ? (view.viewer !== null && v.secret.includes(view.viewer) ? ' (secret: only you know)' : ' (secret)') : ch.random === true ? ' (at random)' : '';
        out.push({ key: `chosen:${ch.link}`, text: `${label}: ${words.join(', ')}${note}`, rule: v.secret !== undefined ? 'CR 608.2d, 614.12a: chosen in secret as it entered; the other players learn it when it is revealed' : ch.random === true ? 'CR 614.12a, 608.2d: picked at random as it entered; all players know it' : 'CR 614.12a, 607.2d: chosen as it entered; all players know it' });
      }
    }
  }
  return out;
}

/**
 * The abilities a merged permanent has from the cards under the one its picture shows (CR 702.140e, 731.2a: it has the abilities of every card it is
 * represented by), one line per such card: "From Illuna, Apex of Wishes: Flying; Trample; ...". Only the abilities it still has after the layers (an effect
 * that removes abilities removes these too, CR 613.1f); a face-down card gives none (CR 708.2a).
 */
export function mergedAbilityLines(view: GameView, o: GameObject, chars: Chars | null): StatusLine[] {
  if (!chars || o.faceDown || o.zone !== 'battlefield' || !o.components || o.components.length < 2) return [];
  const shown = defOf(view, o)?.id;
  const prefix = `c:merge@${o.id}@`;
  const out: StatusLine[] = [];
  const done = new Set<string>();
  for (const c of o.components) {
    const tag = String(c.mergedAt ?? 'base');
    if (c.faceDown || c.defId === shown || done.has(tag)) continue;
    done.add(tag);
    const texts = [...new Set(chars.abilities.filter((a) => a.parent === undefined && a.key.startsWith(`${prefix}${tag}:`)).map((a) => a.def.text?.trim() ?? ''))].filter((t) => t !== '');
    const name = view.defs[c.defId]?.name;
    if (texts.length === 0 || name === undefined) continue;
    out.push({ key: `merged:${tag}`, text: `From ${name}: ${texts.map((t) => t.replace(/~/g, chars.name || name)).join('; ')}`, rule: 'CR 702.140e, 731.2a: a merged permanent has the abilities of each of its cards' });
  }
  return out;
}

/** CR 723.3c: a card in exile that is the copy of a prepared permanent's prepare spell, with that permanent's name; null for any other object. */
export function preparedCopyOf(view: GameView, o: GameObject): string | null {
  if (!o.preparedFor) return null;
  const p = view.objects[o.preparedFor];
  const def = p ? view.defs[p.defId] : undefined;
  return def?.name ?? 'a prepared permanent';
}


/**
 * A dungeon card in the command zone (CR 309.2b): the room its venture marker is on and what the next venture does (CR 309.4-309.5a: the marker follows
 * one of the room's arrows, its owner choosing when there are two; from the bottommost room the dungeon is completed, CR 309.6-309.7). Public to every
 * player.
 */
export function dungeonStatusLines(o: GameObject): StatusLine[] {
  const dungeon = o.zone === 'command' ? dungeonOfObject(o) : undefined;
  const room = dungeon?.rooms[o.ventureRoom ?? 0];
  if (!dungeon || !room) return [];
  const roomText = (r: { name: string; text: string }): string => `${r.name} (${r.text.replace(/\.$/, '')})`;
  const next = room.next.map((i) => dungeon.rooms[i]).filter((r): r is NonNullable<typeof r> => r !== undefined);
  return [
    { key: 'venture', text: `Venture marker: ${roomText(room)}`, rule: 'CR 309.4: its room ability triggered as the marker moved into it' },
    next.length === 0
      ? { key: 'ventureNext', text: 'Last room: the dungeon is completed once this room\'s ability has left the stack', rule: 'CR 309.6, 309.7: the next venture brings in a new dungeon' }
      : { key: 'ventureNext', text: `Next venture: ${next.length > 1 ? `choose ${next.map(roomText).join(' or ')}` : roomText(next[0]!)}`, rule: 'CR 309.5a: the marker moves along one arrow; its owner chooses when there are two' },
  ];
}

/**
 * The card name(s) a face-down conspiracy's owner chose secretly (hidden agenda, double agenda, CR 702.106a-b): the view carries the link only to them, so
 * only they see it.
 */
export function secretNameLines(o: GameObject): StatusLine[] {
  const names = o.zone === 'command' && o.faceDown ? (o.links?.['cardName']?.values ?? []).map(String) : [];
  return names.length > 0 ? [{ key: 'secretName', text: `Secretly named: ${names.join(' and ')}`, rule: 'CR 702.106a-b: only you know the name until you turn it face up' }] : [];
}

/**
 * The total of a cumulative upkeep paid `n` times (CR 702.24a): mana added up ("{3}", "{2}{G}{G}"), life added up ("4 life"), any other cost once with
 * how many times ("Add {R} (2 times)"). Null when the abilities have no cumulative upkeep.
 */
export function cumulativeUpkeepText(abilities: readonly AbilityDef[], n: number): string | null {
  const a = abilities.find((x): x is Extract<AbilityDef, { kind: 'keyword' }> => x.kind === 'keyword' && x.keyword === 'cumulative upkeep');
  if (!a) return null;
  const cost = (a as { cost?: { mana?: readonly { kind: string; amount?: number }[]; other?: readonly { kind: string; amount?: unknown }[] } }).cost;
  const mana = cost?.mana ?? [];
  const other = cost?.other ?? [];
  if (mana.length > 0 && other.length === 0) {
    const generic = mana.reduce((t, m) => t + (m.kind === 'generic' ? m.amount ?? 0 : 0), 0) * n;
    const rest = mana.filter((m) => m.kind !== 'generic');
    const symbols = [...(generic > 0 ? [{ kind: 'generic', amount: generic }] : []), ...Array.from({ length: n }, () => rest).flat()];
    return formatManaCost(symbols as never);
  }
  if (mana.length === 0 && other.length === 1 && other[0]!.kind === 'payLife' && typeof other[0]!.amount === 'number') return `${other[0]!.amount * n} life`;
  const words = /^Cumulative upkeep\s*(?:--|\u2014|-)?\s*(.+?)\.?$/i.exec(a.text ?? '')?.[1];
  if (!words) return null;
  return n === 1 ? words : `${words} (${n} times)`;
}
