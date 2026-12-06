/**
 * Mana sources and providers for the payment solver. A "provider" is one unit of mana that the
 * solver may spend: either a unit already floating in the pool, or a unit a mana ability would
 * produce when activated. Activating a source adds ALL its units to the pool, but for the solver
 * each unit is an independent provider (an unused extra unit just floats, which is always harmless).
 */
import type { ManaRestriction, ManaSpentRider, ManaSpentTrigger, ObjectFilter, StaticEffect } from '../types/ability';
import type { ObjectId, PlayerId } from '../types/ids';
import { COLORS, type ManaSymbol, type ManaType, type OnlyXColors } from '../types/mana';
import { castOriginOf, type GameObject, type GameState } from '../types/state';
import { activatedAbilities, type ActivatedInfo } from './abilities';
import { charsOfObject, hasKeyword, readingStable, type Chars } from './characteristics';
import { FACE_DOWN } from './base-chars';
import { matchesFilter } from './filter';
import { filterCtxOutside } from './filter-env';
import { computedManaUnits, inManaCostCheck, manaProductionCount, tapManaMultiplierNow, manaAbilityDenial, manaCostShapeNow, manaRestrictionFor, plannedCounterCost, readsCostPaid, restrictionOf, coloredManaBecomesNow, recolorMana, tappedManaCollapseAtNow, tappedManaColorChoiceNow, tappedManaKeepsColorlessNow, tappedManaOnlyColorlessNow, tappedManaOnlyFromNow, unitOptions } from './mana';
import { abilityManaCost } from '../statics/costmods';
import { staticAnyColorForAbility, staticAnyTypeForAbility } from '../statics/play-permits';
import { readLinkOf } from '../statics/links'; // edh-k-24
import { isSummoningSickToActivate } from './timing';
import { gameOf, hookpoints } from './hookpoints';
import { stableScopeFor } from '../statics/stable-scope';
import { inProbe, probeActivation, triggeredManaPossible } from './mana-probe';

/**
 * What the mana being paid is FOR (design D8, CR 106.6): a spell being cast, or an ability of a source being activated. Mana with a spending restriction ("Spend this
 * mana only to cast creature spells", Cavern of Souls) can be spent only where its `ManaRestriction` allows. An unknown context spends no restricted mana.
 */
// FAST5X E8 INTERFACE CHANGE (additive): 'unlock', the unlock cost of a door of the Room `id` (CR 709.5e, 116.2m: a special action, neither a spell nor an ability)
// FAST5X E23 INTERFACE CHANGE (additive):
//   - 'spell' carries `x`, the value of X the payment is planned for (CR 601.2b, 202.3e: the spell's mana value on the stack counts it; read while the
//     largest payable X is looked for, before `stack.x` is set);
//   - 'ability' carries `keyword`, the keyword whose expansion the activated ability is (provenance `{by: 'keyword', id}`: "an equip ability", CR 702.6a);
//   - 'faceUp': the cost to turn the face-down permanent `id` face up (CR 116.2b, 702.37e, 702.168d, 708.7: a special action, neither a spell nor an ability);
//   - 'special': any other special action's cost (plotting a card, CR 116.2k, 702.170a): only mana restricted by `notSpells` pays it.
//   - before the card is cast (the legal actions, actions/cast.ts), 'spell' names the card, the face it would be cast with and whether it would be cast face
//     down: the restriction reads it as the spell it would be (CR 601.2a: on the stack, cast from its zone; CR 708.4: face down).
// FAST5X E29 INTERFACE CHANGE (additive): `anyType` on a spell = "mana of any type can be spent to cast that spell" (CR 609.4b): every mana symbol of the
// total cost may be paid with mana of any type (a {S} still needs mana from a snow source, CR 107.4h, which is not a type); read by the solver
// (rules/solver.ts `SolveInput.anyType`). Set by actions/cast.ts when a permission or a resolving effect says so.
export type SpendContext =
  | { kind: 'spell'; id: ObjectId; /** edh-k-42 (CR 605.3, 609.4; Word of Command): the mana pays only from mana abilities of lands */ landsOnly?: true; plain?: true; x?: number; onlyX?: OnlyXColors; face?: number; faceDown?: true; /** before the card is cast: cast prototyped or for its bestow cost, so the spell has the prototype's or the Aura's characteristics (CR 719.3b, 702.103b) */ castAs?: 'prototype' | 'bestow'; anyType?: true | 'color' | 'colorless' | 'snow'; viaAlt?: string; cCost?: true; /** cast fused (CR 702.102c) */ fused?: true } // 'color': Standard round I, a static's "as though it were mana of any color" (CR 609.4b); 'colorless': edh-d-97, "spend colorless mana as though it were mana of any color" (Abstruse Appropriation)
  | { kind: 'ability'; id: ObjectId; x?: number; onlyX?: 'W' | 'U' | 'B' | 'R' | 'G'; keyword?: string; anyColor?: true; anyType?: true; anyColorWith?: 'W' | 'U' | 'B' | 'R' | 'G'; xCost?: true; mana?: true; cCost?: true } // edh-mana-keywords-11: xCost, the cost being paid contains {X} (CR 107.3, 106.6); std-rx32: anyColor, "as though it were mana of any color" (CR 609.4b)
  | { kind: 'unlock'; id: ObjectId }
  | { kind: 'faceUp'; id: ObjectId; via?: string } // edh-e-89: how it is turned face up (core/special/turn-face-up.ts, FaceUpVia), CR 702.37e, 701.40f
  | { kind: 'foretell'; id: ObjectId } // edh-c-48 (CR 116.2h, 702.143a): the {2} of the foretell special action (Karfell Harbinger's mana)
  | { kind: 'effect'; id: ObjectId; cCost?: true; cumulative?: true /* edhj337 (CR 702.24a): the payment of a cumulative upkeep */ } // edh-e-89 (CR 118.12): a cost an effect asks for ("you may pay {C}{C}"), see rules/cost.ts#effectPlan
  | { kind: 'special'; id: ObjectId };

/** edh-next-18 (CR 116.2b, 118.3, 601, 602): is this payment the cost of casting a spell or activating an ability (not a special action such as turning a permanent face up)? Restriction `forCosts`. */
export const isCastOrActivate = (spend: SpendContext | undefined): boolean => spend?.kind === 'spell' || spend?.kind === 'ability';
/**
 * edh-d-3 (CR 605.1a, 118.3; Karn's Sylex): what a payment is the cost of, for a restriction's `forCosts`: false (neither), true (a spell or a non-mana ability), or 'mana' (a mana ability:
 * "Players can't pay life to cast spells or to activate abilities that aren't mana abilities" lets it through, a restriction with no `exceptMana` still applies).
 */
export type CostKind = boolean | 'mana';
export const costKindOf = (spend: SpendContext | undefined): CostKind => (spend?.kind === 'ability' && spend.mana === true ? 'mana' : isCastOrActivate(spend));

/** FAST5X E29 (CR 609.4b): may mana of any type pay for what `spend` is? */
export const anyTypeSpend = (spend: SpendContext | undefined): boolean => spend?.kind === 'spell' && spend.anyType === true;

/**
 * std-rx32 (CR 609.4b): the solver options a payment has: `anyType` (above) and `anyColor`, "you may spend mana as though it were mana of any color to activate
 * abilities of creatures you control" (an ability's `SpendContext.anyColor`, set by actions/activate.ts): a colored symbol may be paid with any mana.
 */
export const spendOptions = (spend: SpendContext | undefined, everywhere = false, spendAs: readonly { from: ManaType; to: ManaType }[] = [], colorlessExcept: readonly ManaType[] | null = null): { anyType?: boolean; anyColor?: boolean; anyColorWith?: string; anyColorSnow?: boolean; spendAs?: readonly { from: ManaType; to: ManaType }[]; colorlessExcept?: readonly ManaType[] } => ({
  ...(colorlessExcept !== null ? { colorlessExcept } : {}), // edh-j-406 (CR 609.4b; Celestial Dawn): "You may spend other mana only as though it were colorless mana", for every payment
  ...(spendAs.length > 0 ? { spendAs } : {}), // edh-e-51 (CR 609.4b; Sunglasses of Urza): the player's "spend white mana as though it were red mana", for every payment
  // edh-next-140 (CR 609.4b; Quicksilver Elemental): "you may spend blue mana as though it were mana of any color to pay the activation costs of this creature's abilities" (an ability's
  // `SpendContext.anyColorWith`, set by actions/activate.ts via statics/play-permits.ts#staticAnyColorWithForAbility)
  ...(spend?.kind === 'ability' && spend.anyColorWith !== undefined && spend.anyColor !== true && !everywhere ? { anyColorWith: spend.anyColorWith } : {}),
  ...(anyTypeSpend(spend) || (spend?.kind === 'ability' && spend.anyType === true) ? { anyType: true } : {}), // edh-j-421 (CR 609.4b): an ability's anyType, "mana of any type can be spent to activate ~'s abilities"
  // Standard round I: a spell's 'color'; edh-mana-keywords-4 (CR 609.4b): `everywhere`, the player's static "You may spend mana as though it were mana of any color"
  // (statics/play-permits.ts#staticAnyColorEverywhere) covers every payment, whatever it is for
  ...(everywhere || (spend?.kind === 'ability' && spend.anyColor === true) || (spend?.kind === 'spell' && spend.anyType === 'color') ? { anyColor: true } : {}),
  // edh-d-97 (CR 609.4b, 107.4c): a spell's 'colorless', "you may spend colorless mana as though it were mana of any color to cast that spell": a colored symbol also takes colorless mana
  // (the solver option of edh-next-140, `anyColorWith`, with colorless mana as its type)
  ...(!everywhere && spend?.kind === 'spell' && spend.anyType === 'colorless' ? { anyColorWith: 'C' } : {}),
  // edh-j-316 (CR 609.4b, 107.4h; Draugr Necromancer): a spell's 'snow', "you may spend mana from snow sources as though it were mana of any color to cast those spells"
  ...(!everywhere && spend?.kind === 'spell' && spend.anyType === 'snow' ? { anyColorSnow: true } : {}),
});

