/**
 * Display names for the objects and players a decision mentions, read only from a `GameView` (never a raw state: a hidden card stays hidden, CR 400.2).
 */
import { HIDDEN_DEF, type GameObject, type GameView, type ManaType, type ObjectId, type PlayerId } from '@openmtg/engine';
import { charsOf, isTokenCopy, namelessName, permanentInfo } from '../board/model';
import { faceDownName, isFaceDownObject } from '../cards/objectStatus';
import { stackItems } from '../board/model';

export function playerName(view: GameView, id: PlayerId): string {
  return view.players.find((p) => p.id === id)?.name ?? id;
}

export function isPlayer(view: GameView, id: string): boolean {
  return view.players.some((p) => p.id === id);
}

function objectOf(view: GameView, id: ObjectId): GameObject | undefined {
  return view.objects[id] ?? view.lki[id]?.object;
}

/** Split cards (aftermath cards are split cards too, CR 702.127a): outside the stack their characteristics are both halves combined, name included (CR 709.4). */
const SPLIT_LAYOUTS = ['split', 'aftermath'];

/**
 * The name a viewer may see: the current face's name ("Fire // Ice" for a split card outside the stack, the cast half on the stack, CR 709.3-4), "Hidden
 * card" for a card in a hidden zone, the source's name for an ability on the stack.
 */
export function objectName(view: GameView, id: ObjectId): string {
  const o = objectOf(view, id);
  if (!o) return id;
  if (o.defId === HIDDEN_DEF) return o.faceDown ? 'Face-down permanent' : 'Hidden card';
  const def = view.defs[o.defId];
  const whole = def !== undefined && SPLIT_LAYOUTS.includes(def.layout) && o.zone !== 'stack';
  const base = def ? (whole ? def.name : (def.faces[o.face]?.name ?? def.name)) : o.defId;
  if (o.kind === 'ability') return `Ability of ${o.stack?.sourceName ?? base}`;
  // M6-11 (CR 708.2a, 708.5-708.6): a face-down permanent or spell, named by how it came to be face down, and by its card only for a viewer who may look at it
  // (another player's has the engine's pseudo-definition, which has no name).
  if (isFaceDownObject(o)) return faceDownName(view, o);
  if (o.faceDown) return `Face-down ${base}`;
  // A permanent or a spell is named by its characteristics after the layers: a copy has the name of what it copies, and a name-changing effect applies
  // (CR 707.2, 201.2); one that has left, as it last existed (CR 608.2h). `||`, not `??`: a name after the layers can be '' (CR 708.2a).
  if (o.zone === 'battlefield' || o.zone === 'stack') {
    const chars = view.objects[id] === o ? charsOf(view, o) : (view.lki[id]?.chars ?? null);
    if (chars?.name === '' && def?.name) return namelessName(chars);
    return chars?.name || base;
  }
  return base;
}

/** A player id or an object id, named. */
export function entityName(view: GameView, id: string): string {
  return isPlayer(view, id) ? playerName(view, id) : objectName(view, id);
}

const ZONE_WORDS: Record<string, string> = {
  hand: 'in hand', library: 'in library', graveyard: 'in graveyard', exile: 'in exile', stack: 'on the stack', command: 'in the command zone',
};

