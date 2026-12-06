/**
 * The per-layer modification functions (CR 613.1-613.4). Owner: WP9. Contract: statics/api.ts#ApplyMods.
 *
 * `applyMods(c, mods, subject, s, all, fx)` applies the modifications of ONE effect, in the order written, to the characteristics `c` of `subject` and returns
 * the result. It is PURE: `c` and every array inside it are left alone, a changed copy is returned (the layer system keeps the characteristics of the other
 * objects, and the dependency check of CR 613.8 applies a modification to a scratch copy, so nothing here may edit in place). A modification of a layer this
 * build does not implement (1a, 1b, 3: milestone 6) changes nothing.
 *
 * Quantities are evaluated against `all`, the characteristics BEFORE this effect touched any object (CR 613.8c: each effect is applied as a whole), through
 * statics/match.ts; one that cannot be determined leaves that characteristic alone (a characteristic-defining "*" stays "*", which the rest of the engine reads
 * as "not evaluated" and treats as manual).
 */
import type { Color } from '../types/mana';
import { COLORS, COLOR_NAMES, sortColors } from '../types/mana';
import { commanderIdentity } from './commander';
import { CHOSEN_KEYWORDS, type AbilityDef, type Modification, type ObjRef, type ObjectFilter, type TypeChange } from '../types/ability';
import type { ObjectId } from '../types/ids';
import { CARD_TYPES, cardTypeNamed } from '../types/card';
import { pluralForms } from '../util/plurals';
import type { ZoneKind } from '../types/state';
import type { Chars } from '../rules/characteristics';
import { grantedAbilities, keywordsOfAbilities } from './abilities';
import type { ApplyMods, CharAbility, ModContext } from './api';
import { colorFromWord, eachMatching, evalQuantity, filterMatches, objectsOf, playerOf, type EvalCx } from './match';
import { readLink } from './links';
import { BASIC_LAND_TYPES, CREATURE_TYPES, hasTypeFor, subtypeClass, type SubtypeClass } from './subtypes';

const INTEGER = /^-?\d+$/;

/** CR 122.1b: the keywords a keyword counter can be (std-combat-2: kept in types/ability.ts, which the parser may import too). */
export { KEYWORD_COUNTERS } from '../types/ability';

// ---- layer 2 (CR 613.1b) ----------------------------------------------------------------------------------------------------

function layer2(c: Chars, m: Extract<Modification, { layer: 2 }>, cx: EvalCx): Chars {
  const p = playerOf(cx, m.controller);
  if (p === undefined || p === c.controller) return c;
  // M12-2 (m12 design E26): CR 800.4b, "If an object would change to the control of a player who has left the game, it doesn't." (Multiplayer only: a
  // two-player game is over when a player loses, and its last state is read as it was.)
  if (cx.s.options.multiplayer !== undefined && cx.s.players.find((x) => x.id === p)?.hasLost === true) return c;
  return { ...c, controller: p };
}

// ---- layer 4 (CR 613.1d, 205.3d, 305.7) -------------------------------------------------------------------------------------

const withAll = (list: readonly string[], add: readonly string[]): string[] => [...list, ...add.filter((x, i) => !list.includes(x) && add.indexOf(x) === i)];

/** The values a link stored for "the chosen ..." (colors, creature types, card types). */
function chosenValues(cx: EvalCx, link: string | undefined): string[] {
  if (link === undefined) return [];
  const src = cx.source === null ? undefined : cx.s.objects[cx.source];
  const own = readLink(src, link)?.values;
  if (own !== undefined && own.length > 0) return own;
  // edhj1 (CR 903.3, 113.6; Clara Oswald): "choose a color before the game begins": the color belongs to the commander card, whatever zone it is in
  if (link === 'color' && src?.cardId !== undefined && cx.s.defs[src.defId]?.faces.some((f) => f.abilities.some((a) => a.kind === 'static' && a.effects.some((e) => e.s === 'pregame' && e.action === 'chooseCommanderColor')))) {
    for (const p of cx.s.players) {
      const choice = p.commanders?.find((r) => r.card === src.cardId)?.colorChoice;
      if (choice !== undefined) return [COLOR_NAMES[choice]];
    }
  }
  return own ?? [];
}

/**
 * Type changes. `set` replaces; `add` adds; `remove` removes; `chosen` names a link whose values join the list (a creature type chosen as the permanent entered).
 * For subtypes `set` replaces only the subtypes of the class(es) it names (CR 305.7, 205.3d): "becomes a Mountain" keeps a creature type and loses the old
 * land types. CR 305.7 also makes a land whose land type is set to a basic land type lose the abilities generated from its rules text; abilities granted by
 * other effects (layer 6, later) are not affected. Afterwards the object keeps only subtypes that correspond to one of its card types (CR 205.3d).
 */