/**
 * The object a payment is for and its characteristics (spendAllows reads it once per payment check; edhc5's lifeFor reads it for "those spells" filters): a spell is read as
 * the spell it is or would be (FAST5X E23); an ability's or special action's source as it is. Undefined when the context names no object.
 */
export function spendTarget(s: GameState, player: PlayerId, spend: SpendContext | undefined): { o: GameObject; chars?: Chars } | undefined {
  const o = spend ? s.objects[spend.id] : undefined;
  if (o === undefined || spend?.kind !== 'spell') return o === undefined ? undefined : { o };
  // CR 202.3e: on the stack, X is the value chosen for it; while the payment is planned for some X, the spell is read with that X
  if (o.zone === 'stack' && o.stack) {
    return (spend.x !== undefined && o.stack.x !== spend.x ? { o: { ...o, stack: { ...o.stack, x: spend.x } }, chars: charsOfObject(s, o) } : { o });
  }
  // FAST5X E23 (CR 601.2a, 708.4): not cast yet (the legal actions): the card as the spell it would be, on the stack, cast from its zone, face down (the
  // face-down 2/2's characteristics, CR 708.2a) if it would be cast face down
  const spell: GameObject = {
    ...o, zone: 'stack', ...(spend.faceDown ? { faceDown: true } : {}), ...(spend.castAs === 'prototype' ? { prototyped: true } : spend.castAs === 'bestow' ? { bestowed: true } : {}),
    stack: { kind: 'spell', face: spend.face ?? o.face ?? 0, ...(spend.fused === true ? { fused: true } : {}) /* CR 702.102c, 709.4d: a fused split spell has both halves' characteristics */, targets: [], costsPaid: o.stack?.costsPaid ?? {} /* edh-next-13: the optional costs a hypothetical record announces (actions/cast.ts#optionalCostMakesCastable): kicked, CR 702.33d */, castFrom: castOriginOf(o, player), caster: player, ...(spend.x !== undefined ? { x: spend.x } : {}) },
  };
  const own = charsOfObject(s, o);
  // Review E23 (CR 601.2a, 709.3, 716.3, 712.11): a card with more than one face is, as a spell, only the face being cast (the Adventure or Omen half, one
  // half of a split card, a back face), never the characteristics it has in its zone (the main face, or both halves combined, CR 709.4): those are read
  // on the spell as it would be on the stack (a copy computed apart, rules/characteristics.ts#charsOfObject). A one-faced card has the same face there.
  const multiFace = (s.defs[o.defId]?.faces.length ?? 1) > 1;
  const chars: Chars = spend.faceDown
    ? { ...own, ...FACE_DOWN, names: [], colors: [], supertypes: [], types: [...FACE_DOWN.types], subtypes: [], abilities: [], keywords: [], manaValue: 0 }
    : multiFace || spend.castAs !== undefined ? charsOfObject(s, spell) : own; // CR 719.3b, 702.103b: a prototyped or bestowed spell is read as it is on the stack
  return { o: spell, chars };
}

/**
 * Whether mana with restriction `r`, produced by `manaSource`, may pay for `spend`: the spell (or the ability's source) must match the restriction's filter; a
 * missing filter means "not on those". The restriction is text of the mana's SOURCE (CR 106.6: "Spend this mana only to cast the last card exiled with this
 * artifact", "a creature spell of the chosen type"), so "this" (`self`, `linked`, `chosen`) is the source of the mana, and "you" the player paying (WP30
 * review). Mana whose source is unknown can't have "this" read: such a reference does not match.
 *
 * FAST5X E23 (CR 106.6): a restriction that says what the mana CAN'T pay for ("This mana can't be spent to cast a nonartifact spell", `notSpells`) allows
 * every other payment, an unknown context included (every spell is cast with a 'spell' context: actions/cast.ts; the other payments are abilities, special
 * actions and costs effects ask for, CR 118.12). Every other restriction lists what the mana CAN pay for, and an unknown context spends none of it.
 */
export type SpendAllows = ((r: ManaRestriction, manaSource: ObjectId | undefined) => boolean) & {
  /**
   * edh-e-51 (CR 601.2h, 106.6; Myr Superion, Imperiosaur): present when the spell being cast says "Spend only mana produced by <sources> to cast this spell": may mana made by this
   * source (undefined: unknown) pay for it? Every unit of mana is asked, with or without a restriction of its own (rules/sources.ts#manaSourcesIn, #buildProviders).
   */
  sourceOk?: (manaSource: ObjectId | undefined) => boolean;
  /**
   * edh-j-37 (CR 107.4h, 106.4; Boreal Outrider): the payer favours snow sources over others of the same type, because a permanent the player controls asks whether snow mana was spent
   * ("if {S} of any of that spell's colors was spent to cast it"); otherwise snow sources are kept for a later {S}.
   */
  preferSnow?: true;
};

const WANTS_SNOW = new WeakMap<object, boolean>();
const wantsSnow = (def: object): boolean => {
  let w = WANTS_SNOW.get(def);
  if (w === undefined) { w = JSON.stringify(def).includes('"snowOfColors"'); WANTS_SNOW.set(def, w); }
  return w;
};

/**
 * edh-e-51 (CR 601.2h, 106.6): the source descriptions the spell `spend` is for allows its mana to come from (one `spendManaOnlyFrom` rule of the card per entry; all must hold). Read
 * from the card's own abilities, in whatever zone it is (a static ability of the spell, not of a permanent): empty for an ability's or a special action's payment, or no such rule.
 */
export function spellOnlyFrom(s: GameState, spend: SpendContext | undefined, target: () => { o: GameObject; chars?: Chars } | undefined): (ObjectFilter | null)[] {
  if (spend?.kind !== 'spell') return [];
  const card = s.objects[spend.id];
  // cheap first: a card whose printed faces carry no such rule (nearly every card) is not read any further
  const limits = (e: StaticEffect): boolean => (e.s === 'rule' && e.rule === 'spendManaOnlyFrom');
  if (card === undefined || !s.defs[card.defId]?.faces.some((f) => f.abilities.some((a) => a.kind === 'static' && a.effects.some(limits)))) return [];
  const t = target();
  if (t === undefined) return [];
  const out: (ObjectFilter | null)[] = [];
  for (const a of (t.chars ?? charsOfObject(s, t.o)).abilities) {
    if (a.def.kind !== 'static') continue;
    // edh-h-37 (CR 601.2h, 118.9; Security Rhox): a rule said of one alternative cost ("... to cast it this way") limits only a payment of that cost
    for (const e of a.def.effects) {
      if (e.s === 'rule' && e.rule === 'spendManaOnlyFrom' && (e.viaAlt === undefined || e.viaAlt === spend.viaAlt)) out.push(e.of ?? null); // a rule with no description allows nothing (fail closed)
    }
  }
  return out;
}