/** "Grizzly Bears (Bob's, tapped)", "Island (owned by Bob)": the name plus where it is and whose it is, when that is not obvious. */
export function objectLabel(view: GameView, id: ObjectId): string {
  const o = objectOf(view, id);
  if (!o) return id;
  const bits: string[] = [];
  if (o.controller !== view.viewer) bits.push(`${playerName(view, o.controller)}'s`);
  // a permanent controlled by another than its owner (CR 108.3): it goes to its owner's graveyard or hand when it leaves
  // an object known only from its last known information has left that zone (CR 400.7): a spell's current target that died, listed again for a copy (CR 707.10c)
  const gone = !Object.hasOwn(view.objects, id);
  if (gone) {
    bits.push(`no longer ${o.zone === 'battlefield' ? 'on the battlefield' : ZONE_WORDS[o.zone] ?? o.zone}`);
    return `${objectName(view, id)} (${bits.join(', ')})`;
  }
  if (o.zone === 'battlefield' && o.owner !== o.controller) bits.push(`owned by ${o.owner === view.viewer ? 'you' : playerName(view, o.owner)}`);
  if (o.zone !== 'battlefield') {
    bits.push(ZONE_WORDS[o.zone] ?? o.zone);
    // counters are public in every zone (CR 122.1): two suspended cards of one name read apart by their time counters (CR 702.62a)
    if (o.zone !== 'stack') for (const [k, n] of Object.entries(o.counters ?? {})) if (n > 0) bits.push(`${n} ${k} counter${n === 1 ? '' : 's'}`);
  } else {
    if (o.tapped) bits.push('tapped');
    // CR 701.54a: the Ring-bearer, so a choice of a new Ring-bearer or of a creature to sacrifice shows which one it is now
    if (view.designations.ring?.[o.controller]?.bearer === id) bits.push('Ring-bearer');
    // CR 701.37b: a monstrous permanent reads apart from a fresh one of the same name
    if (o.monstrous === true) bits.push('monstrous');
    // what tells two permanents of one name apart (the legend rule's choice, CR 704.5j): marked damage and counters
    if (o.damage > 0) bits.push(`${o.damage} damage`);
    for (const [k, n] of Object.entries(o.counters ?? {})) if (n > 0) bits.push(`${n} ${k} counter${n === 1 ? '' : 's'}`);
  }
  // CR 508.1, 506.4c: when the attackers attack different players, planeswalkers or battles, an attacker says what it attacks, so two with the same
  // name can be told apart ("choose a source")
  const attackers = view.combat?.attackers ?? [];
  const atk = o.zone === 'battlefield' ? attackers.find((a) => a.id === id) : undefined;
  if (atk && attackers.some((a) => a.defender !== atk.defender)) bits.push(atk.defender === null ? 'attacking' : `attacking ${defenderName(view, atk.defender)}`);
  const name = objectName(view, id);
  const card = printedCardName(view, o, name);
  if (card !== null) bits.unshift(`card: ${card}`);
  // a token copy of a card reads apart from the card (CR 111.10, 707.2): Heat Shimmer's copy of a commander is the one exiled at the end step
  else if ((o.zone === 'battlefield' || o.zone === 'stack') && isTokenCopy(o, view.defs[o.defId] ?? null)) bits.unshift('token copy');
  return bits.length ? `${name} (${bits.join(', ')})` : name;
}

/**
 * Whom an attacker attacks (CR 508.1b): a player by name, a planeswalker or battle with whose it is ("Jace, the Mind Sculptor (Carol's)"), so two of one name
 * read apart; a copy says which card it is ("Jace Beleren (card: Spark Double, Bob's)", CR 707.2), as every other choice names it, so the original and its
 * copy are told apart in the attack menu and on the blockers' list.
 */
export function defenderName(view: GameView, id: string): string {
  if (isPlayer(view, id)) return playerName(view, id);
  const o = objectOf(view, id);
  if (!o) return objectName(view, id);
  const name = objectName(view, id);
  const card = printedCardName(view, o, name);
  const what = card !== null ? `card: ${card}, ` : o.zone === 'battlefield' && isTokenCopy(o, view.defs[o.defId] ?? null) ? 'token copy, ' : '';
  return `${name} (${what}${playerName(view, o.controller)}'s)`;
}

/**
 * CR 508.1b: what each of these players, planeswalkers and battles is called in an attack menu: `defenderName`, and two that would read alike are numbered and
 * say their loyalty or defense ("Invasion of Gobakhan (Bob's) #1, defense 1"), so the player can tell which one each creature attacks.
 */
export function defenderLabels(view: GameView, ids: readonly string[]): Record<string, string> {
  const plain = ids.map((id) => defenderName(view, id));
  const numbered = numberDuplicates(plain);
  return Object.fromEntries(ids.map((id, i) => {
    if (numbered[i] === plain[i]) return [id, plain[i]!];
    const counters = objectOf(view, id)?.counters ?? {};
    const left = counters['defense'] !== undefined ? `, defense ${counters['defense']}` : counters['loyalty'] !== undefined ? `, loyalty ${counters['loyalty']}` : '';
    return [id, `${numbered[i]}${left}`];
  }));
}

/**
 * The card a permanent or spell is, when its name now is another (a Clone that copies Wind Drake, Volrath's Shapeshifter with a creature card on top of the
 * graveyard, CR 707.2, 201.2): two objects of one name then read apart by what each really is. Null for a card named as printed, a token, and a face-down one.
 */
function printedCardName(view: GameView, o: GameObject, name: string): string | null {
  if (o.kind !== 'card' || (o.zone !== 'battlefield' && o.zone !== 'stack') || o.faceDown || isFaceDownObject(o) || o.defId === HIDDEN_DEF) return null;
  const def = view.defs[o.defId];
  if (!def || def.name === name || def.faces.some((f) => f.name === name)) return null;
  return def.name;
}