function layer4(c: Chars, m: Extract<Modification, { layer: 4 }>, cx: EvalCx): Chars {
  // FAST3 T13: `chosenSets` makes the chosen values a `set` (nothing chosen: no change)
  const setChosen = (t: TypeChange | undefined): TypeChange | undefined => {
    if (t?.chosenSets !== true) return t;
    const picked = chosenValues(cx, t.chosen);
    const { chosen: _c, chosenSets: _s, ...rest } = t;
    return picked.length === 0 ? rest : { ...rest, set: [...(rest.set ?? []), ...picked] };
  };
  const change = (list: readonly string[], t0: TypeChange | undefined): string[] => {
    const t = setChosen(t0);
    if (!t) return list.slice();
    let out = t.set !== undefined ? [...new Set(t.set)] : list.slice();
    if (t.add) out = withAll(out, t.add);
    out = withAll(out, chosenValues(cx, t.chosen));
    if (t.remove) out = out.filter((x) => !t.remove!.includes(x));
    return out;
  };

  const types = change(c.types, m.types) as Chars['types'];
  const supertypes = change(c.supertypes, m.supertypes) as Chars['supertypes'];

  let subtypes = c.subtypes.slice();
  const st = setChosen(m.subtypes);
  let lostRulesText = false;
  // trek-1 (CR 205.3m): a subtype in no list of this build, on a creature or kindred that isn't a planeswalker (whose unlisted subtypes are planeswalker types,
  // CR 205.3j), is a creature type newer than the list, as rules/filter.ts#creatureTypesOf counts it: "becomes a Doctor" replaces it and "loses all creature
  // types" removes it, and "is a Borg" names one (assimilate). Every other unlisted subtype keeps having no class. trek-10: the creature types the cards of the
  // game's own sets print (Borg, Klingon, Vulcan, Officer...) are in the list now (statics/subtypes.ts#PRINTED_CREATURE_TYPES), so a changeling has them and a
  // noncreature loses them (CR 205.3d); this fallback is only for a type newer than that list.
  const unlistedCreature = (types.includes('Creature') || types.includes('Kindred')) && !types.includes('Planeswalker');
  const classOf = (t: string): SubtypeClass | undefined => subtypeClass(t) ?? (unlistedCreature ? 'creature' : undefined);
  if (st) {
    if (st.set !== undefined && st.setAll === true) subtypes = []; // edh-d-105 (CR 707.9b, 205.1a; The Eleventh Hour ruling 2023-10-13): every other subtype goes
    if (st.set !== undefined) {
      const classes = new Set(st.set.map(classOf).filter((k) => k !== undefined));
      subtypes = subtypes.filter((t) => {
        const k = classOf(t);
        return k === undefined || !classes.has(k);
      });
      subtypes = withAll(subtypes, st.set);
      lostRulesText = (types as string[]).includes('Land') && st.set.some((t) => BASIC_LAND_TYPES.includes(t)); // CR 305.7
    }
    // edh-zones-24 (CR 613.1d, 205.3m; Duplicant): the creature types become those of the object the reference names (none: no creature types); nothing while it names no object
    if (st.setFrom !== undefined) {
      const src = objectsOf(cx, st.setFrom)[0];
      const theirs = src === undefined ? undefined : cx.all.get(src)?.subtypes.filter((t) => classOf(t) === 'creature');
      if (theirs !== undefined) subtypes = withAll(subtypes.filter((t) => classOf(t) !== 'creature'), theirs);
    }
    if (st.add) subtypes = withAll(subtypes, st.add);
    if (st.all) subtypes = withAll(subtypes, CREATURE_TYPES); // CR 702.73a: every creature type
    if (st.removeAll === 'creature') subtypes = subtypes.filter((t) => classOf(t) !== 'creature'); // FAST5 T41, CR 205.3m: "loses all creature types" (trek-1: unlisted ones too)
    if (st.removeAll === 'land') subtypes = subtypes.filter((t) => subtypeClass(t) !== 'land'); // std-mana-1, CR 205.3i, 305.7: "loses all land types"
    subtypes = withAll(subtypes, chosenValues(cx, st.chosen));
    if (st.remove) subtypes = subtypes.filter((x) => !st.remove!.includes(x));
  }
  if (m.types || st) subtypes = subtypes.filter((t) => hasTypeFor(subtypeClass(t), types)); // CR 205.3d
  // CR 205.3d, 205.3j: an object that stops being a planeswalker loses its planeswalker types (the subtypes of no listed class, as rules/filter.ts#planeswalkerTypesOf reads them)
  if (c.types.includes('Planeswalker') && !types.includes('Planeswalker')) subtypes = subtypes.filter((t) => subtypeClass(t) !== undefined);

  let abilities = c.abilities;
  let keywords = c.keywords;
  if (lostRulesText) {
    // CR 305.7: the rules text it loses is its own: printed, keyword-generated and (M6-0, m6 design 4.1) copied abilities (a copy's rules text, CR 707.2)
    abilities = abilities.filter((a) => a.origin !== 'printed' && a.origin !== 'keyword' && a.origin !== 'copied');
    keywords = keywordsOfAbilities(abilities);
  }
  // edh-next-146 (CR 612.8, 201.2, 607.2d; Psychic Paper): the name the source's link holds (the last one chosen); nothing chosen changes nothing
  const chosenName = m.namedChosen === undefined ? undefined : chosenValues(cx, m.namedChosen)[0];
  let names = chosenName !== undefined && chosenName !== '' ? [chosenName] : m.named !== undefined ? [m.named] : c.names;
  // edh-j-614 (CR 201.2, 201.2a; Spy Kit; cites unverified): every name of the cards of this game (its definitions) of the kinds the change names, after the names it has
  if (m.allNames !== undefined) {
    const want = m.allNames;
    const extra = new Set<string>();
    for (const d of Object.values(cx.s.defs)) {
      if (d.isToken) continue;
      // a card is what its front face is outside the battlefield (CR 711.2, 712.8a; cites unverified): a transforming or modal back face is not a card of its own; split and adventure cards have all their names
      const front = d.faces[0];
      if (front === undefined || !front.types.some((t) => want.types.includes(t)) || (want.notSupertypes ?? []).some((x) => (front.supertypes as string[]).includes(x))) continue;
      if (d.layout === 'split' || d.layout === 'adventure') for (const f of d.faces) extra.add(f.name);
      else extra.add(front.name);
    }
    names = [...names, ...[...extra].sort().filter((n) => !names.includes(n))];
  }
  return { ...c, types, subtypes, supertypes, abilities, keywords, names }; // FAST5 T69, CR 201.2
}

// ---- layer 5 (CR 613.1e) ----------------------------------------------------------------------------------------------------

/**
 * `colors.chosen` names a link whose values are the chosen colors: with neither `set` nor `add` the chosen colors ARE the object's colors ("becomes the color
 * of your choice"), otherwise they are added.
 */
function layer5(c: Chars, m: Extract<Modification, { layer: 5 }>, cx: EvalCx): Chars {
  const k = m.colors;
  let colors: Color[] = k.set !== undefined ? sortColors(k.set) : c.colors.slice();
  const chosen = chosenValues(cx, k.chosen).flatMap((v) => { const col = colorFromWord(v); return col ? [col] : []; });
  if (chosen.length > 0) colors = k.set === undefined && k.add === undefined ? sortColors(chosen) : sortColors([...colors, ...chosen]);
  if (k.add) colors = sortColors([...colors, ...k.add]);
  if (k.remove) colors = colors.filter((x) => !k.remove!.includes(x));
  return { ...c, colors };
}