export function spendAllows(s: GameState, player: PlayerId, spend: SpendContext | undefined): SpendAllows {
  // The object the mana pays for and its characteristics, read once per payment check (spendTarget).
  let target: { o: GameObject; chars?: Chars } | undefined | null = null;
  const objectOf = (): { o: GameObject; chars?: Chars } | undefined => (target !== null ? target : (target = spendTarget(s, player, spend)));
  const memo = new Map<string, boolean>();
  const fn: SpendAllows = (r, manaSource) => {
    const key = `${manaSource ?? ''}|${JSON.stringify(r)}`;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    const ctx = filterCtxOutside(s, { controller: player, ...(manaSource !== undefined ? { sourceId: manaSource } : {}) });
    const matches = (filter: ManaRestriction['spells']): boolean => {
      const t = objectOf();
      return t !== undefined && filter !== undefined && matchesFilter(s, t.o, { zone: 'any', ...filter }, t.chars ? { ...ctx, chars: t.chars } : ctx);
    };
    const allowed = ((): boolean => {
      if (r.notGeneric === true) return true; // edh-mana-keywords-7: it pays any cost; the solver keeps it off the generic part (Provider.noGeneric)
      if (r.costHasX === true) return spend?.kind === 'ability' ? spend.xCost === true : spend?.kind === 'spell' && spend.plain === true && matches({ manaCostHasX: true }); // edh-mana-keywords-11 (CR 106.6, 107.3)
      // edh-k-24 (CR 106.6, 607.2a; Ice Cauldron): "Spend this mana only to cast the last card exiled with this artifact.": the card being cast is the last object the mana's source linked under the link,
      // wherever it is by now (a card being cast is on the stack); it pays for nothing else, and mana of an unknown source pays for nothing
      if (r.castLinked !== undefined) {
        if (spend?.kind !== 'spell' || manaSource === undefined) return false;
        const linked = readLinkOf(s, s.objects[manaSource] ?? (Object.hasOwn(s.lki, manaSource) ? s.lki[manaSource]!.object : undefined), r.castLinked)?.objects ?? [];
        const last = linked[linked.length - 1];
        // a card being cast has left its zone: it is a new object on the stack (CR 400.7), the one the last card of the link became (its last known information names it)
        return last !== undefined && (last.id === spend.id || s.lki[last.id]?.newId === spend.id);
      }
      if (r.notSpells !== undefined) return spend?.kind !== 'spell' || (objectOf() !== undefined && !matches(r.notSpells)); // FAST5X E23
      if (!spend) return false;
      switch (spend.kind) {
        case 'unlock': return r.unlock === true; // FAST5X E8 (CR 106.6, 709.5e): "... and unlock doors"
        case 'faceUp': return (r.turnFaceUp !== undefined && matches(r.turnFaceUp)) || (r.morphCost === true && (spend.via === 'morph' || spend.via === 'megamorph')) || (r.manifestedCost === true && spend.via === 'manifest'); // edh-e-89 (CR 702.37e, 701.40f) // FAST5X E23 (CR 116.2b): "... or turn a permanent face up"
        case 'foretell': return r.foretell === true; // edh-c-48 (CR 106.6, 702.143a): "... foretell a card from your hand"
        case 'effect': return (r.costHasC === true && spend.cCost === true) || (r.cumulativeUpkeep === true && spend.cumulative === true); // edh-e-89 (CR 106.6, 107.4c); edhj337 (CR 702.24a)
        case 'special': return false; // neither a spell nor an ability (CR 116.2)
        case 'spell': return matches(r.spells) || (r.viaAlt !== undefined && spend.viaAlt === r.viaAlt) || (r.costHasC === true && spend.cCost === true); // edh-d-22 (CR 118.9, 702.146a): "... pay a disturb cost"
        case 'ability': return ((r.abilityKeyword === undefined || spend.keyword === r.abilityKeyword) && matches(r.abilities)) || (r.costHasC === true && spend.cCost === true); // edh-e-89 (CR 106.6, 107.4c): "... or pay a cost that contains {C}" // FAST5X E23 (CR 702.6a)
      }
    })();
    memo.set(key, allowed);
    return allowed;
  };
  if (spend?.kind === 'spell' && s.zones.battlefield.some((id) => { const o = s.objects[id]; return o !== undefined && o.controller === player && s.defs[o.defId] !== undefined && wantsSnow(s.defs[o.defId]!); })) fn.preferSnow = true;
  // edh-e-51: a spell that limits the sources of the mana paying for it (read once per payment check; only a spell cast has any)
  if (spend?.kind === 'spell') {
    const only = spellOnlyFrom(s, spend, objectOf);
    if (spend.landsOnly === true) only.push({ types: ['Land'] }); // edh-k-42 (CR 605.3, 609.4; Word of Command): "... only if they're from lands that player controls"
    if (only.length > 0) {
      fn.sourceOk = (manaSource) => {
        if (manaSource === undefined) return false; // unknown: fail closed
        const now = s.objects[manaSource];
        // a source that left the battlefield (a creature sacrificed for its mana) is read as it last existed there (CR 608.2h, 400.7; review finding)
        const lki = now !== undefined && now.zone === 'battlefield' ? undefined : s.lki[manaSource];
        const src = lki !== undefined ? (lki.leftZone === 'battlefield' ? lki.object : undefined) : now?.zone === 'battlefield' ? now : undefined;
        if (src === undefined) return false;
        const ctx = filterCtxOutside(s, { controller: player, sourceId: src.id });
        const withChars = lki?.chars ? { ...ctx, chars: lki.chars } : ctx;
        return only.every((f) => f !== null && matchesFilter(s, src, { ...f, zone: 'any' }, withChars));
      };
    }
  }
  return fn;
}

/**
 * FAST5X E23 (CR 106.6): whether `player` has mana with a spending restriction at hand: floating in the pool, or from a mana ability of a permanent they control.
 * A cheap test before the legal actions try every value of X for a spell only such mana could pay for (actions/cast.ts).
 */
export function hasRestrictedMana(s: GameState, player: PlayerId): boolean {
  if (s.players.find((p) => p.id === player)?.manaPool.some((u) => u.restriction !== undefined)) return true;
  return s.zones.battlefield.some((id) => {
    const o = s.objects[id];
    return o !== undefined && o.controller === player && activatedAbilities(s, o).some((a) => a.def.isMana === true && restrictionOf(a) !== undefined);
  });
}

export interface ManaMode {
  key: string;
  /** Spending restriction of the mana this ability adds (CR 106.6). */
  restriction?: ManaRestriction;
  info: ActivatedInfo;
  units: ManaType[][];
  sacrifices: boolean;
  /**
   * PAY1 INTERFACE CHANGE (additive): the units are an amount computed now ("Add X mana of any one color, where X is ~'s power", rules/mana.ts#computedManaUnits)
   * and every unit must be the same type ("any one color", CR 106.1b): the solver picks one type for all of them.
   */
  oneType?: boolean;
  /**
   * The ability also deals damage to its controller ("{T}: Add {W} or {B}. This land deals 1 damage to you.", `painUnits`): the solver uses it only when
   * painless mana can't pay instead (`sourceCost`).
   */
  pain?: true;
  /**
   * Its mana does something for this payment beyond paying: a spending restriction that allows it (its mana can pay for less else), a rider on the spell
   * ("that spell can't be countered") or a "when that mana is spent" trigger that applies to it (CR 106.6). The solver spends it before plain mana (`sourceCost`):
   * restricted mana before any plain source ('restricted'), unrestricted mana with a rider before a plain source that makes as many types ('rider').
   */
  prefer?: 'restricted' | 'rider';
  /** Its cost removes counters from its source (`plannedCounterCost`: Gemstone Mine): the solver uses it after sources that use up nothing (`sourceCost`). */
  spendsCounters?: true;
}

/** A permanent with at least one mana ability that can be activated right now. */
export interface ManaSource {
  objectId: ObjectId;
  name: string;
  modes: ManaMode[];
  snow: boolean;
  isCreature: boolean;
  isLand: boolean;
  /** Number of distinct mana types this source can produce: the fewer, the less flexible it is wasted when spent. */
  flex: number;
  /** Additive: becoming tapped hurts its controller through a triggered ability of the source (`hurtsWhenTapped`), this much: priced like a pain land (`sourceCost`). */
  tapPain?: number;
  /** Additive: the source has an ability that is not a mana ability and needs {T} too (Homeward Path's "{T}: Each player gains control ..."), or a filter mana ability with a mana cost and {T} (Mystic Gate): it is kept for it when other sources pay (`sourceCost`). */
  tapsForMore?: true;
  /** Additive: a creature of the active player that could still attack this turn (before combat, not summoning sick, no defender): priced after the lands (`sourceCost`). */
  couldAttack?: true;
}

/**
 * All mana sources of a player that are usable now (CR 605.3a), in battlefield order. `exclude` lists permanents that are
 * spoken for by another part of the cost being paid (e.g. one that will be sacrificed by a mana ability of its own).
 */
export function manaSources(s: GameState, player: PlayerId, exclude?: ReadonlySet<ObjectId>, spend?: SpendContext): ManaSource[] {
  // W3b: a pure read of every permanent of `s`: the layered characteristics are checked once for the whole scan (readingStable), not once per object
  return readingStable(s, () => manaSourcesIn(s, player, exclude, spend));
}

/**
 * The sources usable for `spend`: the player's sources before the payment is known (`sourcesBeforeSpend`, read once per `readingStable` scope: an X spell's
 * search reads them for every value it tries), less the sources and abilities whose mana can't pay for it (CR 106.6: a restriction; edh-e-51: only some sources).
 */
function manaSourcesIn(s: GameState, player: PlayerId, exclude?: ReadonlySet<ObjectId>, spend?: SpendContext): ManaSource[] {
  const allows = spendAllows(s, player, spend);
  const scope = stableScopeFor(s);
  const key = `manaSources|${player}|${exclude === undefined ? '' : [...exclude].sort().join(',')}`;
  let all = scope?.memo.get(key) as ManaSource[] | undefined;
  if (all === undefined) {
    all = sourcesBeforeSpend(s, player, exclude);
    scope?.memo.set(key, all);
  }
  const out: ManaSource[] = [];
  for (const src of all) {
    if (allows.sourceOk && !allows.sourceOk(src.objectId)) continue; // edh-e-51: the spell takes only mana from other sources
    const modes = src.modes.filter((m) => !m.restriction || allows(m.restriction, src.objectId)) // its mana can't pay for this (Cavern of Souls for a noncreature spell)
      .map((m) => (m.restriction === undefined && extraForThis(m.info, src.objectId, allows) ? { ...m, prefer: 'rider' as const } : m)); // its mana does something more for this payment
    if (modes.length === 0) continue;
    const types = new Set<ManaType>();
    for (const m of modes) for (const u of m.units) for (const t of u) types.add(t);
    out.push({ ...src, modes, flex: types.size });
  }
  return out;
}