/** Number the labels that occur more than once, in list order ("Forest #1", "Forest #2"); unique labels stay as they are. */
export function numberDuplicates(labels: readonly string[]): string[] {
  const total = new Map<string, number>();
  for (const l of labels) total.set(l, (total.get(l) ?? 0) + 1);
  const seen = new Map<string, number>();
  return labels.map((l) => {
    if ((total.get(l) ?? 0) < 2) return l;
    const n = (seen.get(l) ?? 0) + 1;
    seen.set(l, n);
    return `${l} #${n}`;
  });
}

/**
 * Labels for a list of ids, numbered when two would read the same ("Forest #1", "Forest #2"). Spells and abilities on the stack that would read the same
 * say what tells them apart first: a copy is "copy", an ability is quoted by its text, and each says where it is on the stack ("top", "2nd from the top"),
 * so two abilities of one card or a copy and its original are chosen knowingly (CR 601.2c, 707.10).
 */
export function distinctLabels(view: GameView, ids: readonly string[]): Record<string, string> {
  const plain = ids.map((id) => (isPlayer(view, id) ? playerName(view, id) : objectLabel(view, id)));
  const labels = numberDuplicates(withStackDetails(view, ids, withStateDetails(view, ids, withTypeDetails(view, ids, withCombatDetails(view, ids, plain)))));
  return Object.fromEntries(ids.map((id, i) => [id, labels[i]!]));
}

const ordinal = (n: number): string => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;

/** An ability's text for a label: a triggered ability's effect without its trigger condition ("When ~ enters, "), cut short past 60 characters. */
function shortText(text: string): string {
  const whole = text.replace(/\s+/g, ' ').trim();
  const effect = whole.replace(/^(?:When|Whenever|At)\b[^,]*, /, '');
  const t = effect !== '' ? effect.charAt(0).toUpperCase() + effect.slice(1) : whole;
  return t.length > 60 ? `${t.slice(0, 57).trimEnd()}…` : t;
}

/**
 * Permanents whose labels would read the same but whose type lines differ (a Clone of Grizzly Bears and a Clone of a Phantasmal Image copy of it: the second is
 * an Illusion, CR 707.2, 707.9b) say their type line, so they are not told apart only by a number.
 */
function withTypeDetails(view: GameView, ids: readonly string[], labels: readonly string[]): string[] {
  const typeLine = (id: string): string | null => {
    const o = view.objects[id];
    const c = o !== undefined && o.zone === 'battlefield' && !o.faceDown ? charsOf(view, o) : null;
    return c ? [...c.supertypes, ...c.types].join(' ') + (c.subtypes.length > 0 ? ` — ${c.subtypes.join(' ')}` : '') : null;
  };
  return labels.map((l, i) => {
    const group = labels.flatMap((x, j) => (x === l ? [j] : []));
    if (group.length < 2) return l;
    const lines = group.map((j) => typeLine(ids[j]!));
    const mine = typeLine(ids[i]!);
    return mine !== null && lines.some((t) => t !== mine) ? `${l}, ${mine}` : l;
  });
}

/**
 * CR 506.4: a creature in combat listed with a namesake of the same controller that is not in combat the same way says so ("attacking", "blocking Grizzly
 * Bears"), so the blockers among five Grizzly Bears read apart without looking at the board ("tapped" alone does not say why).
 */
function withCombatDetails(view: GameView, ids: readonly string[], labels: readonly string[]): string[] {
  const combat = view.combat;
  if (!combat) return [...labels];
  const key = (id: string): string | null => {
    const o = view.objects[id];
    return o !== undefined && o.zone === 'battlefield' && !o.faceDown && o.defId !== HIDDEN_DEF ? `${o.controller}|${objectName(view, id)}` : null;
  };
  const state = (i: number): string => {
    const id = ids[i]!;
    const blocker = combat.blockers.find((b) => b.id === id);
    if (blocker) return blocker.blocking.length === 1 ? `blocking ${objectName(view, blocker.blocking[0]!)}` : 'blocking';
    return combat.attackers.some((a) => a.id === id) && !labels[i]!.includes('attacking') ? 'attacking' : '';
  };
  return labels.map((l, i) => {
    const k = key(ids[i]!);
    const mine = state(i);
    if (k === null || mine === '' || !ids.some((id, j) => j !== i && key(id) === k && state(j) !== mine)) return l;
    return l.endsWith(')') ? `${l.slice(0, -1)}, ${mine})` : `${l} (${mine})`;
  });
}

/**
 * Permanents whose labels would still read the same say what else tells them apart, when it differs among them: summoning sickness (CR 302.6) and the Auras and
 * Equipment attached to each (CR 301.5, 303.4). The legend rule's choice (CR 704.5j) lists the copy that just entered next to the one already there.
 */