// ---- layer 6 (CR 613.1f) ----------------------------------------------------------------------------------------------------

/** Does a name in `remove` (a keyword, or "activated", "triggered", "static", "mana") name this ability? */
function removalNames(a: CharAbility, names: readonly string[]): boolean {
  const d = a.def;
  // edh-c-56 (CR 702.16b; Cephalid Snitch): "protection:color:B" names protection from that one quality only, never protection from another quality
  if (d.kind === 'keyword' && d.keyword === 'protection' && typeof d.quality === 'string' && names.includes(`protection:${d.quality}`)) return true;
  if (d.kind === 'keyword' && d.keyword === 'bands with other' && names.includes('banding')) return true; // edhe155 (CR 702.22b): losing banding loses every "bands with other" ability as well
  if (d.kind === 'keyword') return names.includes(d.keyword) || (d.keyword === 'landwalk' && d.quality !== undefined && names.includes(`landwalk:${d.quality}`)); // edh-c-34 (CR 702.14c): "loses islandwalk" takes away that landwalk only
  if (names.includes(d.kind)) return true;
  return d.kind === 'activated' && d.isMana === true && names.includes('mana');
}

/** edh-e-48: an ability without the display fields (text, sentence, span, key, src, prov), so a printed ability and the same words quoted in a grant compare equal. */
function abilityIdentity(d: AbilityDef): string {
  return JSON.stringify(d, (k, v: unknown) => (k === 'text' || k === 'sentence' || k === 'span' || k === 'key' || k === 'src' || k === 'prov' ? undefined : v !== null && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1))) : v));
}