/**
 * The player's mana sources usable now whose mana can't pay for `spend` at all (CR 106.6, 609.4): `why` is 'source' when the spell takes mana only from
 * other sources (Myr Superion: "Spend only mana produced by creatures to cast this spell."), 'restriction' when every ability's mana carries a spending
 * restriction this payment doesn't meet (Pillar of the Paruns for a one-color spell); 'sick' when summoning sickness stops its {T} mana ability (CR 302.6),
 * with or without a spend context.
 */
export function unusableManaSources(s: GameState, player: PlayerId, spend: SpendContext | undefined, exclude?: ReadonlySet<ObjectId>): { objectId: ObjectId; name: string; why: 'source' | 'restriction' | 'sick' }[] {
  return readingStable(s, () => {
    const out: { objectId: ObjectId; name: string; why: 'source' | 'restriction' | 'sick' }[] = [];
    const usable = sourcesBeforeSpend(s, player, exclude);
    if (spend !== undefined) {
      const allows = spendAllows(s, player, spend);
      for (const src of usable) {
        if (allows.sourceOk && !allows.sourceOk(src.objectId)) out.push({ objectId: src.objectId, name: src.name, why: 'source' });
        else if (src.modes.length > 0 && src.modes.every((m) => m.restriction !== undefined && !allows(m.restriction, src.objectId))) out.push({ objectId: src.objectId, name: src.name, why: 'restriction' });
      }
    }
    for (const sick of summoningSickManaSources(s, player, new Set([...usable.map((u) => u.objectId), ...(exclude ?? [])]))) out.push({ ...sick, why: 'sick' });
    return out;
  });
}

/**
 * The player's untapped permanents with a {T} mana ability that only summoning sickness stops (CR 302.6: Llanowar Elves the turn it arrives, a creature given
 * "{T}: Add one mana of any color." by Cryptolith Rite), leaving out `skip` (the sources usable now). A cost that taps another creature (Springleaf Drum) is not {T}.
 */
function summoningSickManaSources(s: GameState, player: PlayerId, skip: ReadonlySet<ObjectId>): { objectId: ObjectId; name: string }[] {
  // while the cost of a mana ability is being checked (a Signet's {1}), its shortfall words do not list these again: that check would ask about the same source, without end
  if (inManaCostCheck()) return [];
  const out: { objectId: ObjectId; name: string }[] = [];
  for (const id of s.zones.battlefield) {
    const o = s.objects[id];
    if (!o || skip.has(id) || o.controller !== player || o.tapped || o.phasedOut) continue;
    // (the sickness test comes first: manaAbilityDenial then stops at its own sickness check, before it weighs the ability's mana cost, whose shortfall words
    // list these sources again, and a cost denial that cites CR 302.6 for another source does not make this one sick)
    const c = charsOfObject(s, o);
    if (!isSummoningSickToActivate(s, o, c)) continue;
    const sick = activatedAbilities(s, o).some((info) => info.def.isMana === true && info.def.cost.tap === true && manaAbilityDenial(s, player, o, info)?.rules.includes('CR 302.6') === true);
    if (sick) out.push({ objectId: id, name: c.name });
  }
  return out;
}

/** Every mana source of the player usable now, with each ability's restriction, whatever the mana will pay for (`manaSourcesIn` applies the payment). */
function sourcesBeforeSpend(s: GameState, player: PlayerId, exclude?: ReadonlySet<ObjectId>): ManaSource[] {
  const out: ManaSource[] = [];
  let foreignPossible: boolean | undefined; // edh-j-324: whether any permission to tap permanents of others for mana exists for this player (asked once per scan)
  const triggered = !inProbe() && triggeredManaPossible(s); // CR 605.1b, 605.4a: activating a source may trigger triggered mana abilities (read on a copy)
  const probe = triggered ? sharedProbe(s, player) : null;
  for (const id of s.zones.battlefield) {
    const o = s.objects[id];
    if (!o || exclude?.has(id)) continue;
    if (o.controller !== player && (!(foreignPossible ??= hookpoints.tapsForMana(gameOf(s), player, '' as ObjectId) !== null) || hookpoints.tapsForMana(gameOf(s), player, id) === null)) continue; // edh-j-324 (Piracy): a permanent of another player only with a permission to tap it for mana (manaAbilityDenial checks the ability)
    const modes: ManaMode[] = [];
    let tapsForMore = false;
    for (const info of activatedAbilities(s, o)) {
      if (info.def.isMana !== true && info.def.cost.tap === true) tapsForMore = true;
      if (info.def.isMana === true && info.def.cost.tap === true && (info.def.cost.mana?.length ?? 0) > 0) tapsForMore = true; // a filter ability ("{W/U}, {T}: Add {W}{W}, {W}{U}, or {U}{U}") is kept for too
      // FAST5X E5: only abilities whose cost is {T}, {Q} or "Sacrifice ~" are ordinary sources; the others are `extraManaModes` (below). "Activate only as a
      // sorcery" never pays a cost: the spell or ability being paid for is on the stack (CR 601.2a, 602.2a, 602.5d), so the player activates it at priority.
      // a {T} cost that also removes counters from the source (Gemstone Mine) is planned too, while the counters are there (`plannedCounterCost`, CR 605.3a)
      const counterCost = counterPlanned(s, player, o, info);
      if (!info.def.isMana || info.def.sorcerySpeed === true || info.def.instantSpeed === true || (manaCostShapeNow(s, player, o, info) !== 'simple' && !counterCost) || manaAbilityDenial(s, player, o, info)) continue; // std-rx28: a cost increase makes it one to pay
      // PAY1: an amount computed as the ability resolves is read now, as the resolver will read it (CR 106.1, 605.3b); 0 mana is nothing to offer
      // a pain land's colored ability is planned too (`painUnits`), so its mana counts for the playable cards and the automatic payment
      const pain = painUnits(info);
      const extraUnits = pain === null ? afterManaUnits(o, info) : null; // an instruction beside the mana that does not change it (Gemstone Mine, Gemstone Caverns)
      const known = pain ?? extraUnits;
      // edhj337 (CR 106.1, 605.3a): "Add {U} or {C}{U}": each production is planned as a mode of its own (one of them is used, rules/solver.ts#solve)
      const productions = unitOptions(info).length === 0 && known === null ? manaProductionCount(info) : 1;
      for (let production = 0; production < productions; production++) {
      const computed = unitOptions(info).length === 0 && known === null ? computedManaUnits(s, player, o, info, production) : null;
      let units = known ?? (computed ? computed.units : unitOptions(info));
      // CR 106.12, 614.1a (Mana Reflection, Nyxbloom Ancient): a permanent tapped for mana produces each mana `factor` times, of the type of the mana it multiplies
      // (rules/mana.ts#addMana, in the same order as the replacements below). Units of several possible types are multiplied only when they are all one type (one
      // unit, or `oneType`); otherwise the plain amount is planned (fail closed: the plan counts less, never more)
      const original = units.length;
      let factor = units.length >= 1 && info.def.cost.tap ? tapManaMultiplierNow(s, player, id) : 1;
      let sameType = false;
      if (factor > 1) {
        if (units.every((u) => u.length === 1)) units = units.flatMap((u) => Array.from({ length: factor }, () => u));
        else if (units.length === 1 || computed?.oneType === true) { units = Array.from({ length: units.length * factor }, () => units[0]!); sameType = true; }
        else factor = 1;
      }
      // edh-next-12 (CR 106.12, 614.1a; Damping Sphere): a land tapped for two or more mana produces one {C} instead: planned as such (rules/mana.ts#addMana adds it so)
      if (units.length >= 1 && info.def.cost.tap) { // edh-next-140 (Contamination): from one mana on, of the type the effect names
        const col = tappedManaCollapseAtNow(s, player, id);
        if (col !== null && units.length >= col.at) { units = Array.from({ length: original >= col.at ? factor : 1 }, () => [col.type]); sameType = false; }
      }
      // edh-c-72 (CR 106.12, 614.1a; Ritual of Subdual): a land tapped for mana produces {C} instead of any other type, the same amount (rules/mana.ts#addMana adds it so)
      const onlyType = info.def.cost.tap ? tappedManaOnlyColorlessNow(s, player, id) : null; // edh-next-45: {C} or the type of Infernal Darkness's effect
      const onlyFrom = onlyType !== null ? tappedManaOnlyFromNow(s, player, id) : null; // edh-m-23 (Quarum Trench Gnomes): only that type is replaced
      if (onlyType !== null && onlyFrom !== null) units = units.map((u) => [...new Set(u.map((t) => (t === onlyFrom ? onlyType : t)))]);
      else if (onlyType !== null && units.some((u) => u.some((t) => t !== onlyType))) { const keepC = tappedManaKeepsColorlessNow(s, player, id); units = units.map((u) => (keepC && u.every((t) => t === 'C') ? u : keepC && u.includes('C') ? [...new Set([...u.map((t) => (t === 'C' ? t : onlyType))])] : [onlyType])); }
      // edh-e-156 (CR 106.12, 614.1a; Pulse of Llanowar, Harvest Mage): a land tapped for mana produces mana of a color its controller chooses: each mana can be any color (one mana, with Harvest Mage)
      let choiceOne = false; // edh-e-156: all the mana of one land is of one chosen color
      const colorChoice = info.def.cost.tap && units.length > 0 ? tappedManaColorChoiceNow(s, player, id) : null;
      if (colorChoice !== null) { units = colorChoice.collapse ? Array.from({ length: factor }, () => [...COLORS]) : units.map(() => [...COLORS]); choiceOne = units.length > 1; }
      // edhj514 (CR 106.4, 614.1a; False Dawn): colored mana the player's abilities would add is another type instead (rules/mana.ts#addMana adds it so)
      const becomes = coloredManaBecomesNow(s, player);
      if (becomes !== null) units = units.map((u) => [...new Set(recolorMana(u, becomes))]);
      if (units.length === 0) continue;
      const restriction = manaRestrictionFor(s, player, o, info);
      const prefer = restriction !== undefined ? 'restricted' as const : undefined; // 'rider' is decided per payment (manaSourcesIn)
      let oneType = (computed?.oneType === true || choiceOne || sameType) && units.length > 1;
      if (triggered) {
        // CR 605.1b, 605.4a, 106.12: the mana of the triggered mana abilities this activation triggers (Zendikar Resurgent, Nissa, Who Shakes the World) is
        // added at once, so it pays as part of this source's units
        const extra = triggeredExtras(probe!, id, info.key, units, oneType);
        if (extra) {
          units = [...units, ...extra.units];
          oneType ||= extra.oneType;
        }
      }
      modes.push({
        key: info.key, info, ...(restriction ? { restriction } : {}), units, sacrifices: (info.def.cost.other ?? []).some((p) => p.kind === 'sacrifice') || (counterCost && sacrificesWhenEmptied(o, info)),
        ...(counterCost ? { spendsCounters: true as const } : {}),
        ...(oneType && units.length > 1 ? { oneType: true } : {}), ...(pain ? { pain: true as const } : {}), ...(prefer ? { prefer } : {}),
      });
      }
    }
    if (modes.length === 0) continue;
    const c = charsOfObject(s, o);
    const types = new Set<ManaType>();
    for (const m of modes) for (const u of m.units) for (const t of u) types.add(t);
    const harm = hurtsWhenTapped(c);
    const couldAttack = c.types.includes('Creature') && o.controller === player && s.turn.activePlayer === player && BEFORE_ATTACKS.has(s.turn.step) && !isSummoningSickToActivate(s, o, c) && !hasKeyword(c, 'defender');
    out.push({
      objectId: id,
      name: c.name,
      modes,
      snow: c.supertypes.includes('Snow'),
      isCreature: c.types.includes('Creature'),
      isLand: c.types.includes('Land'),
      flex: types.size,
      ...(harm > 0 ? { tapPain: harm } : {}),
      ...(tapsForMore ? { tapsForMore: true as const } : {}),
      ...(couldAttack ? { couldAttack: true as const } : {}),
    });
  }
  return out;
}