function withStateDetails(view: GameView, ids: readonly string[], labels: readonly string[]): string[] {
  const details = (id: string): string => {
    const o = view.objects[id];
    if (o === undefined || o.zone !== 'battlefield' || o.faceDown || o.defId === HIDDEN_DEF) return '';
    const bits: string[] = [];
    const info = permanentInfo(view, o);
    if (info.isCreature && info.summoningSick) bits.push('summoning sick');
    // a Class's level and whether a Case is solved (CR 716.2b, 719.3b): Confiscate on the level 2 one of two Rogue Classes
    const def = view.defs[o.defId];
    const sub = def?.faces.flatMap((f) => f.subtypes) ?? [];
    if (sub.includes('Class')) bits.push(`level ${o.classLevel ?? 1}`);
    if (sub.includes('Case')) bits.push(o.solved === true ? 'solved' : 'not solved');
    const attached = view.zones.battlefield.filter((a) => view.objects[a]?.attachedTo === id).map((a) => objectName(view, a));
    if (attached.length > 0) bits.push(`with ${attached.join(', ')}`);
    // an Aura, Equipment or Role says what it is attached to (two Monster Roles offered for a bargain sacrifice, CR 303.7, 702.166a)
    const host = o.attachedTo !== undefined ? view.objects[o.attachedTo] : undefined;
    if (host !== undefined && o.attachedTo !== undefined) bits.push(`on ${host.controller !== view.viewer ? `${playerName(view, host.controller)}'s ` : ''}${objectName(view, o.attachedTo)}`);
    return bits.join(', ');
  };
  return labels.map((l, i) => {
    const group = labels.flatMap((x, j) => (x === l ? [j] : []));
    if (group.length < 2) return l;
    const mine = details(ids[i]!);
    if (mine === '' || group.every((j) => details(ids[j]!) === mine)) return l;
    return l.endsWith(')') ? `${l.slice(0, -1)}, ${mine})` : `${l} (${mine})`;
  });
}

/**
 * The labels of the mana sources a payment by hand lists: sources whose labels read the same say what is attached to them (two Utopia Sprawls on one of three
 * Forests, CR 303.4) before they are numbered.
 */
export function manaSourceLabels(view: GameView, ids: readonly string[], labels: readonly string[]): string[] {
  return numberDuplicates(withStateDetails(view, ids, labels));
}

function withStackDetails(view: GameView, ids: readonly string[], labels: readonly string[]): string[] {
  const count = new Map<string, number>();
  for (const l of labels) count.set(l, (count.get(l) ?? 0) + 1);
  if (![...count.values()].some((n) => n > 1)) return [...labels];
  const items = stackItems(view);
  return labels.map((l, i) => {
    if ((count.get(l) ?? 0) < 2) return l;
    const at = items.findIndex((it) => it.id === ids[i]);
    const item = items[at];
    if (!item) return l;
    const bits: string[] = [];
    if (item.isCopy) bits.push('copy');
    if (item.kind !== 'spell' && item.text) bits.push(`“${shortText(item.text)}”`);
    bits.push(at === 0 ? 'top of the stack' : `${ordinal(at + 1)} from the top`);
    return `${l}: ${bits.join(', ')}`;
  });
}

/**
 * Engine labels write a card's reference to itself as "~" (the Oracle "this card", CR 201.5): show the source's name instead. Until the engine fills the
 * name into its labels, the client does it where the source is known.
 */
export function withSelfName(text: string, sourceName: string | undefined): string {
  return sourceName ? text.replace(/~/g, sourceName) : text;
}

export const MANA_NAMES: Record<ManaType, string> = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless' };

/**
 * The label of a listed option that stands for an object (an engine option id "object:<id>", as proliferate's): with the name of its controller first when
 * that is not the player choosing ("Bob's History of Benalia (lore)"), so the same card of two players reads apart. Other options keep their label.
 */
export function optionLabel(view: GameView, chooser: PlayerId, option: { id: string; label: string }): string {
  // a player option that is the chooser ("As Stuffy Doll enters, choose a player."): "Alice (you)"
  if (option.id === chooser && isPlayer(view, option.id) && !/\(you\b/.test(option.label)) return `${option.label} (you)`;
  const m = /^object:(.+)$/.exec(option.id);
  const o = m ? objectOf(view, m[1]!) : undefined;
  if (!o || o.controller === chooser) return option.label;
  return `${playerName(view, o.controller)}'s ${option.label}`;
}