/** edh-perms-4: the same enchant restriction (the filters as the model states them, key order aside). */
const canon = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) => (x !== null && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const sameFilter = (a: unknown, b: unknown): boolean => canon(a ?? {}) === canon(b ?? {});


/** Drop what was generated by an ability that is no longer there (the expansion of a removed keyword). */
function dropOrphans(list: CharAbility[]): CharAbility[] {
  const keys = new Set(list.map((a) => a.key));
  return list.filter((a) => a.parent === undefined || keys.has(a.parent));
}

/**
 * Layer 6, in the order the pieces of one modification are written: lose everything, lose the named, "can't have" (removes what is there now and refuses
 * every grant that comes later in timestamp order), then gain. The abilities this layer adds carry `g:<effect id>:<n>` keys.
 */
function layer6(c: Chars, m: Extract<Modification, { layer: 6 }>, fx: ModContext, cx: EvalCx): Chars {
  let abilities = c.abilities;
  let cantHave = c.cantHave;
  if (m.removeAll) abilities = m.exceptMana === true ? abilities.filter((a) => a.def.kind === 'activated' && a.def.isMana === true) : []; // edh-d-46 (CR 613.1f, 605.1a): "except mana abilities"
  if (m.remove && m.remove.length > 0) abilities = dropOrphans(abilities.filter((a) => !removalNames(a, m.remove!)));
  // edh-e-48 (CR 613.1f, 113.10; Glittering Lynx): "loses 'Prevent all damage that would be dealt to this creature.'": each ability that is the same as a quoted one goes (display text aside)
  if (m.removeAbilities && m.removeAbilities.length > 0) {
    const gone = new Set(m.removeAbilities.map(abilityIdentity));
    abilities = dropOrphans(abilities.filter((a) => !gone.has(abilityIdentity(a.def))));
  }
  if (m.removeEnchant !== undefined) abilities = dropOrphans(abilities.filter((a) => !(a.def.kind === 'keyword' && a.def.keyword === 'enchant' && sameFilter(a.def.filter, m.removeEnchant!)))); // edh-perms-4 (CR 702.5a, 613.1f)
  if (m.cantHave && m.cantHave.length > 0) {
    cantHave = withAll(cantHave, m.cantHave);
    abilities = dropOrphans(abilities.filter((a) => !(a.def.kind === 'keyword' && m.cantHave!.includes(a.def.keyword))));
  }
  if (m.add && m.add.length > 0) abilities = [...abilities, ...grantedAbilities(fx.id, fx.timestamp, withGrantor(withChosenQualities(m.spendColorAsAny === undefined ? m.add : m.add.map((d) => spendingColorAsAny(d, m.spendColorAsAny!)), cx), fx.source, fx.source === null ? 'battlefield' : cx.s.objects[fx.source]?.zone ?? 'battlefield', fx.source === null ? undefined : cx.s.defs[cx.s.objects[fx.source]?.defId ?? '']?.name), c, cantHave, fx.source)];
  // edh-c-59 (CR 702.16a, 105.1, 613.1f; Earnest Fellowship): "each creature has protection from each of its colors": one protection for each color the object has as layer 6 begins (its colors are
  // settled by layer 5); only the affected object itself (ref subject), never another object's colors
  if (m.protectionFromColorsOf?.ref === 'subject' && c.colors.length > 0) {
    const word: Record<string, string> = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
    const own: AbilityDef[] = c.colors.map((k) => ({ kind: 'keyword', keyword: 'protection', quality: `color:${k}`, text: `protection from ${word[k] ?? k}` }) as AbilityDef);
    abilities = [...abilities, ...grantedAbilities(`${fx.id}~pc`, fx.timestamp, own, c, cantHave)];
  }
  // edh-e-61 (CR 702.16a, 105.1, 613.1f; Empty-Shrine Kannushi): "protection from each color among permanents you control": one protection for each color the listed objects have as layer 6 begins
  // (settled by layer 5), in the order white, blue, black, red, green; a colorless object has none
  if (m.protectionFromColorsAmong !== undefined) {
    const word: Record<string, string> = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
    const among = new Set<string>();
    for (const id of objectsOf(cx, m.protectionFromColorsAmong)) for (const k of cx.all.get(id)?.colors ?? []) among.add(k);
    // edh-b-19 (CR 702.16c, 613.1f; Pledge of Loyalty: "This effect doesn't remove this Aura."): with `protectionKeepsAttached`, each protection names the source of the effect as an
    // attachment it does not remove (`exceptAttached`, as statics/mods.ts#withGrantor writes the granting object of sta.edhpm21.grant.protection.keepsAura)
    const keeps = m.protectionKeepsAttached === true && cx.source !== null ? { exceptAttached: { ref: 'fixed', objects: [{ id: cx.source, zone: 'battlefield' }], source: true } } : {};
    const own: AbilityDef[] = ['W', 'U', 'B', 'R', 'G'].filter((k) => among.has(k)).map((k) => ({ kind: 'keyword', keyword: 'protection', quality: `color:${k}`, text: `protection from ${word[k]}`, ...keeps }) as AbilityDef);
    if (own.length > 0) abilities = [...abilities, ...grantedAbilities(`${fx.id}~pa`, fx.timestamp, own, c, cantHave)];
  }
  // edh-e-132 (CR 702.16a, 202.3, 613.1f; Rebbec, Architect of Ascension): "protection from each mana value among artifacts you control": one protection from each different mana value the listed
  // objects have as layer 6 begins (settled by layer 5), in ascending order
  if (m.protectionFromManaValuesAmong !== undefined) {
    const among = new Set<number>();
    for (const id of objectsOf(cx, m.protectionFromManaValuesAmong)) { const mv = cx.all.get(id)?.manaValue; if (mv !== undefined) among.add(mv); }
    const own: AbilityDef[] = [...among].sort((a, b) => a - b).map((n) => ({ kind: 'keyword', keyword: 'protection', quality: `mv:eq:${n}`, text: `protection from mana value ${n}` }) as AbilityDef);
    if (own.length > 0) abilities = [...abilities, ...grantedAbilities(`${fx.id}~pm`, fx.timestamp, own, c, cantHave)];
  }
  // edh-b-34 (CR 702.16a, 205.2a, 607.2a, 613.1f; Mirror Golem): "protection from each of the exiled card's card types": one protection from each card type the listed objects have (the cards
  // the source's linked ability exiled, read where they are now), in the order of CARD_TYPES
  if (m.protectionFromCardTypesOf !== undefined) {
    const among = new Set<string>();
    for (const id of objectsOf(cx, m.protectionFromCardTypesOf)) for (const t of cx.all.get(id)?.types ?? []) among.add(t);
    const own: AbilityDef[] = CARD_TYPES.filter((t) => among.has(t)).map((t) => ({ kind: 'keyword', keyword: 'protection', quality: `type:${t}`, text: `protection from ${t === 'Sorcery' ? 'sorceries' : `${t.toLowerCase()}s`}` }) as AbilityDef);
    if (own.length > 0) abilities = [...abilities, ...grantedAbilities(`${fx.id}~pt`, fx.timestamp, own, c, cantHave)];
  }
  // edhd63 (CR 702.1, 607.2d, 613.1f; Greymond): "Humans you control have each of the chosen abilities": one simple keyword for each value the source's link holds; any other value gives nothing
  if (m.addChosen !== undefined) {
    const names = (readLink(fx.source === null ? undefined : cx.s.objects[fx.source], m.addChosen)?.values ?? []).filter((w, i, all) => CHOSEN_KEYWORDS.has(w) && all.indexOf(w) === i);
    if (names.length > 0) abilities = [...abilities, ...grantedAbilities(`${fx.id}~ch`, fx.timestamp, names.map((w) => ({ kind: 'keyword', keyword: w, text: w }) as AbilityDef), c, cantHave)];
  }
  if (m.addActivatedOf !== undefined) {
    // edh-k-35: one key per granting object (not per place in the whole list), so "only once each turn" follows the ability when another card leaves the group
    for (const g of activatedOf(cx, m.addActivatedOf, m.activatedOfLimit, m.alsoTriggered === true, m.loyaltyOnly === true, m.exceptMana === true, m.exceptLoyalty === true)) abilities = [...abilities, ...grantedAbilities(`${fx.id}~of:${g.id}`, fx.timestamp, g.defs, c, cantHave)];
  }
  // edh-m-7 (CR 123.7, 613.1f; Clandestine Chameleon, Pin Collection): the abilities of the ability stickers on the objects of `addStickerAbilitiesOf`
  if (m.addStickerAbilitiesOf !== undefined) abilities = [...abilities, ...grantedAbilities(`${fx.id}~sk`, fx.timestamp, stickerAbilitiesOf(cx, m.addStickerAbilitiesOf), c, cantHave)];
  if (m.keywordsOf !== undefined) abilities = [...abilities, ...grantedAbilities(`${fx.id}~kw`, fx.timestamp, keywordsOf(cx, m.keywordsOf, [...(m.keywordsFirst ?? []), ...(m.keywordsAmong ?? [])], m.keywordsOfOnly), c, cantHave)]; // edh-d-102
  return { ...c, abilities, cantHave, keywords: keywordsOfAbilities(abilities) };
}

/** A number for each ability definition, the same for one definition object every time (`grantedContent`). */
const DEF_NUMBER = new WeakMap<AbilityDef, number>();
let defCounter = 0;
const defNumber = (d: AbilityDef): number => { let n = DEF_NUMBER.get(d); if (n === undefined) DEF_NUMBER.set(d, (n = ++defCounter)); return n; };

/**
 * CR 613.8a: what a layer 6 modification that copies abilities from other objects ("has all activated abilities of ...", "has each keyword of ...", the abilities of
 * stickers) would give, worked out against the characteristics so far. The dependency check compares it before and after another effect: one that takes those
 * abilities away from the other objects changes what this one does. Null for a modification that copies nothing.
 */
export function grantedContent(cx: EvalCx, m: Modification): string | null {
  if (m.layer !== 6) return null;
  const parts: string[] = [];
  if (m.addActivatedOf !== undefined) for (const g of activatedOf(cx, m.addActivatedOf, m.activatedOfLimit, m.alsoTriggered === true, m.loyaltyOnly === true, m.exceptMana === true, m.exceptLoyalty === true)) parts.push(`${g.id}:${g.defs.map(defNumber).join(',')}`);
  if (m.addStickerAbilitiesOf !== undefined) parts.push(`sk:${stickerAbilitiesOf(cx, m.addStickerAbilitiesOf).map(defNumber).join(',')}`);
  if (m.keywordsOf !== undefined) parts.push(`kw:${keywordsOf(cx, m.keywordsOf, [...(m.keywordsFirst ?? []), ...(m.keywordsAmong ?? [])], m.keywordsOfOnly).map(defNumber).join(',')}`);
  return parts.length === 0 ? null : parts.join(';');
}

/**
 * r5-static (CR 613.1f): the activated abilities the objects of `ref` have as this effect applies (their characteristics so far in layer 6, `cx.all`): every
 * ability of kind `activated`, a keyword's generated activated ability included (the keyword itself is not copied: what it generates is). The same definition
 * objects, so a gained ability keeps its identity from one computation to the next.
 */
function activatedOf(cx: EvalCx, ref: NonNullable<Extract<Modification, { layer: 6 }>['addActivatedOf']>, limit?: { per: 'turn'; max: number }, triggered = false, loyaltyOnly = false, exceptMana = false, exceptLoyalty = false): { id: ObjectId; defs: AbilityDef[] }[] {
  const out: { id: ObjectId; defs: AbilityDef[] }[] = [];
  for (const id of objectsOf(cx, ref)) {
    // std-cardcopy-5 (CR 613.1f): `alsoTriggered`, the triggered abilities too ("all activated and triggered abilities of the last chosen card")
    // audit-fix-2 (CR 113.2c, 702.167c): duplicates are removed per object only. Two copies of one card share their printed definitions (one CardDef), yet each
    // gives its own instance, each with its own key (`g:<fx>~of:<n>`) and its own count of activations (rules/timing.ts)
    const seen: AbilityDef[] = [];
    for (const a of cx.all.get(id)?.abilities ?? []) {
      // edh-next-124 (CR 606.1, 613.1f; Nicol Bolas, Dragon-God, rulings 2024-01-12): `loyaltyOnly`, "has all loyalty abilities of ...": a loyalty ability only, never another activated ability
      if (loyaltyOnly && !isLoyaltyAbility(a.def)) continue;
      // edh-j-421 (CR 605.1a, 613.1f; Sharkey, Tyrant of the Shire): `exceptMana`, "except mana abilities": a mana ability is not granted
      if (exceptMana && a.def.kind === 'activated' && a.def.isMana === true) continue;
      if (exceptLoyalty && isLoyaltyAbility(a.def)) continue; // edh-j-405 (CR 606.1; Scheming Fence)
      if ((a.def.kind === 'activated' || (triggered && a.def.kind === 'triggered')) && !seen.includes(a.def)) seen.push(a.def);
    }
    out.push({ id, defs: limit === undefined ? seen : seen.map((d) => limitedEachTurn(d, limit.max)) });
  }
  return out;
}

/**
 * edh-m-7 (CR 123.1, 123.7, 613.1f; Clandestine Chameleon, Pin Collection): the abilities of every ability sticker on the objects of `ref`, each sticker's abilities as the sticker lists them
 * (a power and toughness or art sticker has none). The object that is the source is left out only when `ref` says "other" (the filter does).
 */
function stickerAbilitiesOf(cx: EvalCx, ref: ObjRef): AbilityDef[] {
  const out: AbilityDef[] = [];
  for (const id of objectsOf(cx, ref)) {
    for (const st of cx.s.objects[id]?.kindStickers ?? []) if (st.kind === 'ability') for (const a of st.abilities ?? []) out.push(a);
  }
  return out;
}

/**
 * edh-d-102 (CR 613.1f, 702.167c, 702.16a; Wretched Bonemass): the keyword abilities among `names` (by keyword) that the objects of `ref` have as this effect applies
 * (their characteristics so far in layer 6, `cx.all`), each kept with its own quality ("protection from red"); the same definition objects, so a shared keyword keeps
 * its identity from one computation to the next. One instance of each distinct definition (two exiled cards with flying give flying once).
 */
function keywordsOf(cx: EvalCx, ref: ObjRef, listed: readonly AbilityDef[], only?: ObjectFilter): AbilityDef[] {
  const names = new Set(listed.flatMap((d) => (d.kind === 'keyword' ? [d.keyword] : [])));
  // edh-j-166 (CR 702.16a; Escaped Shapeshifter): a listed "protection from any color" (quality 'any') shares protection from colors only, never from a type, a mana value or everything
  const colorsOnly = new Set(listed.flatMap((d) => (d.kind === 'keyword' && d.keyword === 'protection' && d.quality === 'any' ? [d.keyword] : [])));
  const out: AbilityDef[] = [];
  const texts = new Set<string>();
  for (const id of objectsOf(cx, ref)) {
    if (only !== undefined && !filterMatches(cx, id, { zone: 'any', ...only })) continue; // edh-j-521 (Soulflayer): only the creature cards
    for (const a of cx.all.get(id)?.abilities ?? []) {
      if (a.def.kind !== 'keyword' || !names.has(a.def.keyword) || a.parent !== undefined) continue;
      if (colorsOnly.has(a.def.keyword) && !(typeof a.def.quality === 'string' && a.def.quality.startsWith('color:'))) continue;
      const key = `${a.def.keyword}|${a.def.quality ?? ''}|${JSON.stringify(a.def.cost ?? null)}`;
      if (texts.has(key)) continue;
      texts.add(key);
      out.push(a.def);
    }
  }
  return out;
}

/** edh-next-124 (CR 606.1, 606.4): a loyalty ability is an activated ability with a loyalty symbol in its cost (+N, -N, 0 or -X). */
const isLoyaltyAbility = (d: AbilityDef): boolean => d.kind === 'activated' && (d.isLoyalty === true || d.cost.loyalty !== undefined || d.cost.loyaltyX === true);

/** edh-next-141: one definition per (ability, color), the same object every time (as LIMITED below). */
const SPENDING = new WeakMap<AbilityDef, Map<string, AbilityDef>>();

/**
 * edh-next-141 (CR 609.4b, 613.1f; Grell Philosopher): an activated ability a resolved "gains all activated abilities of" effect copied (fixed as it began, effects/handlers/lasting-fix.ts) with
 * "You may spend blue mana as though it were mana of any color to activate those abilities": the copy whose cost mana of that color may pay (ActivatedAbilityDef.spendColorAsAny,
 * actions/activate.ts#abilityPlan). Any other ability is unchanged.
 */
function spendingColorAsAny(d: AbilityDef, color: NonNullable<AbilityDef & { kind: 'activated' }>['spendColorAsAny'] & string): AbilityDef {
  if (d.kind !== 'activated') return d;
  let byColor = SPENDING.get(d);
  if (!byColor) SPENDING.set(d, (byColor = new Map()));
  let out = byColor.get(color);
  if (!out) byColor.set(color, (out = { ...d, spendColorAsAny: color }));
  return out;
}

/** One limited definition per (ability, limit): the same object every time, so a granted ability keeps its identity from one computation to the next. */
const LIMITED = new WeakMap<AbilityDef, Map<number, AbilityDef>>();

/**
 * std-craft-2 (CR 602.5b): an activated ability that may be activated only `max` times each turn (counted on the object that has it, rules/timing.ts). A limit
 * per turn it already has is kept when smaller; a limit per game or per combat is kept as it is (at most once per game or combat is never more each turn when its
 * maximum is one; any other such limit fails closed in rules/timing.ts or stays at most as permissive as printed).
 */
function limitedEachTurn(d: AbilityDef, max: number): AbilityDef {
  if (d.kind !== 'activated') return d;
  const own = d.limit;
  // edh-b-37 (CR 602.5b): a counted limit of its own (`maxCount`) cannot be combined with a granted number here: the ability is not offered (fail closed)
  if (own?.maxCount !== undefined) return { ...d, limit: { per: 'turn', max: 0 } };
  if (own !== undefined && (own.per !== 'turn' || own.max <= max)) return d;
  let byMax = LIMITED.get(d);
  if (!byMax) LIMITED.set(d, (byMax = new Map()));
  let out = byMax.get(max);
  if (!out) byMax.set(max, (out = { ...d, limit: { per: 'turn', max } }));
  return out;
}

/** MX2: `feature:quality.chosen` (model/cap-walk.ts#chosenQualityForm), registered by model/capabilities.ts: `withChosenQualities` below reads it. */
export const CHOSEN_QUALITY_FEATURES: readonly string[] = ['quality.chosen', 'quality.identity', 'quality.among' /* edh-b-19 */, 'quality.costSacrificedLandTypes' /* edh-b-31: fixed as a resolved effect begins, effects/handlers/lasting-fix.ts */];

/** One resolved keyword per (granted keyword, chosen color): the same object every time, so the keyword library's memos keep working. */
const CHOSEN_QUALITY = new WeakMap<AbilityDef, Map<string, AbilityDef>>();

/**
 * MX2 (`feature:quality.chosen`; CR 702.16a, 607.2d): a granted keyword whose quality is `chosen:color` ("has protection from the chosen color") gets the color
 * chosen by the linked "choose a color" ability of the effect's SOURCE (its link store, statics/links.ts): for "enchanted creature has protection from the
 * chosen color" that is the Aura, not the creature. No choice recorded (it entered without one, CR 607.2d): the keyword is not granted at all, never a
 * protection from nothing.
 */
const GRANTED_BY = new WeakMap<AbilityDef, Map<string, AbilityDef>>();

/**
 * r4-static (CR 201.5a): an ability a static ability grants that names the granting object ("Equipped creature has "{T}, Sacrifice Blazing
 * Torch: Blazing Torch deals 2 damage to any target."", `{ref:'grantor'}`): the object it is granted to gets it with that object written as a fixed reference to
 * the source of the granting effect on the battlefield (`ref:'fixed'` with `source: true`: named as `self` names an ability's source, so a cost that sacrificed it
 * still lets it deal the damage with its last known information, CR 608.2h, 113.7a, and a handler that acts on it finds it gone, CR 400.7).
 * The same definition object for the same source each time, so a granted ability keeps its identity from one computation to the next. A grant without a source
 * (a resolved effect) keeps the definition as it is.
 */
function withGrantor(add: readonly AbilityDef[], source: ObjectId | null, zone: ZoneKind, name?: string): readonly AbilityDef[] {
  if (source === null || !add.some(hasGrantor)) return add;
  return add.map((d) => {
    if (!hasGrantor(d)) return d;
    let bySource = GRANTED_BY.get(d);
    if (!bySource) GRANTED_BY.set(d, (bySource = new Map()));
    // CR 702.99a, 603.3b: the ability cipher grants says which card it copies ("the encoded card (Hidden Strings)"), so two encoded on one creature read apart
    // in the order question, on the stack and on the creature
    const encoded = zone === 'exile' && name !== undefined && name !== '' && /\bthe encoded card\b/.test(d.text) ? name : undefined;
    const key = `${source}|${zone}|${encoded ?? ''}`;
    let out = bySource.get(key);
    if (!out) {
      out = replaceGrantor(d, { ref: 'fixed', objects: [{ id: source, zone }], source: true }) as AbilityDef; // edh-top-2 (CR 702.99a): the zone the granting object is in (cipher's card is in exile)
      if (encoded !== undefined) out = { ...out, text: out.text.replace(/\bthe encoded card\b/, `the encoded card (${encoded})`) };
      bySource.set(key, out);
    }
    return out;
  });
}

const hasGrantor = (v: unknown): boolean => {
  if (Array.isArray(v)) return v.some(hasGrantor);
  if (v === null || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return o['ref'] === 'grantor' || Object.values(o).some(hasGrantor);
};

const replaceGrantor = (v: unknown, by: unknown): unknown => {
  if (Array.isArray(v)) return v.map((x) => replaceGrantor(x, by));
  if (v === null || typeof v !== 'object') return v;
  const o = v as Record<string, unknown>;
  if (o['ref'] === 'grantor') return by;
  return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, replaceGrantor(x, by)]));
};