/**
 * CR 603.2: the source has "Whenever ~ becomes tapped, it deals N damage to you" or "... you lose N life" (City of Brass): tapping it for mana costs its controller
 * life through a triggered ability, which the mana ability itself does not show.
 */
function hurtsWhenTapped(c: Chars): number {
  let n = 0;
  for (const { def } of c.abilities) {
    if (def.kind !== 'triggered') continue;
    const onTap = def.trigger.on.some((e) => { const r = e as unknown as Record<string, unknown>; return r['ev'] === 'becomes' && r['what'] === 'tapped' && (r['object'] as Record<string, unknown> | undefined)?.['self'] === true; });
    if (onTap) n += selfHarm(def.effect.steps);
  }
  return n;
}

/** The damage and life loss steps deal or take from "you" (a number that is not a plain literal counts 1, at least). */
export function selfHarm(steps: readonly unknown[]): number {
  let n = 0;
  for (const st of steps) {
    const r = st as { op: string; to?: { ref?: string }; who?: { ref?: string }; amount?: unknown };
    if ((r.op === 'damage' && r.to?.ref === 'you') || (r.op === 'loseLife' && (r.who === undefined || r.who.ref === 'you'))) n += typeof r.amount === 'number' && r.amount > 0 ? r.amount : 1;
  }
  return n;
}

/**
 * The life the activation of `src`'s mana ability `key` costs its controller at most: the damage of a pain land's ability (`ManaMode.pain`) and of the
 * source's "becomes tapped" trigger (`ManaSource.tapPain`). Prevention and replacement are not read: an upper bound, for the automatic payment's
 * "never pay with the last life" check (rules/pay.ts).
 */
export function harmOf(src: ManaSource, key: string): number {
  const m = src.modes.find((x) => x.key === key);
  return (src.tapPain ?? 0) + (m?.pain === true ? selfHarm(m.info.def.effect.steps) : 0);
}

/**
 * The units the triggered mana abilities add when the mana ability `key` of `id` is activated for `units` (CR 605.1b, 605.4a), read by activating it on a copy
 * (rules/mana-pre.ts#probeActivation), or null when they add none or their types can't be planned. A source of one type, or extra mana the same whatever type
 * the source makes, adds fixed units ("add an additional {G}"); extra mana of the type the source made ("one mana of any type that land produced") adds units
 * of the source's types that are all one type (`oneType`); anything else is not planned (fail closed: the player can still activate by hand).
 */
type Probe = (id: ObjectId, key: string, colors: readonly ManaType[]) => ManaType[] | null;

/**
 * `probeActivation` for one scan, read once for sources that can't differ: the same definition, ability, controller, face and turn it came under control,
 * with no counters, nothing attached to it, not face down, and its id named by no continuous effect or delayed trigger (thirty untouched Forests).
 */
function sharedProbe(s: GameState, player: PlayerId): Probe {
  let named: string | null = null;
  let hosts: Set<string> | null = null;
  const bySig = new Map<string, ManaType[] | null>();
  return (id, key, colors) => {
    const o = s.objects[id]!;
    named ??= JSON.stringify(s.continuousEffects ?? []) + JSON.stringify(s.delayedTriggers ?? []);
    hosts ??= new Set(s.zones.battlefield.map((x) => s.objects[x]?.attachedTo).filter((x): x is ObjectId => typeof x === 'string'));
    const plain = Object.keys(o.counters).length === 0 && !o.faceDown && !hosts.has(id) && !named.includes(`"${id}"`);
    if (!plain) return probeActivation(s, player, id, key, colors);
    const sig = `${o.defId}|${o.kind}|${key}|${colors.join('')}|${o.controller}|${o.face}|${o.controlledSinceTurn}`;
    if (!bySig.has(sig)) bySig.set(sig, probeActivation(s, player, id, key, colors));
    return bySig.get(sig)!;
  };
}

function triggeredExtras(probe: Probe, id: ObjectId, key: string, units: ManaType[][], oneType: boolean): { units: ManaType[][]; oneType: boolean } | null {
  const types = [...new Set(units.flat())];
  const extrasFor = (t: ManaType | undefined): ManaType[] | null => {
    const added = probe(id, key, t === undefined ? [] : units.map((u) => (u.includes(t) ? t : u[0]!)));
    return added === null ? null : added.slice(units.length);
  };
  if (types.length <= 1) {
    const e = extrasFor(undefined);
    return e && e.length > 0 ? { units: e.map((t) => [t]), oneType: false } : null;
  }
  const per: ManaType[][] = [];
  for (const t of types) {
    const e = extrasFor(t);
    if (e === null) return null;
    per.push(e);
  }
  if (per.every((e) => e.length === 0)) return null;
  const sorted = per.map((e) => [...e].sort().join(''));
  if (sorted.every((x) => x === sorted[0])) return { units: per[0]!.map((t) => [t]), oneType: false };
  const k = per[0]!.length;
  if ((units.length === 1 || oneType) && per.every((e, i) => e.length === k && e.every((t) => t === types[i]))) return { units: Array.from({ length: k }, () => [...types]), oneType: true };
  return null;
}

export interface Provider {
  id: number;
  /** Types this unit may be. */
  options: ManaType[];
  snow: boolean;
  /** Cost to the player of spending it: pool mana is free; sources cost more the more flexible they are. */
  cost: number;
  /**
   * FAST5X E5 INTERFACE CHANGE (additive): this unit may not pay the mana cost of a filter ability the payment activates (`SolveInput.inner`, rules/convert.ts):
   * it is made by such an ability (which can't pay for itself or another one, CR 605.3c; the planner keeps them in one order), or it is mana with a spending
   * restriction (floating, or added by a source ability with one), which was checked for the spell or ability being paid, not for the filter ability (CR 106.6).
   */
  innerBan?: true;
  /** edh-mana-keywords-7 (CR 106.6; Jegantha): the unit "can't be spent to pay generic mana costs" (ManaRestriction.notGeneric): the solver never uses it for a generic atom. */
  noGeneric?: true;
  /** Index into the player's mana pool, for floating mana. */
  poolIndex?: number;
  source?: {
    objectId: ObjectId;
    /** Ability key to activate for each mana type this provider can produce. */
    keyFor: Partial<Record<ManaType, string>>;
    /** Number of units the activation produces (all of them land in the pool). */
    unitCount: number;
    /** What activating the source costs the player, whatever number of its units are used (the solver's `cost` is per unit). */
    activationCost: number;
    unitIndex: number;
    /** Unit options of every unit, to fill unassigned units with defaults. */
    allOptions: ManaType[][];
    /** PAY1 INTERFACE CHANGE (additive): every unit of this activation is the same type (ManaMode.oneType); the solver keeps them to one type. */
    oneType?: boolean;
    /**
     * Additive: the index of the mana ability (ManaSource.modes) this unit comes from, when the source has several that need the same {T} and they can't be merged
     * into one provider: the solver uses the units of one of them only (rules/solver.ts#solve). Omit: the source's only way to make mana.
     */
    mode?: number;
  };
}