/**
 * edh-perms-2 (CR 702.16a, 903.4, 903.4f; Commander's Plate, `feature:quality.identity`): a granted keyword whose quality is `identity:outside` ("protection from each
 * color that's not in your commander's color identity") is one keyword per color outside the color identity of the commander(s) of the controller of the
 * granting effect (the Equipment's controller). A player with no commander (CR 903.4f: the identity is undefined) or a commander whose identity was not given
 * gets nothing granted (fail closed, never a protection from colors guessed), and a colorless identity gives protection from all five colors.
 */
const IDENTITY_OUTSIDE = 'identity:outside';
const OUTSIDE_IDENTITY = new WeakMap<AbilityDef, Map<string, AbilityDef>>();
function outsideIdentity(d: AbilityDef & { kind: 'keyword' }, cx: EvalCx): AbilityDef[] {
  const identity = commanderIdentity(cx.s, cx.controller);
  if (identity === undefined) return [];
  let byQuality = OUTSIDE_IDENTITY.get(d);
  if (!byQuality) OUTSIDE_IDENTITY.set(d, (byQuality = new Map()));
  return COLORS.filter((c) => !identity.includes(c)).map((col) => {
    const quality = `color:${col}`;
    let out = byQuality!.get(quality);
    if (!out) byQuality!.set(quality, (out = { ...d, quality }));
    return out;
  });
}

/**
 * edh-b-19 (CR 702.14a, 702.14c, 305.6, 613.1f, 611.3a, `feature:quality.among`): a landwalk a static ability grants whose quality is `among:basicLandTypes` (Magnigoth Treefolk: "For
 * each basic land type among lands you control, this creature has landwalk of that type.") is one landwalk of each basic land type at least one land the controller of the granting
 * effect controls has now (the subtypes as they are after layer 4). Any other keyword with such a quality is not granted (fail closed).
 */
const AMONG_BASIC_LAND_TYPES = 'among:basicLandTypes';
const AMONG_QUALITY = new WeakMap<AbilityDef, Map<string, AbilityDef>>();
function amongYouControl(d: AbilityDef & { kind: 'keyword' }, cx: EvalCx): AbilityDef[] {
  if (d.quality !== AMONG_BASIC_LAND_TYPES || d.keyword !== 'landwalk') return [];
  const lands = eachMatching(cx, { zone: 'battlefield', controller: 'you', types: ['Land'] }).map((id) => cx.all.get(id)!);
  const qualities = BASIC_LAND_TYPES.filter((t) => lands.some((p) => p.subtypes.includes(t))).map((t) => t.toLowerCase());
  let byQuality = AMONG_QUALITY.get(d);
  if (!byQuality) AMONG_QUALITY.set(d, (byQuality = new Map()));
  return qualities.map((quality) => {
    let out = byQuality!.get(quality);
    if (!out) byQuality!.set(quality, (out = { ...d, quality }));
    return out;
  });
}