/**
 * Whether the mana of this mana ability carries a rider or a "when that mana is spent" trigger that applies to the payment `allows` is for (CR 106.6): Pyromancer's
 * Goggles' {R} for a red instant, Jade Orb of Dragonkind's {G} for a Dragon spell. Read with the spell filters a restriction would have.
 */
function extraForThis(info: ActivatedInfo, id: ObjectId, allows: SpendAllows): boolean {
  for (const st of info.def.effect.steps) {
    if (st.op !== 'addMana') continue;
    if (st.rider !== undefined && allows({ spells: st.rider.spells }, id)) return true;
    if (st.whenSpent !== undefined && allows({ spells: st.whenSpent.spells, ...(st.whenSpent.orAbilities === true ? { abilities: {} } : {}) }, id)) return true;
  }
  return false;
}

/**
 * What using a source costs the player, for the solver's tie-breaks. 100 per unit makes "fewer units" dominate; then prefer
 * inflexible sources (a dual land is kept), lands before artifacts before creatures, never sacrifice a permanent unless nothing
 * else pays, spend a color the player has several sources of before the last source of another color, and keep snow
 * sources for {S} (CR 107.4h).
 * Mana with a spending restriction that allows this payment (`ManaMode.prefer` 'restricted') is used before every plain source, whatever number of colors it
 * can be (CR 106.6: it can pay for less else): its flexibility counts 1 per type instead of 10, and 20 less (`flex` is then the number of types of the
 * abilities used). Unrestricted mana with a rider or a "when spent" trigger that applies ('rider') keeps its flexibility and is only a little cheaper, so it
 * goes before a plain source of as many types, not before a basic land when it could be any color.
 */
function sourceCost(src: ManaSource, sacrifices: boolean, sameColor: number, preferSnow = false, prefer?: 'restricted' | 'rider', flex = src.flex): number {
  const pain = (src.tapPain ?? 0) > 0 || src.modes.some((m) => m.pain === true) ? 40 : 0; // a source that may hurt is used after the painless ones (its {C} still costs no life)
  const flexCost = prefer === 'restricted' ? Math.min(flex, 6) - 20 : 10 * src.flex - (prefer === 'rider' ? 5 : 0);
  const counters = src.modes.some((m) => m.spendsCounters === true) ? 30 : 0; // a source that uses up its counters (Gemstone Mine) is used after the plain ones
  const keepFor = src.tapsForMore === true ? 4 : 0; // more than the same-color preference (at most 3), less than a color of flexibility (10)
  // a creature that could attack is tapped after a land of two colors (10 a color, less the same-color preference, at most 3), before one whose other color
  // the other cards need (rules/solver.ts SCARCE_LEAN, 5) and a pain land (40)
  const attacker = src.couldAttack === true ? 9 : 0;
  return 100 + flexCost + (src.isCreature ? 5 : src.isLand ? 0 : 2) + (sacrifices ? 300 : 0) + (src.snow ? (preferSnow ? -3 : 3) : 0) + pain + counters + keepFor + attacker - Math.min(Math.max(sameColor - 1, 0), 3);
}

/** The steps of a turn before its player declares attackers (CR 501-507). */
const BEFORE_ATTACKS: ReadonlySet<string> = new Set(['untap', 'upkeep', 'draw', 'main1', 'beginCombat']);

/** At most this many sources whose single-unit abilities differ in `ManaMode.prefer` are split into one provider per ability (`buildProviders`). */
const MAX_PREFER_SPLITS = 3;
/** The price of each mana unit an ability makes fewer of than another ability of the same source (`buildProviders`): more than a generic unit's colorless lean (rules/solver.ts COLORLESS_LEAN, 2), less than a scarce color's lean (5) beside it. */
const KEEP_MORE = 4;

/** Floating mana whose rider or "when spent" trigger applies to this payment (CR 106.6), as `extraForThis` reads a source's ability. */
function poolExtraForThis(u: { rider?: ManaSpentRider; whenSpent?: ManaSpentTrigger; sourceId?: ObjectId }, allows: SpendAllows): boolean {
  return (u.rider !== undefined && allows({ spells: u.rider.spells }, u.sourceId)) || (u.whenSpent !== undefined && allows({ spells: u.whenSpent.spells, ...(u.whenSpent.orAbilities === true ? { abilities: {} } : {}) }, u.sourceId));
}

/** The number of distinct mana types the units of one mana ability can be. */
const modeFlex = (m: ManaMode): number => new Set(m.units.flat()).size;

/** The single mana type of an inflexible source, or null. */
function onlyType(src: ManaSource): ManaType | null {
  return src.flex === 1 ? (src.modes[0]!.units[0]![0] ?? null) : null;
}

/**
 * Providers for the solver: floating mana first, then every source unit. `onlyPool` restricts the floating mana to those
 * pool indices (the player chose which units to spend, CR 601.2h).
 */
export function buildProviders(sources: ManaSource[], pool: readonly { type: ManaType; snow?: boolean; restriction?: ManaRestriction; sourceId?: ObjectId; rider?: ManaSpentRider; whenSpent?: ManaSpentTrigger }[], onlyPool?: ReadonlySet<number>, allows?: SpendAllows): Provider[] {
  const out: Provider[] = [];
  pool.forEach((u, i) => {
    // Mana with a spending restriction is spent only where it allows (CR 106.6); without a context (`allows`) it is never used.
    if ((u.restriction && !(allows && allows(u.restriction, u.sourceId))) || (onlyPool && !onlyPool.has(i))) return;
    if (allows?.sourceOk && !allows.sourceOk(u.sourceId)) return; // edh-e-51: mana of a source the spell can't take mana from
    // Snow mana is kept when other mana of the same type pays as well (a later {S} needs it, CR 107.4h).
    // Floating mana with a spending restriction that allows this payment is spent before free mana of the same type (CR 106.6).
    out.push({ id: out.length, options: [u.type], snow: u.snow === true, cost: (u.snow ? (allows?.preferSnow === true ? -1 : 1) : 0) + (u.restriction || (allows && poolExtraForThis(u, allows)) ? -1 : 0), poolIndex: i, ...(u.restriction?.notGeneric === true ? { noGeneric: true as const } : {}) });
  });
  const sameColor = new Map<ManaType, number>();
  let splits = 0; // sources split by `prefer` below, at most MAX_PREFER_SPLITS
  for (const src of sources) {
    const t = onlyType(src);
    if (t) sameColor.set(t, (sameColor.get(t) ?? 0) + 1);
  }
  for (const src of sources) {
    const mult = sameColor.get(onlyType(src) as ManaType) ?? 1;
    const price = (sac: boolean, m?: ManaMode): number => sourceCost(src, sac, mult, allows?.preferSnow === true, m?.prefer, m ? modeFlex(m) : src.flex);
    if (src.modes.length === 1) {
      const m = src.modes[0]!;
      m.units.forEach((options, unitIndex) => {
        out.push({
          id: out.length, options, snow: src.snow, cost: price(m.sacrifices, m), ...(m.restriction?.notGeneric === true ? { noGeneric: true as const } : {}),
          source: { objectId: src.objectId, keyFor: Object.fromEntries(options.map((t) => [t, m.key])), unitCount: m.units.length, activationCost: price(m.sacrifices, m), unitIndex, allOptions: m.units, ...(m.oneType ? { oneType: true } : {}) },
        });
      });
      continue;
    }
    // Several mana abilities that all need the same {T}: only one can be used. When each makes a single unit they merge
    // into one provider that can make any of those types (a dual land); otherwise the units of every ability are offered, each marked with its ability
    // (`mode`), and the solver uses one ability's units only (CR 605.3a, 601.2g). Abilities whose mana does something for this payment and others (Cavern of Souls:
    // {C}, and any color for a creature of the chosen type) are not merged either, so each is priced as it is (`ManaMode.prefer`); past MAX_PREFER_SPLITS such
    // sources (each split multiplies the solver's combinations of abilities, rules/solver.ts#solveModes) they merge and are priced as plain sources.
    const samePrefer = src.modes.every((m) => m.prefer === src.modes[0]!.prefer);
    if (src.modes.every((m) => m.units.length === 1) && (samePrefer || splits >= MAX_PREFER_SPLITS)) {
      const merged = sourceCost(src, src.modes.some((m) => m.sacrifices), mult, allows?.preferSnow === true, samePrefer ? src.modes[0]!.prefer : undefined);
      const keyFor: Partial<Record<ManaType, string>> = {};
      const options: ManaType[] = [];
      for (const m of src.modes) for (const t of m.units[0]!) if (!(t in keyFor)) { keyFor[t] = m.key; options.push(t); }
      out.push({
        id: out.length, options, snow: src.snow, cost: merged, ...(src.modes.some((m) => m.restriction?.notGeneric === true) ? { noGeneric: true as const } : {}), // the units of any of them are banned: fewer payments found, never a wrong one
        source: { objectId: src.objectId, keyFor, unitCount: 1, activationCost: merged, unitIndex: 0, allOptions: [options] },
      });
    } else {
      if (src.modes.every((m) => m.units.length === 1)) splits++;
      // an ability of the source that makes fewer mana than another of its abilities gives up the difference (Muraganda Raceway at max speed: {C} or {C}{C}):
      // KEEP_MORE per unit given up, so a basic land pays a generic mana before it (the unused units of the bigger ability are priced in rules/solver.ts#solveBest)
      const most = Math.max(...src.modes.filter((x) => !x.sacrifices).map((x) => x.units.length), 0);
      const keepMore = (m: ManaMode): number => (m.sacrifices ? 0 : Math.min(Math.max(most - m.units.length, 0), 3) * KEEP_MORE);
      src.modes.forEach((m, mode) => {
        m.units.forEach((options, unitIndex) => {
          out.push({
            id: out.length, options, snow: src.snow, cost: price(m.sacrifices, m) + keepMore(m), ...(m.restriction?.notGeneric === true ? { noGeneric: true as const } : {}),
            source: { objectId: src.objectId, keyFor: Object.fromEntries(options.map((t) => [t, m.key])), unitCount: m.units.length, activationCost: price(m.sacrifices, m) + keepMore(m), unitIndex, allOptions: m.units, ...(m.oneType ? { oneType: true } : {}), mode },
          });
        });
      });
    }
  }
  return out;
}

/**
 * FAST5X E5 INTERFACE CHANGE (additive): a mana ability with a mana cost that the automatic payer may activate (rules/mana.ts#manaCostShape `converter`: "{1},
 * {T}: Add one mana of any color", "{W/U}, {T}: Add {W}{W}, {W}{U}, or {U}{U}", Signets). Its cost is paid from other mana of the same payment (rules/convert.ts).
 */
export interface ManaConverter {
  objectId: ObjectId;
  name: string;
  key: string;
  info: ActivatedInfo;
  /** The mana cost of the ability (plain symbols only). */
  cost: ManaSymbol[];
  /** The units it adds, as `ManaMode.units`. */
  units: ManaType[][];
  oneType?: true;
  snow: boolean;
  /** Its cost sacrifices its own permanent ("{1}, {T}, Sacrifice ~: Add one mana of any color"). */
  sacrifices: boolean;
  restriction?: ManaRestriction;
  /** Its controller may pay its mana cost with mana as though it were mana of any color or of any type (CR 609.4b; Manascape Refractor's "the activation costs of this artifact's abilities"). */
  spendAny?: 'color' | 'type';
  /** What activating it costs the player, for the solver's tie-breaks: always more than an ordinary source (its own mana cost is paid on top). */
  price: number;
}

/** FAST5X E5: a mana ability the player activates by hand during a payment or at priority (rules/mana.ts#manaCostShape `byHand`, or a converter whose amount can't be planned). */
export interface ByHandManaMode {
  objectId: ObjectId;
  name: string;
  key: string;
  info: ActivatedInfo;
  /** The types it may add (empty when they are decided as it resolves). */
  produces: ManaType[];
}

export interface ExtraManaModes {
  converters: ManaConverter[];
  byHand: ByHandManaMode[];
}

/**
 * FAST5X E5 INTERFACE CHANGE (additive): the mana abilities of `player` usable now (CR 605.3a) whose cost is more than {T}, {Q} and "Sacrifice ~", in battlefield
 * order: those the automatic payer may plan (`converters`) and those the player activates by hand (`byHand`). `manaSources` keeps the ordinary ones only, so
 * every reader of it is unchanged. Empty while the cost of a mana ability is being checked (rules/mana.ts#inManaCostCheck: no ability counts another
 * filter ability's mana for its own cost).
 */
export function extraManaModes(s: GameState, player: PlayerId, exclude?: ReadonlySet<ObjectId>, spend?: SpendContext): ExtraManaModes {
  if (inManaCostCheck()) return { converters: [], byHand: [] };
  return readingStable(s, () => extraManaModesIn(s, player, exclude, spend));
}

/**
 * CMD5 (CR 605.3a-b, 601.2g): a mana ability with a {T}/{Q} cost whose effect has an instruction beside adding mana ("{T}: Add {W} or {B}. This land deals 1
 * damage to you."): rules/mana.ts#activateManaAbility runs it through the resolver, and the automatic payer never plans it (no plain units, `manaSourcesIn`).
 * It was a manual mana ability before it was automated, so the player still sees it as one to activate by hand: in the payment decision
 * (rules/pay.ts#describeManaSources) and for the auto-pass check (core/legal.ts#hasManualManaAbility).
 */
function withInstructionBesideMana(info: ActivatedInfo): boolean {
  return unitOptions(info).length === 0 && info.def.effect.steps.some((st) => st.op !== 'addMana');
}

/**
 * the units of a mana ability whose only instruction beside adding plain mana is damage its source deals to its controller
 * ("{T}: Add {W} or {B}. This land deals 1 damage to you.", the pain lands and Talismans; "{T}: Add {C}{C}. This land deals 2 damage to you."), or null. The
 * automatic payer plans such an ability like any other source (`manaSourcesIn`, priced after painless ones) and activates it with the type it needs
 * (rules/mana.ts presets the resolver's choice): before, its mana was offered only by hand, so a card it could pay for was not shown as playable and its
 * cost was not paid automatically.
 */
export function painUnits(info: ActivatedInfo): ManaType[][] | null {
  const steps = info.def.effect.steps;
  if (unitOptions(info).length > 0 || !steps.some((st) => st.op !== 'addMana')) return null;
  const units: ManaType[][] = [];
  for (const st of steps) {
    const step = st as { op: string; ofYourChoice?: true; units?: unknown; dynamic?: unknown; source?: { ref?: string }; to?: { ref?: string }; who?: { ref?: string } };
    if (step.op === 'addMana' && Array.isArray(step.units) && step.dynamic === undefined && step.ofYourChoice !== true && (step.who === undefined || step.who.ref === 'you')) units.push(...(step.units as ManaType[][]));
    else if (step.op === 'damage' && step.source?.ref === 'self' && step.to?.ref === 'you') continue;
    else return null;
  }
  return units.length > 0 ? units : null;
}

/** A mana ability with a {T} and remove-counters cost the automatic payer plans (`plannedCounterCost`), with units it can read now. */
function counterPlanned(s: GameState, player: PlayerId, o: GameObject, info: ActivatedInfo): boolean {
  return info.def.isMana === true && plannedCounterCost(s, player, o, info) && (unitOptions(info).length > 0 || afterManaUnits(o, info) !== null);
}

const plainAdd = (st: unknown): ManaType[][] | null => {
  const step = st as { op?: string; units?: unknown; dynamic?: unknown; ofYourChoice?: true; who?: { ref?: string } };
  return step.op === 'addMana' && Array.isArray(step.units) && step.dynamic === undefined && step.ofYourChoice !== true && (step.who === undefined || step.who.ref === 'you') ? (step.units as ManaType[][]) : null;
};

/** "If there are no mining counters on ~, sacrifice it." (CR 605.3b): an `if` step whose only instruction sacrifices the source, with no else. */
function sacrificeSelfIf(st: unknown): boolean {
  const step = st as { op?: string; else?: unknown; then?: unknown };
  if (step.op !== 'if' || step.else !== undefined || !Array.isArray(step.then) || step.then.length !== 1) return false;
  const then = step.then[0] as { op?: string; what?: { ref?: string } };
  return then.op === 'sacrifice' && then.what?.ref === 'self' && Object.keys(then).every((k) => k === 'op' || k === 'what');
}

/**
 * The units a mana ability adds when its effect has an instruction beside plain mana that does not change the mana (CR 605.3b), read now, or null:
 * - plain mana, then "If there are no depletion counters on ~, sacrifice it." (Gemstone Mine, Hickory Woodlot): the plain mana;
 * - "Add {C}. If ~ has a luck counter on it, instead add one mana of any color." (Gemstone Caverns): the mana of the branch the source's counters choose now (its
 *   cost removes none of them).
 * The resolver adds that mana as the ability resolves, with the type the payer gives (rules/mana.ts#activateManaAbility).
 */