function withChosenQualities(add: readonly AbilityDef[], cx: EvalCx): readonly AbilityDef[] {
  if (!add.some((d) => d.kind === 'keyword' && (d.quality?.startsWith('chosen:') === true || d.quality === IDENTITY_OUTSIDE || d.quality?.startsWith('among:') === true))) return add;
  return add.flatMap((d): AbilityDef[] => {
    if (d.kind === 'keyword' && d.quality === IDENTITY_OUTSIDE) return outsideIdentity(d, cx);
    if (d.kind === 'keyword' && d.quality?.startsWith('among:') === true) return amongYouControl(d, cx); // edh-b-19
    if (d.kind !== 'keyword' || d.quality?.startsWith('chosen:') !== true) return [d];
    const link = d.quality.slice('chosen:'.length);
    // edht4 (CR 702.16a, 607.2d; Serra's Emissary): "protection from the chosen card type", the quality `chosen:cardType` of the link `cardType`: `type:<Type>` of each type chosen
    const isType = link === 'cardType' || link.endsWith('#cardType');
    // edh-d-11 (CR 702.16j-k, 607.2d; True-Name Nemesis): "protection from the chosen player", the player the linked "As ~ enters, choose a player" chose (link `opponent`, kept as a
    // player in the link store): one `player:<id>` quality (rules/protection.ts#sourceHasQuality). No choice recorded: not granted (never a protection from nobody)
    if (link === 'player') {
      const picked = (cx.source === null ? undefined : readLink(cx.s.objects[cx.source], 'opponent'))?.players ?? [];
      let byPlayer = CHOSEN_QUALITY.get(d);
      if (!byPlayer) CHOSEN_QUALITY.set(d, (byPlayer = new Map()));
      return picked.map((pl) => {
        const quality = `player:${pl}`;
        let out = byPlayer!.get(quality);
        if (!out) byPlayer!.set(quality, (out = { ...d, quality }));
        return out;
      });
    }
    // edhn3 (CR 702.14a, 702.14c, 607.2d; Barbarian Guides): "snow landwalk of the chosen type", the quality `chosen:snowLandType`: the words "snow <land type>" of each land type chosen under the link `landType`
    if (link === 'snowLandType') {
      if (d.keyword !== 'landwalk') return [];
      let byWord = CHOSEN_QUALITY.get(d);
      if (!byWord) CHOSEN_QUALITY.set(d, (byWord = new Map()));
      return chosenValues(cx, 'landType').flatMap((v) => {
        const quality = v.trim().toLowerCase();
        if (quality === '') return [];
        const words = `snow ${quality}`;
        let out = byWord!.get(words);
        if (!out) byWord!.set(words, (out = { ...d, quality: words, text: `${words}walk` })); // edhn10: the words as a landwalk is written ("snow forestwalk"), which "as though they didn't have landwalk" reads (statics/hooks.ts#namesKeyword)
        return [out];
      });
    }
    // edh-d-72 (CR 702.14a, 702.14c, 607.2d; Traveler's Cloak): "landwalk of the chosen type", the quality `chosen:landType` of the link `landType`: one landwalk per land type chosen (the landwalk words are the type in lower case)
    if (link === 'landType') {
      if (d.keyword !== 'landwalk') return [];
      let byWord = CHOSEN_QUALITY.get(d);
      if (!byWord) CHOSEN_QUALITY.set(d, (byWord = new Map()));
      return chosenValues(cx, 'landType').flatMap((v) => {
        const quality = v.trim().toLowerCase();
        if (quality === '') return [];
        let out = byWord!.get(quality);
        if (!out) byWord!.set(quality, (out = { ...d, quality, text: `${quality}walk` })); // edhn10: the same, "forestwalk"
        return [out];
      });
    }
    // edh-d-12 (CR 702.16a, 607.2d, 205.3m; Riders of Gavony): "protection from creatures of the chosen type", the quality `chosen:creatureType` of the link `creatureType`: `type:Creature&subtype:<plural>` of each creature type chosen
    // (the link of "choose a creature type" is named `type`: parser/lower/links.ts)
    const isCreatureType = link === 'creatureType';
    // edh-e-132 (CR 702.16a, 202.3, 607.2d; Lavabrink Venturer): "protection from each mana value of the chosen quality", link `oddEven`: `mv:odd` / `mv:even` of the parity chosen
    // (zero is even); Haktos the Unscarred: "each mana value other than the chosen number", link `chosenNumber`: `mv:ne:<N>` of the number chosen as it entered
    if (link === 'oddEven' || link === 'chosenNumber') {
      let byMv = CHOSEN_QUALITY.get(d);
      if (!byMv) CHOSEN_QUALITY.set(d, (byMv = new Map()));
      return chosenValues(cx, link).flatMap((v) => {
        const w = v.trim().toLowerCase();
        const quality = link === 'oddEven' ? (w === 'odd' || w === 'even' ? `mv:${w}` : '') : /^\d+$/.test(w) ? `mv:ne:${Number(w)}` : '';
        if (quality === '') return [];
        let out = byMv!.get(quality);
        if (!out) byMv!.set(quality, (out = { ...d, quality }));
        return [out];
      });
    }
    if (link !== 'color' && !link.endsWith('#color') && !isType && !isCreatureType) return []; // a copied or granted pair reads its own namespace (statics/abilities.ts#namespacedAbility)
    const qualities = isCreatureType
      ? chosenValues(cx, 'type').flatMap((v) => { const pl = pluralForms(v)[1]; return pl !== undefined && v !== '' ? [`type:Creature&subtype:${pl.toLowerCase()}`] : []; })
      : isType
      ? chosenValues(cx, link).flatMap((v) => { const t = cardTypeNamed(v); return t ? [`type:${t}`] : []; })
      : chosenValues(cx, link).flatMap((v) => { const col = colorFromWord(v); return col ? [`color:${col}`] : []; });
    let byQuality = CHOSEN_QUALITY.get(d);
    if (!byQuality) CHOSEN_QUALITY.set(d, (byQuality = new Map()));
    return qualities.map((quality) => {
      let out = byQuality!.get(quality);
      if (!out) byQuality!.set(quality, (out = { ...d, quality }));
      return out;
    });
  });
}

// ---- layer 7 (CR 613.4) -----------------------------------------------------------------------------------------------------

type PtMod = Extract<Modification, { layer: '7a' | '7b' | '7c' }>;

/** 7a (characteristic-defining) and 7b (set): the value replaces the characteristic. A quantity that cannot be determined leaves it alone. */
function ptSet(c: Chars, m: PtMod, cx: EvalCx): Chars {
  const power = m.power === undefined ? undefined : evalQuantity(cx, m.power);
  const toughness = m.toughness === undefined ? undefined : evalQuantity(cx, m.toughness);
  if (power === undefined && toughness === undefined) return c;
  const out = { ...c };
  if (power !== undefined) out.power = String(power);
  if (toughness !== undefined) out.toughness = String(toughness);
  return out;
}

/** 7c: +N/+M. Only on a number: an object with no power or toughness (or a "*" nobody could evaluate) is left as it is. */
function ptModify(c: Chars, m: PtMod, cx: EvalCx): Chars {
  const dp = m.power === undefined ? undefined : evalQuantity(cx, m.power);
  const dt = m.toughness === undefined ? undefined : evalQuantity(cx, m.toughness);
  const out = { ...c };
  let changed = false;
  if (dp !== undefined && c.power !== undefined && INTEGER.test(c.power)) { out.power = String(Number(c.power) + dp); changed = true; }
  if (dt !== undefined && c.toughness !== undefined && INTEGER.test(c.toughness)) { out.toughness = String(Number(c.toughness) + dt); changed = true; }
  return changed ? out : c;
}

/** 7d: the power becomes the toughness and the toughness the power (CR 613.4d). */
function ptSwitch(c: Chars): Chars {
  if (c.power === undefined || c.toughness === undefined) return c;
  return { ...c, power: c.toughness, toughness: c.power };
}

// ---- the entry points ---------------------------------------------------------------------------------------------------------

export const applyMods: ApplyMods = (c, mods, subject, s, all, fx) => {
  const ctx: ModContext = fx ?? { id: `self:${subject}`, source: subject, controller: c.controller, timestamp: 0 };
  const cx: EvalCx = { s, all, source: ctx.source, controller: ctx.controller, subject };
  let out = c;
  for (const m of mods) {
    switch (m.layer) {
      case 2: out = layer2(out, m, cx); break;
      case 4: out = layer4(out, m, cx); break;
      case 5: out = layer5(out, m, cx); break;
      case 6: out = layer6(out, m, ctx, cx); break;
      case '7a': case '7b': out = ptSet(out, m, cx); break;
      case '7c': out = ptModify(out, m, cx); break;
      case '7d': out = ptSwitch(out); break;
      default: break; // 1a, 1b, 3: milestone 6
    }
  }
  return out;
};

/** The modifications of exactly one layer, applied by `applyMods` (the entries of `LAYER_TABLE`, capability `layer:<layer>`). */
export const layerApplier = (layer: Modification['layer']): ApplyMods => (c, mods, subject, s, all, fx) =>
  applyMods(c, mods.filter((m) => m.layer === layer), subject, s, all, fx);

/** A copy of the characteristics with its own arrays (the abilities themselves are shared: they are immutable data). */
export function copyChars(c: Chars): Chars {
  return {
    ...c,
    names: c.names.slice(), colors: c.colors.slice(), supertypes: c.supertypes.slice(), types: c.types.slice(), subtypes: c.subtypes.slice(),
    abilities: c.abilities.slice(), keywords: c.keywords.slice(), cantHave: c.cantHave.slice(),
  };
}