function afterManaUnits(o: GameObject, info: ActivatedInfo): ManaType[][] | null {
  const steps = info.def.effect.steps as readonly unknown[];
  if (unitOptions(info).length > 0 || steps.length === 0) return null;
  if (steps.length >= 2 && steps.slice(0, -1).every((st) => plainAdd(st) !== null) && sacrificeSelfIf(steps[steps.length - 1])) return steps.slice(0, -1).flatMap((st) => plainAdd(st)!);
  if (steps.length === 1) {
    const step = steps[0] as { op?: string; cond?: { cond?: string; object?: { ref?: string }; filter?: Record<string, unknown> }; then?: unknown[]; else?: unknown[] };
    const filter = step.cond?.filter;
    const counters = filter?.['counters'] as { kind?: unknown } | undefined;
    if (step.op !== 'if' || step.cond?.cond !== 'matches' || step.cond.object?.ref !== 'self' || filter === undefined || Object.keys(filter).length !== 1
      || counters === undefined || typeof counters.kind !== 'string' || Object.keys(counters).length !== 1) return null;
    const branch = (o.counters[counters.kind] ?? 0) > 0 ? step.then : step.else;
    if (!Array.isArray(branch) || branch.length !== 1 || plainAdd(branch[0]) === null) return null;
    if (info.def.cost.other?.some((p) => p.kind === 'removeCounters' && p.counter === counters.kind)) return null; // the cost changes the count the branch reads
    return plainAdd(branch[0]);
  }
  return null;
}

/** Removing the counters of the cost leaves none of that kind, so the source sacrifices itself after its mana (`afterManaUnits`: Gemstone Mine's last counter). */
function sacrificesWhenEmptied(o: GameObject, info: ActivatedInfo): boolean {
  const steps = info.def.effect.steps as readonly unknown[];
  if (steps.length === 0 || !sacrificeSelfIf(steps[steps.length - 1])) return false;
  return (info.def.cost.other ?? []).some((p) => p.kind === 'removeCounters' && typeof p.count === 'number' && (o.counters[p.counter] ?? 0) <= p.count);
}

/** The types the plain productions of a mana ability may add ("Add {W} or {B}"); a production decided as it resolves adds nothing known here. */
function plainTypesOf(info: ActivatedInfo): ManaType[] {
  const out = new Set<ManaType>();
  for (const st of info.def.effect.steps) if (st.op === 'addMana' && Array.isArray(st.units)) for (const u of st.units as ManaType[][]) for (const t of u) out.add(t);
  // CR 605.3a: the plain productions inside an "if" ("If ~ has a luck counter on it, instead add one mana of any color", Gemstone Caverns): each branch may be the one that adds the mana
  if (out.size === 0) for (const t of branchManaTypes(info.def.effect.steps)) out.add(t);
  return [...out];
}

/** The types of the plain `addMana` steps of `steps` and of the branches of their "if" steps. */
function branchManaTypes(steps: readonly unknown[]): ManaType[] {
  const out = new Set<ManaType>();
  for (const raw of steps) {
    const st = raw as { op?: string; units?: unknown; then?: unknown; else?: unknown };
    if (st.op === 'addMana' && Array.isArray(st.units)) for (const u of st.units as ManaType[][]) for (const t of u) out.add(t);
    if (st.op === 'if') for (const b of [st.then, st.else]) if (Array.isArray(b)) for (const t of branchManaTypes(b)) out.add(t);
  }
  return [...out];
}

function extraManaModesIn(s: GameState, player: PlayerId, exclude?: ReadonlySet<ObjectId>, spend?: SpendContext): ExtraManaModes {
  const allows = spendAllows(s, player, spend);
  const out: ExtraManaModes = { converters: [], byHand: [] };
  for (const id of s.zones.battlefield) {
    const o = s.objects[id];
    if (!o || o.controller !== player || exclude?.has(id)) continue;
    if (allows.sourceOk && !allows.sourceOk(id)) continue; // edh-e-51
    let c: ReturnType<typeof charsOfObject> | undefined;
    for (const info of activatedAbilities(s, o)) {
      if (!info.def.isMana) continue;
      if (info.def.instantSpeed === true) continue; // edh-mana-keywords-2 (CR 602.5e, 605.3a): only as an instant, so never offered or used to pay a cost
      const shape = manaCostShapeNow(s, player, o, info); // std-rx28: a {T} cost another object increases is paid by hand
      const sorcery = info.def.sorcerySpeed === true; // never activated for a payment (see manaSourcesIn): by hand at priority, CR 602.5d
      const besides = shape === 'simple' && !sorcery && withInstructionBesideMana(info) && painUnits(info) === null; // CMD5; a pain land's is planned now (painUnits)
      const besidesPlanned = besides && afterManaUnits(o, info) !== null; // planned by manaSourcesIn (Gemstone Caverns, the depletion lands)
      if ((shape === 'simple' && !sorcery && (!besides || besidesPlanned)) || shape === 'unsupported' || (!sorcery && counterPlanned(s, player, o, info)) || manaAbilityDenial(s, player, o, info)) continue;
      const restriction = restrictionOf(info);
      if (restriction && !allows(restriction, id)) continue; // its mana can't pay for this (CR 106.6)
      c ??= charsOfObject(s, o);
      if (besides) {
        out.byHand.push({ objectId: id, name: c.name, key: info.key, info, produces: ((info.def.cost.tap ? tappedManaOnlyColorlessNow(s, player, id) : null) !== null ? (tappedManaOnlyFromNow(s, player, id) !== null ? plainTypesOf(info).map((t) => (t === tappedManaOnlyFromNow(s, player, id) ? tappedManaOnlyColorlessNow(s, player, id)! : t)) : [tappedManaOnlyColorlessNow(s, player, id)!]) : plainTypesOf(info)).map((t) => { const b = coloredManaBecomesNow(s, player); return b !== null ? recolorMana([t], b)[0]! : t; }) }); // edhj514 (False Dawn): shown below as the mana it will be
        continue;
      }
      // edh-top-2: what a mana ability reads from its own cost's exile (Food Chain) can't be known before the cost is paid: never planned (produces nothing here)
      const computed = unitOptions(info).length === 0 && !readsCostPaid(info.def) ? computedManaUnits(s, player, o, info) : null;
      let units = computed ? computed.units : unitOptions(info);
      // edh-c-72 (CR 106.12, 614.1a; Ritual of Subdual): a land tapped for mana produces {C} instead of any other type, also with a filter-style ability (mana cost and {T}), the same amount
      // edh-next-140 (CR 106.12, 614.1a; Contamination, Damping Sphere; review): the tapped-land collapse applies to a filter-style ability too ("{B/R}, {T}: Add {B}{B}, ..." gives one {B})
      if (units.length >= 1 && info.def.cost.tap) {
        const col = tappedManaCollapseAtNow(s, player, id);
        if (col !== null && units.length >= col.at) units = [[col.type]];
      }
      const onlyC = info.def.cost.tap ? tappedManaOnlyColorlessNow(s, player, id) : null;
      const onlyFrom2 = onlyC !== null ? tappedManaOnlyFromNow(s, player, id) : null; // edh-m-23
      if (onlyC !== null && onlyFrom2 !== null) units = units.map((u) => [...new Set(u.map((t) => (t === onlyFrom2 ? onlyC : t)))]);
      else if (onlyC !== null) { const keepC = tappedManaKeepsColorlessNow(s, player, id); units = units.map((u) => (keepC && u.every((t) => t === 'C') ? u : [onlyC])); }
      const colorChoice2 = info.def.cost.tap && units.length > 0 ? tappedManaColorChoiceNow(s, player, id) : null; // edh-e-156: a color of the player's choice (as in manaSourcesIn)
      if (colorChoice2 !== null) units = colorChoice2.collapse ? [[...COLORS]] : units.map(() => [...COLORS]);
      const becomes2 = coloredManaBecomesNow(s, player); // edhj514 (False Dawn): as in manaSourcesIn
      if (becomes2 !== null) units = units.map((u) => [...new Set(recolorMana(u, becomes2))]);
      // Cloud std-woe (CR 601.2f, 605.1a): the cost the ability has once other objects' cost reductions apply (statics/costmods.ts#abilityManaCost), as rules/pay.ts pays it
      const cost = shape === 'converter' ? abilityManaCost(s, player, o, info.def, info.def.cost.mana ?? [], true /* edh-next-124: planned without a first-of-the-turn reduction */) : null;
      if (shape === 'converter' && !sorcery && units.length > 0 && cost !== null) {
        const types = new Set(units.flat());
        const sacrifices = (info.def.cost.other ?? []).some((p) => p.kind === 'sacrifice');
        out.converters.push({
          objectId: id, name: c.name, key: info.key, info, cost, units, ...(computed?.oneType && units.length > 1 ? { oneType: true as const } : {}),
          snow: c.supertypes.includes('Snow'), sacrifices, ...(restriction ? { restriction } : {}),
          ...(staticAnyTypeForAbility(s, player, id) ? { spendAny: 'type' as const } : staticAnyColorForAbility(s, player, id) ? { spendAny: 'color' as const } : {}),
          price: 150 + 10 * types.size + (c.types.includes('Creature') ? 5 : c.types.includes('Land') ? 0 : 2) + (sacrifices ? 300 : 0),
        });
      } else {
        out.byHand.push({ objectId: id, name: c.name, key: info.key, info, produces: units.length > 0 ? [...new Set(units.flat())] : plainTypesOf(info) }); // Gemstone Mine: "Add one mana of any color. If there are no mining counters on ~, sacrifice it." (CR 605.3a)
      }
    }
  }
  return out;
}
