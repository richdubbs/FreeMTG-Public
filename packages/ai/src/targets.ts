/**
 * Choosing targets (CR 115, 601.2c) and estimating them before casting. One scorer serves both: the priority planner asks "what is the best use of this spell
 * right now?" over the targets it can see, and the `chooseTargets` answer picks among the targets the engine offers. Harmful effects go to the opponent's most
 * valuable things, helpful ones to the bot's own.
 */
import { canBeTargeted, faceChars, playerRestricted, type Chars, groupTargetsHold, gameOf, hookpoints, untapPrevented, type ManaSymbol, type ObjectFilter, type ObjectId, type PlayerId, type TargetChoice, type TargetSpec, type NumberCmp, type ObjRef, targetOptions, type AbilityDef } from '@openmtg/engine';
import { availableMana, battlefield, gainsNoLife, boardPower, controller, creatures, hand, isMyTurn, isType, kw, LETHAL, lethalDamage, libraryCount, life, millsOut, multi, nextTurnIsMine, poison, pt, canTapToAttack, safeToDraw, stackTop, step, type Ctx, umbraArmored } from './context';
import { couldBlock } from './attack';
import { fighter, fightGain, type Fighter } from './fight';
import { auraPolarity, programOf, qty, summarize, type FightBoost, type MillOf, type Polarity, type TargetUse, type UseKind } from './intent';
import { illegalTargetOf, rescueOf, savesLife, takenByTop, loanedAway, leavesAtEndStep } from './rescue';
import { chosenTargets, spellAbilityOf, stackAbility, stackSummary } from './source';
import { attackOnMe, boostsOf, combatHits, damageToCome, lethalLine, lethalTo, matchesFor, stackBoosts, total, type Boosts } from './stakes';
import { sweepReaches, sweepsHitMine, sweepsNet, sacrificeOutlet } from './own';
import { cardValue, charsValue, freedBy, helpingMe, keywordValue, isEvasive, landKillWorth, neutralized, neverAttacks, value, workingFor } from './value';
import { eachObjects } from './selfharm';
import { lordWorth } from './tribal';
import { lockedBy } from './locks';
import { manaUnits, payable, payableThen } from './mana';
import { trickSwing } from './tricks';
import { stackWins } from './wins';
import { loopLifelinkTarget, loopUntap, stackCompletesLoop } from './combos';
import { regenerates } from './regen';

/** What a target is wanted for: a use from the ability model, or an Aura's effect on what it enchants. */
export interface Want {
  polarity: Polarity;
  kind: UseKind;
  amount: number;
  power: number;
  spec?: TargetSpec;
  /** What a target player sacrifices (TargetUse.filter). */
  filter?: ObjectFilter;
  /** The effect's destruction or damage can't be regenerated (TargetUse.cantRegen). */
  cantRegen?: true;
  /** The destruction happens only to a target that matches (TargetUse.onlyIf). */
  onlyIf?: ObjectFilter;
  /** The target card is cast as the effect resolves (TargetUse.cast). */
  cast?: 'paid' | 'free';
  /** Keywords a pump or grant gives (TargetUse.keywords). */
  keywords?: string[];
  /** What a harmful Aura keeps the enchanted creature from doing ("can't attack or block": attack, block; intent.ts#auraPolarity). */
  stops?: readonly string[];
  /** The target card comes under the bot's control (TargetUse.yours). */
  yours?: true;
  /** A "restrict" Aura that also stops the activated abilities of what it enchants (Arrest, CR 602.5). */
  stopsAbilities?: boolean;
  /** A harmful Aura that makes the creature a plain one of this base size with no abilities (Kenrith's Transformation, CR 613.4b). */
  becomes?: { power: number; toughness: number };
  /** The "restrict" Aura stops activated abilities but not mana abilities (Bound in Gold, CR 605.1a). */
  keepsMana?: true;
  /** The effect may untap the target instead of tapping it (TargetUse.orUntap), or untaps the target it steals (Zealous Conscripts). */
  orUntap?: true;
  /** Poison counters the target player gets (TargetUse.poison). */
  poison?: number;
  /** Damage divided among the targets that each recipient's part loses ("that much damage minus 1", Benevolent Unicorn; score.ts#bestPick). */
  lossEach?: number;
  /** The damage is dealt once by each of these objects (TargetUse.perSource). */
  perSource?: ObjRef;
  /** A steal until end of turn (TargetUse.brief). */
  brief?: true;
  /** The counter kind a removeCounters use takes off (TargetUse.counterKind). */
  counterKind?: string;
  /** The other creature of a fight (TargetUse.fightWith, fightBoost). */
  fightWith?: string;
  fightBoost?: FightBoost;
  bite?: true;
  fighter?: FightBoost & { bite?: true };
  /** What the target's controller gets back (TargetUse.gives). */
  gives?: number;
  /** How many token copies of the target its controller gets back (TargetUse.copiesBack). */
  copiesBack?: number;
  /** A land the effect destroys is replaced by a basic land its controller fetches (TargetUse.landBack). */
  landBack?: true;
  /** How a mill counts its cards (TargetUse.mill). */
  mill?: MillOf;
  /** A tap that also keeps the target from untapping in its controller's next untap step (TargetUse.holds). */
  holds?: true;
  /** The damage comes from a source with deathtouch, so any amount destroys the creature (CR 702.2b, 704.5h). */
  deathtouch?: true;
  /** What the Equipment or Aura being attached gives the creature (`attachGives`). */
  attaches?: AttachGives;
}

/** What Equipment or an Aura gives the creature it is attached to (CR 301.5c, 303.4): haste, a toughness change, a draw when that creature dies. */
export interface AttachGives { haste?: true; power: number; toughness: number; diesDraw?: true; aura?: true }

/** Read from the attachment's static and triggered abilities ("Equipped creature has haste", "+1/-1", "Whenever equipped creature dies, draw two cards"). */
export function attachGives(abilities: readonly AbilityDef[]): AttachGives {
  const out: AttachGives = { power: 0, toughness: 0 };
  for (const a of abilities) {
    if (a.kind === 'keyword' && a.keyword === 'enchant') out.aura = true; // an Aura, which goes to the graveyard with its creature (CR 303.4c, 704.5m)
    if (a.kind === 'static') {
      for (const e of ((a as { effects?: unknown[] }).effects ?? []) as { affects?: { ref?: string }; mods?: { add?: { keyword?: string }[]; power?: unknown; toughness?: unknown }[] }[]) {
        if (e.affects?.ref !== 'attachedTo') continue;
        for (const m of e.mods ?? []) {
          if ((m.add ?? []).some((x) => x.keyword === 'haste')) out.haste = true;
          if (typeof m.power === 'number') out.power += m.power;
          if (typeof m.toughness === 'number') out.toughness += m.toughness;
        }
      }
    } else if (a.kind === 'triggered') {
      const t = a as { trigger?: { on?: { ev?: string; subject?: { attachedToSource?: boolean }; to?: string }[] }; effect?: { steps?: { op?: string }[] } };
      const dies = (t.trigger?.on ?? []).some((on) => on.ev === 'zoneChange' && on.subject?.attachedToSource === true && on.to === 'graveyard');
      if (dies && (t.effect?.steps ?? []).some((st) => st.op === 'draw')) out.diesDraw = true;
    }
  }
  return out;
}

/** The want of an attach use, with what its source gives (Equipment's equip ability, CR 702.6a). */
export function withGives(ctx: Ctx, want: Want, source: ObjectId | null | undefined): Want {
  if (want.kind !== 'attach' || !source) return want;
  const o = ctx.view.objects[source];
  const abilities = o ? ctx.view.defs[o.defId]?.faces[o.face ?? 0]?.abilities : undefined;
  return abilities ? { ...want, attaches: attachGives(abilities) } : want;
}

export const wantOf = (u: TargetUse): Want => ({ polarity: u.polarity, kind: u.kind, amount: u.amount, power: u.power, spec: u.spec, ...(u.filter ? { filter: u.filter } : {}), ...(u.keywords ? { keywords: u.keywords } : {}), ...(u.cast ? { cast: u.cast } : {}), ...(u.yours ? { yours: u.yours } : {}), ...(u.poison ? { poison: u.poison } : {}), ...(u.perSource ? { perSource: u.perSource } : {}), ...(u.counterKind ? { counterKind: u.counterKind } : {}), ...(u.gives ? { gives: u.gives } : {}), ...(u.copiesBack ? { copiesBack: u.copiesBack } : {}), ...(u.mill ? { mill: u.mill } : {}), ...(u.holds ? { holds: u.holds } : {}), ...(u.orUntap ? { orUntap: u.orUntap } : {}), ...(u.stops ? { stops: u.stops } : {}), ...(u.landBack ? { landBack: u.landBack } : {}), ...(u.cantRegen ? { cantRegen: u.cantRegen } : {}), ...(u.onlyIf ? { onlyIf: u.onlyIf } : {}), ...(u.brief ? { brief: u.brief } : {}), ...fightOf(u) });

/** `want` for a use whose source is `sourceId`: damage that source deals itself is lethal to a creature when the source has deathtouch (CR 702.2b). */
export const wantFrom = (ctx: Ctx, u: TargetUse, sourceId: ObjectId | null | undefined): Want =>
  ({ ...wantOf(u), ...(u.bySelf && sourceId != null && kw(ctx, sourceId, 'deathtouch') ? { deathtouch: true as const } : {}) });

/** The fight fields of a use, when it has them. */
export const fightOf = (u: TargetUse): FightFields => ({ ...(u.fightWith !== undefined ? { fightWith: u.fightWith } : {}), ...(u.fightBoost ? { fightBoost: u.fightBoost } : {}), ...(u.bite ? { bite: u.bite } : {}), ...(u.fighter ? { fighter: u.fighter } : {}) });
type FightFields = { fightWith?: string; fightBoost?: FightBoost; bite?: true; fighter?: FightBoost & { bite?: true } };

export interface Pool { objects: ObjectId[]; players: PlayerId[] }

/** How good it is to aim `want` at an object. Positive = good for the bot. */
export function objectScore(ctx: Ctx, want: Want, id: ObjectId): number {
  const o = ctx.view.objects[id];
  if (!o) return -1;
  const mine = controller(ctx, id) === ctx.me;
  if (want.onlyIf && o.zone === 'battlefield' && !matches(ctx, id, want.onlyIf)) return 0; // Fatal Push at a mana value 4 creature: nothing happens to it
  if (o.zone === 'stack') {
    if (want.kind === 'counter' && !counterable(ctx, id)) return -1; // CR 101.2: it stays on the stack, the counterspell is wasted
    if (want.kind === 'copySpell') return copyGain(ctx, id);
    const v = stackThreat(ctx, id);
    return mine ? -v : (want.polarity === 'harm' ? v : -v);
  }
  // a card in a graveyard that the effect exiles or moves away (Scavenging Ooze): worth what its owner can still do with it
  if (want.polarity === 'harm' && want.cast === undefined && o.zone === 'graveyard') { const w = graveyardWorth(ctx, id); return o.owner === ctx.me ? -w : w; }
  // a card the bot casts as the effect resolves (Conduit of Worlds, Memory Plunder): worth the card whoever owns it, nothing when the bot can't pay for it
  if (want.cast !== undefined && o.zone !== 'battlefield') return want.cast === 'paid' && !castPayable(ctx, id) ? -1 : (ctx.chars(id) ? cardValue(ctx.chars(id)!) : 1);
  if (o.zone !== 'battlefield') {
    // A card in a graveyard (or exile): getting one of the bot's own back is good, as is one put onto the battlefield under the bot's control whoever owns it
    // (Reanimate, Necromancy; CR 110.2a); hurting an opponent's graveyard is worth a little.
    const c = ctx.chars(id);
    const v = c ? cardValue(c) : 1;
    // a second copy of a legendary permanent the bot controls would go straight back to the graveyard (CR 704.5j)
    if (want.polarity === 'help' && want.kind === 'reanimate' && (o.owner === ctx.me || want.yours) && legendCopy(ctx, id)) return -1;
    // back in hand, it can't be put to use while the copy stays (Raise Dead on a second Griselbrand): worth a little, as a card to discard
    if (want.polarity === 'help' && want.kind === 'return' && o.owner === ctx.me && legendCopy(ctx, id)) return 0.5;
    if (want.polarity === 'help') return o.owner === ctx.me || want.yours ? v + (o.owner === ctx.me && want.kind === 'return' && c ? returnNeed(ctx, c) : 0) : -v;
    return o.owner === ctx.me ? -0.5 : 0.5;
  }
  if (want.kind === 'tap' && want.orUntap && o.tapped) {
    // "you may tap or untap target permanent" (Merrow Reejerey; CR 701.26a): a tapped permanent can only be untapped. The bot's own one is worth untapping
    // (a land or mana creature is mana again, a creature can block); an opponent's one would only be untapped for them, so it is no target
    if (mine) return loopUntap(ctx, id) ? LOOP_UNTAP : ownUntapGain(ctx, id);
    return -0.5;
  }
  // the copy of Zealous Conscripts takes the bot's own tapped Kiki-Jiki, Mirror Breaker to untap it: another pass of the loop, worth more than any one
  // permanent it could take from an opponent for the turn (combos.ts#loopUntap)
  if (want.kind === 'steal' && want.orUntap && mine && o.tapped && loopUntap(ctx, id)) return LOOP_UNTAP + 100;
  if ((want.kind === 'grant' || want.kind === 'pump') && want.keywords?.includes('lifelink') && loopLifelinkTarget(ctx, id)) return LOOP_UNTAP; // starts the bot's counter loop (combos.ts)
  if (want.keywords?.includes('blink')) return blinkScore(ctx, id, want.keywords.includes('blink:owner'), want.keywords.includes('blink:delayed'));
  if (want.kind === 'copyToken') return copyTokenGain(ctx, id, want.amount);
  // an opponent's Aura that holds down the bot's creature: removing it frees that creature
  const v = value(ctx, id) + (!mine && ['destroy', 'exile', 'bounce', 'sacrifice'].includes(want.kind) ? freedBy(ctx, id) + workingFor(ctx, id) + lockedBy(ctx, id) : 0);
  // the bot's own creature an opponent borrowed until end of turn: destroying it loses the bot that creature for good (CR 514.2, 400.3), worth it only to
  // survive the attack
  if (want.polarity === 'harm' && !mine && ['destroy', 'exile', 'damage', 'debuff', 'sacrifice'].includes(want.kind) && loanedAway(ctx, id)) {
    const hit = attackOnMe(ctx, stackBoosts(ctx), false);
    if (!(hit && lethalTo(ctx, ctx.me, hit))) return -Math.max(0.2, harmEffect(ctx, want, id, v)); // unless its attack would end the game
  }
  // an opponent's helpful Aura on the bot's own creature (their Rancor on the bot's Llanowar Elves): removing it only takes the bonus from the bot
  if (want.polarity === 'harm' && !mine && ['destroy', 'exile', 'bounce', 'sacrifice'].includes(want.kind)) {
    const helps = helpingMe(ctx, id);
    if (helps > 0) return -Math.max(0.2, helps);
  }
  if (want.polarity === 'harm') {
    // the bot's own card that an opponent's spell on top of the stack is about to destroy or exile: back in hand, that spell loses its target (CR 608.2b);
    // a token would cease to exist anyway (CR 111.7)
    if (mine && want.kind === 'bounce' && o.kind !== 'token' && takenByTop(ctx, id)) return Math.max(1, v * 0.8);
    const effect = harmEffect(ctx, want, id, !mine && harmlessBlocker(ctx, id) ? v * 0.1 : v);
    // damage to a creature with a "whenever this is dealt damage" trigger: worth that trigger to its controller (pinging the bot's own Ripjaw Raptor draws)
    const triggers = damageTriggers(ctx, want, id);
    if (triggers > 0) return mine ? triggers - Math.max(0.2, want.kind === 'fight' ? ownFightLoss(ctx, want, id, v) : effect) : effect - triggers - (want.gives ?? 0);
    // what the opponent gets back (Beast Within's 3/3, Assassin's Trophy's basic land) is taken off what removing their permanent gains; half of it for a
    // planeswalker, which would keep using a loyalty ability every turn it stays (CR 606.3)
    // ... and token copies of the target itself (Saw in Half's two half-size copies, each with all of its abilities): worth most of the target each
    const back = (want.gives ?? 0) * (ctx.chars(id)?.types.includes('Planeswalker') ? 0.5 : 1) + (want.copiesBack ?? 0) * 0.6 * v;
    // the bot's own spare land traded for what its controller gets back (Terastodon's 3/3 Elephant): with lands enough left for every card in its hand
    if (mine && back > effect && want.spec?.min === 0 && spareLand(ctx, id)) return back - effect;
    return mine ? -Math.max(0.2, effect) : effect - back;
  }
  const gain = helpEffect(ctx, want, id, v);
  return mine ? gain : -Math.max(0.5, gain);
}

/**
 * What a copy of the spell `id` gives the bot ("Copy target instant or sorcery spell. You may choose new targets for the copy.", Twincast, Reverberate;
 * CR 707.10, 707.10c). The copy keeps the spell's targets (answers.ts#retargetCopy), so of the bot's own spell it adds the damage to the opponents again
 * (LETHAL when the two together kill one, CR 704.5a) and what it does without targets; a copy of an opponent's spell is worth something only when that
 * spell has no targets and does only what helps its controller (draw, tokens, life), now the bot. A target creature is left to the spell itself: a second
 * hit on it is wasted. The bot's own triggered or activated ability (Strionic Resonator, Lithoform Engine) is weighed the same way: a draw or token trigger, or
 * damage to an opponent, again. Nothing (-1) for a permanent spell, text the bot does not read, or a sweep or a sacrifice the copy would repeat.
 */
function copyGain(ctx: Ctx, id: ObjectId): number {
  const o = ctx.view.objects[id];
  const c = ctx.chars(id);
  // the bot's own triggered or activated ability (Strionic Resonator, Lithoform Engine; CR 707.10): weighed as the bot's own spell is, below
  const ownAbility = o?.stack !== undefined && o.stack.kind !== 'spell' && controller(ctx, id) === ctx.me;
  if (!ownAbility && (o?.stack?.kind !== 'spell' || !c || !c.types.every((t) => t === 'Instant' || t === 'Sorcery' || t === 'Kindred'))) return -1;
  const s = stackSummary(ctx, id);
  if (s.manual || s.other > 0 || s.sweeps.length > 0 || s.losses.length > 0) return -1;
  const mine = controller(ctx, id) === ctx.me;
  if (!mine && s.uses.length > 0 && s.uses.every((u) => u.kind === 'counter')) return theirCounterBack(ctx, id, s);
  if (!mine && s.uses.length > 0) return theirBurnBack(ctx, id, s);
  let v = (safeToDraw(ctx, s.draws * 2) ? s.draws * 1.5 : -5) + s.tokens + s.tokenPower * 0.3 + s.lifeGain * 0.2;
  const toOpp = new Map<string, number>(ctx.opps.map((p) => [p, 0]));
  for (const u of s.uses) {
    for (const t of chosenTargets(ctx, id, u.spec.id)) {
      if (t.kind === 'player' && toOpp.has(t.id) && (u.kind === 'damage' || u.kind === 'loseLife')) toOpp.set(t.id, toOpp.get(t.id)! + u.amount);
    }
  }
  for (const [p, n] of toOpp) {
    const once = n + s.oppDamage;
    if (once <= 0) continue;
    if (once < life(ctx, p) && once * 2 >= life(ctx, p) && !multi(ctx)) return LETHAL;
    v += once * 0.6;
  }
  return v > 0 ? v : -1;
}

/** What a copy of the spell or ability `id` on the stack gives the bot (`copyGain`): above 0 when a copy is worth making. */
export const copyWorth = (ctx: Ctx, id: ObjectId): number => copyGain(ctx, id);

/**
 * A copy of an opponent's spell whose only effect on its targets is damage (Lightning Bolt aimed at the bot): the bot gives the copy new targets
 * (answers.ts#retargetCopy, CR 707.10c), so it deals that damage to an opponent: LETHAL when that kills one (CR 704.5a), else nothing (-1: a card spent
 * on a little damage to a healthy opponent, which the copy card does better on the bot's own spell). Each target place needs a legal opponent target for
 * the copy (an opponent without hexproof or protection, CR 115.1).
 */
function theirBurnBack(ctx: Ctx, id: ObjectId, s: ReturnType<typeof stackSummary>): number {
  if (!s.uses.every((u) => u.kind === 'damage' && u.amount > 0) || s.draws > 0 || s.tokens > 0 || s.oppDamage > 0) return -1;
  const legal = (p: PlayerId): boolean => s.uses.every((u) => { try { return targetOptions(ctx.state, u.spec, ctx.me, id, id).players.includes(p); } catch { return false; } });
  const amount = s.uses.reduce((n, u) => n + u.amount, 0);
  return !multi(ctx) && ctx.opps.some((p) => legal(p) && amount >= life(ctx, p)) ? LETHAL : -1;
}

/**
 * A copy of an opponent's counterspell aimed at the bot's own spell (Twincast or Reverberate on a Counterspell; CR 707.10c): the bot gives the copy a
 * new target, the counterspell itself (answers.ts#retargetCopy), and the copy resolves first and counters it (CR 405.5, 701.6a), so the bot's spell is
 * saved: worth what that spell is worth to the bot. Nothing (-1) for a spell worth less than a counterspell's bar (Opt), when the counterspell can't be countered, when it is aimed at nothing of the bot's,
 * or when it has an "unless its controller pays" price (the copy's price would be the opponent's to pay).
 */
function theirCounterBack(ctx: Ctx, id: ObjectId, s: ReturnType<typeof stackSummary>): number {
  if (s.unlessPay !== undefined || s.draws > 0 || s.tokens > 0 || !counterable(ctx, id)) return -1;
  let v = 0;
  for (const u of s.uses) {
    for (const t of chosenTargets(ctx, id, u.spec.id)) {
      if (t.kind !== 'object' || t.id === id || controller(ctx, t.id) !== ctx.me || ctx.view.objects[t.id]?.zone !== 'stack') continue;
      const w = ownSpellWorth(ctx, t.id);
      if (w >= LETHAL) return LETHAL;
      v += w;
    }
  }
  return v >= COUNTER_BACK_WORTH ? v : -1;
}

/** The least a saved spell must be worth to spend a copy card on the counterspell aimed at it: the bar score.ts sets for casting a counterspell. */
const COUNTER_BACK_WORTH = 10;

/**
 * What token copies of the creature `id` give the bot (CR 707.2, 111.10; Rite of Replication): its value for each copy, whoever controls it. A legendary
 * permanent of the bot's own is worth nothing: the legend rule takes the copies at once (CR 704.5j); a noncreature permanent is worth little.
 */
function copyTokenGain(ctx: Ctx, id: ObjectId, copies: number): number {
  const c = ctx.chars(id);
  if (!c) return 0;
  if (c.supertypes.includes('Legendary') && controller(ctx, id) === ctx.me) return -1;
  if (!c.types.includes('Creature')) return 0.2;
  return Math.max(0.5, value(ctx, id)) * Math.max(1, copies);
}

/** Keywords that let a card be used again from its owner's graveyard (CR 702.34a flashback, 702.138a escape, 702.133a jump-start, 702.81a retrace, 702.52a dredge, 702.146a disturb). */
const GRAVEYARD_KEYWORDS = new Set(['flashback', 'escape', 'jump-start', 'jumpStart', 'retrace', 'dredge', 'disturb', 'aftermath']);

/**
 * What a card in a graveyard is still worth to its owner, for an effect that exiles it or moves it away (Scavenging Ooze, Relic of Progenitus): a card its
 * owner can use from there (a keyword above, or an ability that works in the graveyard: unearth, embalm, scavenge, CR 113.6) is worth the card; a creature
 * card, which a reanimation spell can bring back, half of it; anything else little.
 */
export function graveyardWorth(ctx: Ctx, id: ObjectId): number {
  const c = ctx.chars(id);
  if (!c) return 0.5;
  const v = cardValue(c);
  const usable = c.abilities.some(({ def: a }) => (a.kind === 'keyword' && GRAVEYARD_KEYWORDS.has(a.keyword))
    || ((a as { zone?: readonly string[] }).zone ?? []).includes('graveyard'));
  if (usable) return Math.max(0.5, v);
  if (c.types.includes('Creature')) return Math.max(0.5, v * 0.5);
  return 0.5;
}

/**
 * The bot's basic land it can lose: three of its lands gone, it still has six and as many as the costliest card in its hand needs (CR 305.6); or the
 * opponents' creatures could kill it next turn, when what it gets back to block with matters more than mana.
 */
function spareLand(ctx: Ctx, id: ObjectId): boolean {
  const c = ctx.chars(id);
  if (!c || !c.types.includes('Land') || !c.supertypes.includes('Basic')) return false;
  if (ctx.opps.reduce((n, p) => n + boardPower(ctx, p), 0) >= life(ctx, ctx.me)) return true;
  const left = battlefield(ctx, ctx.me, 'Land').length - 3;
  return left >= 6 && hand(ctx, ctx.me).every((h) => (ctx.chars(h)?.manaValue ?? 0) <= left);
}

/** The card is legendary and the bot already controls a permanent of the same name: put onto the battlefield, the legend rule takes one at once (CR 704.5j). */
export function legendCopy(ctx: Ctx, id: ObjectId): boolean {
  const c = ctx.chars(id);
  return c !== null && c.supertypes.includes('Legendary') && battlefield(ctx, ctx.me).some((p) => p !== id && ctx.chars(p)?.name === c.name);
}

/**
 * What a card returned from the graveyard to the bot's hand (Regrowth, Eternal Witness; CR 400.7) is worth on top of its own value right now: a removal
 * spell while an opponent controls a creature it can deal with is worth that creature too (the best such creature's value).
 */
function returnNeed(ctx: Ctx, c: Chars): number {
  if (!c.types.includes('Instant') && !c.types.includes('Sorcery')) return 0;
  let best = 0;
  for (const { def: a } of c.abilities) {
    if (a.kind !== 'spell') continue;
    for (const u of summarize(programOf(a)).uses) {
      if (u.polarity !== 'harm' || !['destroy', 'exile', 'damage', 'bounce'].includes(u.kind)) continue;
      for (const p of ctx.opps) for (const id of battlefield(ctx, p, 'Creature')) {
        if (u.spec.kind === 'player' || !matchesFor(ctx, id, u.spec.filter, ctx.me)) continue;
        if (u.kind === 'damage' && pt(ctx, id).toughness > u.amount) continue;
        best = Math.max(best, value(ctx, id));
      }
    }
  }
  return best;
}

/** The mana cost of a card the bot would cast is payable with its mana, besides what the play being weighed already spends (CR 601.2g-h). */
function castPayable(ctx: Ctx, id: ObjectId): boolean {
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  if (!def) return false;
  const cost = (faceChars(def, 0).manaCost ?? []).filter((m) => m.kind !== 'variable');
  return payableThen(manaUnits(ctx), (ctx.spend?.cost ?? []).filter((m) => m.kind !== 'variable'), [], cost);
}

/**
 * An opponent's creature that can neither hurt the bot nor stop anything of it now: defender (it can't attack, CR 702.3b), no power, no ability but keywords
 * (Wall of Wood), while the bot has no creature it would block. Removing it gains little.
 */
function harmlessBlocker(ctx: Ctx, id: ObjectId): boolean {
  const c = ctx.chars(id);
  if (!c || !c.types.includes('Creature') || !kw(ctx, id, 'defender') || pt(ctx, id).power > 0) return false;
  if (c.abilities.some((a) => a.def.kind !== 'keyword')) return false;
  return battlefield(ctx, ctx.me, 'Creature').length === 0;
}

/**
 * How much a spell or ability on the stack matters (what countering it is worth, CR 701.6): a permanent spell by what it would be on the battlefield and its
 * cost; anything else by the bot's things it targets and the damage it aims at the bot. Damage or life loss that would bring the bot to 0 life loses the
 * game (CR 104.3b, 704.5a): that is a lethal threat, worth any counterspell.
 */
/** Every effect of the spell `id` is a help aimed at the bot's own objects or the bot itself, and it does nothing else (no draw, damage, token or sweep). */
function giftOnly(ctx: Ctx, id: ObjectId, s: ReturnType<typeof stackSummary>): boolean {
  if (s.uses.length === 0 || s.sweeps.length > 0 || s.losses.length > 0 || s.draws + s.eachDraws + s.tokens + s.oppDamage + s.lifeGain + s.other > 0 || s.addsMana) return false;
  return s.uses.every((u) => {
    const chosen = chosenTargets(ctx, id, u.spec.id);
    return u.polarity === 'help' && chosen.length > 0 && chosen.every((t) => (t.kind === 'player' ? t.id === ctx.me : controller(ctx, t.id) === ctx.me));
  });
}

export function stackThreat(ctx: Ctx, id: ObjectId): number {
  const o = ctx.view.objects[id];
  const c = ctx.chars(id);
  if (!o?.stack || !c) return 2;
  const theirs = controller(ctx, id) !== ctx.me;
  if (theirs && stackWins(ctx, id)) return LETHAL; // it wins the game for its controller as it resolves (CR 104.2a): Approach of the Second Sun cast again, Coalition Victory
  if (theirs && stackCompletesLoop(ctx, id)) return LETHAL; // the second card of a loop that wins or makes endless mana (combos.ts): Exquisite Blood with Sanguine Bond in play
  if (o.stack.kind === 'spell' && c.types.some((t) => t !== 'Instant' && t !== 'Sorcery' && t !== 'Kindred')) return cardValue(c) + c.manaValue * 1.5 + (theirs ? permanentHarm(ctx, id) : 0);
  let v = 1.5 + c.manaValue;
  const s = stackSummary(ctx, id);
  // an opponent's spell whose only effect helps the bot's own things (Giant Growth on the bot's creature): nothing to counter (CR 115.1)
  if (theirs && giftOnly(ctx, id, s)) return 0;
  for (const ts of o.stack.targets) {
    for (const t of ts) {
      if (t.kind === 'object' && controller(ctx, t.id) === ctx.me && ctx.view.objects[t.id]?.zone === 'battlefield') v += value(ctx, t.id);
      // a counterspell (or any spell) aimed at the bot's own spell on the stack: what that spell is worth to the bot (CR 115.1, 701.6a)
      if (theirs && t.kind === 'object' && t.id !== id && controller(ctx, t.id) === ctx.me && ctx.view.objects[t.id]?.zone === 'stack') {
        const mine = ownSpellWorth(ctx, t.id);
        if (mine >= LETHAL) return LETHAL;
        v += mine;
      }
    }
  }
  if (theirs) {
    const swing = combatSwing(ctx, id, s);
    if (swing >= LETHAL) return LETHAL;
    v += swing;
    v += trickSwing(ctx, id); // a pump that turns a fight against the bot's creature
  }
  // Damage and life loss aimed at the bot, and "each opponent" damage from an opponent's object.
  let toMe = controller(ctx, id) !== ctx.me ? s.oppDamage : 0;
  for (const u of s.uses) {
    if (u.kind !== 'damage' && u.kind !== 'loseLife') continue;
    if (chosenTargets(ctx, id, u.spec.id).some((t) => t.kind === 'player' && t.id === ctx.me)) toMe += u.amount;
  }
  if (toMe > 0 && toMe >= life(ctx, ctx.me) && controller(ctx, id) !== ctx.me) return LETHAL;
  // a "destroy all" is a threat when it takes something of the bot's: a Wrath of God that kills only its caster's creatures is not worth a counterspell
  const wipes = s.sweeps.filter((w) => w.damage === Infinity);
  const caster = controller(ctx, id) ?? ctx.me;
  const wipesMine = wipes.length > 0 ? sweepsHitMine(ctx, wipes, caster) : s.sweepDamage === Infinity;
  // an opponent's sweep is worth to the bot what it takes from the bot less what it takes from its opponents, its filters read from its controller's side (own.ts#sweepsNet)
  const swept = theirs && s.sweeps.length > 0 ? -sweepsNet(ctx, s, caster) : 0;
  return v + toMe + s.draws * 2 + s.tokens * 2 + swept + (wipesMine ? 20 : 0);
}

/** Whether a spell or ability on the stack can be countered (CR 101.2, 701.6a): its "can't be countered" flag or a rule against it. */
export function counterable(ctx: Ctx, id: ObjectId): boolean {
  if (ctx.view.objects[id]?.stack?.flags?.includes('cantBeCountered')) return false;
  try { return hookpoints.canBeCountered(gameOf(ctx.state), id) === null; } catch { return true; }
}

/** What the bot's own spell on the stack is worth to it, the other way round from `stackThreat`: LETHAL when it would win the game (CR 104.3a). */
function ownSpellWorth(ctx: Ctx, id: ObjectId): number {
  const c = ctx.chars(id);
  const o = ctx.view.objects[id];
  if (!c || !o?.stack) return 2;
  if (o.stack.kind === 'spell' && c.types.some((t) => t !== 'Instant' && t !== 'Sorcery' && t !== 'Kindred')) return cardValue(c) + c.manaValue * 1.5;
  const s = stackSummary(ctx, id);
  let v = 1.5 + c.manaValue;
  const toOpp = new Map<string, number>(ctx.opps.map((p) => [p, s.oppDamage]));
  for (const u of s.uses) {
    for (const t of chosenTargets(ctx, id, u.spec.id)) {
      if (t.kind === 'player' && toOpp.has(t.id) && (u.kind === 'damage' || u.kind === 'loseLife')) toOpp.set(t.id, toOpp.get(t.id)! + u.amount);
      if (t.kind === 'object' && u.polarity === 'harm' && controller(ctx, t.id) !== ctx.me && ctx.view.objects[t.id]?.zone === 'battlefield') v += value(ctx, t.id);
    }
  }
  for (const [p, n] of toOpp) {
    if (n <= 0 || n < life(ctx, p)) continue;
    if (!multi(ctx)) return LETHAL;
    v += 50; // one opponent out of the game (CR 104.2a: the game goes on)
  }
  return v + [...toOpp.values()].reduce((a, n) => a + n * 0.6, 0);
}

/**
 * What an opponent's spell or ability does to the combat (CR 510.1): LETHAL when its pumps make their attack kill the bot (CR 704.5a), or when it
 * saves them from the bot's own lethal attack: it prevents the combat damage (Fog, CR 615), gains them the life, shrinks or removes the bot's
 * attackers. Also the value of their creature it saves from the bot's damage on the stack (a pump in response to Lightning Bolt).
 */
function combatSwing(ctx: Ctx, id: ObjectId, s: ReturnType<typeof stackSummary>): number {
  const mine = boostsOf(ctx, id);
  if (mine.size > 0) {
    const before = attackOnMe(ctx, stackBoosts(ctx, id), true);
    const after = attackOnMe(ctx, stackBoosts(ctx), true);
    if (before && after && !lethalTo(ctx, ctx.me, before) && lethalTo(ctx, ctx.me, after)) return multi(ctx) ? 50 : LETHAL;
  }
  let v = 0;
  // their creature that the bot's damage on the stack would kill, saved by this pump
  for (const [cid, b] of mine) {
    if (controller(ctx, cid) === ctx.me || b.toughness <= 0) continue;
    const dmg = damageFromMe(ctx, cid);
    if (dmg > 0 && dmg >= lethalDamage(ctx, cid) && dmg < lethalDamage(ctx, cid) + b.toughness) v += value(ctx, cid);
  }
  if (!isMyTurn(ctx) || !damageToCome(ctx) || step(ctx) === 'declareAttackers') return v;
  const who = controller(ctx, id);
  if (who === null) return v;
  const base = stackBoosts(ctx, id);
  const before = total(combatHits(ctx, who, base));
  if (!lethalTo(ctx, who, before)) return v;
  const win = multi(ctx) ? 50 : LETHAL; // one opponent out of several: the game goes on (CR 104.2a)
  if (rescueOf(programOf(stackAbility(ctx, id)))?.kind === 'all') return win;
  // the life it gains them or the damage it prevents, its shrinking and removal of the bot's attackers
  let gain = s.lifeGain;
  const gone = new Set<ObjectId>();
  for (const u of s.uses) {
    for (const t of chosenTargets(ctx, id, u.spec.id)) {
      if (t.kind === 'player' && t.id === who && (u.kind === 'gainLife' || u.kind === 'prevent')) gain += u.amount;
      if (t.kind === 'object' && controller(ctx, t.id) === ctx.me && ['destroy', 'exile', 'bounce', 'steal', 'sacrifice'].includes(u.kind)) gone.add(t.id);
    }
  }
  const after = total(combatHits(ctx, who, stackBoosts(ctx), gone));
  if (!lethalTo(ctx, who, { life: Math.max(0, after.life - gain), poison: after.poison })) return win;
  return v;
}

/** Damage the bot's own spells and abilities on the stack will deal to this object (CR 608.2). */
function damageFromMe(ctx: Ctx, id: ObjectId): number {
  let n = 0;
  for (const sid of ctx.view.zones.stack) {
    if (controller(ctx, sid) !== ctx.me) continue;
    for (const u of stackSummary(ctx, sid).uses) if (u.kind === 'damage' && chosenTargets(ctx, sid, u.spec.id).some((t) => t.kind === 'object' && t.id === id)) n += u.amount;
  }
  return n;
}

/**
 * The damage (and -N/-N) the untargeted sweeps on the stack will deal to this creature when they resolve ("Pyroclasm deals 2 damage to each creature",
 * CR 608.2), whoever controls them; Infinity when one destroys it. A choice among options is not read (CR 608.2d).
 */
function sweptDamage(ctx: Ctx, id: ObjectId): number {
  let n = 0;
  for (const sid of ctx.view.zones.stack) {
    const by = controller(ctx, sid);
    if (by === null) continue;
    for (const w of stackSummary(ctx, sid).sweeps) {
      if (w.choice !== undefined || !sweepReaches(ctx, id, w, by)) continue;
      if (w.kind === 'destroy' || w.kind === 'remove') return Infinity;
      if (w.kind === 'damage' || w.kind === 'shrink') n += w.damage;
    }
  }
  return n;
}

/**
 * What an opponent's permanent spell will do to the bot's permanents once it resolves (CR 303.4, 603.6a): an Aura it is aimed at (Pacifism), and
 * the best of the bot's permanents its enters trigger could take ("When this enters, exile target creature": Journey to Nowhere, Oblivion Ring).
 */
function permanentHarm(ctx: Ctx, id: ObjectId): number {
  const c = ctx.chars(id);
  const o = ctx.view.objects[id];
  const who = controller(ctx, id);
  if (!c || !o?.stack || who === null) return 0;
  const defs = c.abilities.map((a) => a.def);
  let v = 0;
  if (c.subtypes.includes('Aura') && auraPolarity(defs)?.polarity === 'harm') {
    for (const ts of o.stack.targets) for (const t of ts) if (t.kind === 'object' && controller(ctx, t.id) === ctx.me) v += value(ctx, t.id) * 0.8;
  }
  for (const a of defs) {
    if (a.kind !== 'triggered' || !a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.self === true)) continue;
    for (const u of summarize(a.effect).uses) {
      if (u.polarity !== 'harm' || !['destroy', 'exile', 'bounce', 'steal', 'restrict', 'sacrifice'].includes(u.kind) || u.spec.kind !== 'object') continue;
      const mine = battlefield(ctx, ctx.me).filter((x) => matchesFor(ctx, x, u.spec.filter, who) && canBeTargeted(ctx.chars(x)!, ctx.me, c, who));
      const best = Math.max(0, ...mine.map((x) => value(ctx, x)));
      v += (u.kind === 'bounce' ? best * 0.45 : best) * (multi(ctx) ? 0.5 : 1); // with several opponents it may take another player's
    }
  }
  return v;
}

/** The part of a creature's worth (value.ts) that its activated abilities make up: 1 for a mana ability, 0.8 for each other one. */
const activatedWorth = (ctx: Ctx, id: ObjectId): number => {
  const acts = (ctx.chars(id)?.abilities ?? []).filter((a) => a.def.kind === 'activated');
  return (acts.some((a) => a.def.kind === 'activated' && a.def.isMana === true) ? 1 : 0) + acts.filter((a) => a.def.kind === 'activated' && !a.def.isMana).length * 0.8;
};

/**
 * A small opponent's creature that does nothing more while it stays on the battlefield: power 1 or less, toughness 2 or less, no keyword but flying (while
 * the bot has 10 life or more), and nothing but
 * enters, dies or leaves triggers (already used, or wanting it to die: Thraben Inspector, Stitcher's Supplier, CR 603.6a, 603.10a) and mana abilities
 * (CR 605.1a; a mana creature only once its controller has five lands, while early mana still matters). Hard removal and Pacifism wait for better targets.
 */
function minorCreature(ctx: Ctx, id: ObjectId): boolean {
  const c = ctx.chars(id);
  const who = controller(ctx, id);
  if (!c || who === ctx.me || !c.types.includes('Creature')) return false;
  const { power, toughness } = pt(ctx, id);
  if (power > 1 || toughness > 2) return false;
  // a 1-power flier (Spyglass Siren, its Map already made) pecks for 1 at most: small while the bot has life to spare
  if (c.keywords.length > 0 && !(power <= 1 && c.keywords.every((k) => k.keyword.toLowerCase() === 'flying') && life(ctx, ctx.me) >= 10)) return false;
  let mana = false;
  for (const { def: a } of c.abilities) {
    if (a.kind === 'activated' && a.isMana) { mana = true; continue; }
    if (a.kind === 'keyword') continue; // checked above: flying only
    if (a.kind === 'triggered' && a.trigger.on.every((e) => e.ev === 'zoneChange' && e.subject?.self === true)) continue;
    return false;
  }
  return !mana || battlefield(ctx, who ?? ctx.opp).filter((x) => isType(ctx, x, 'Land')).length >= 5;
}

/**
 * Exiling a permanent and returning it at once (`blink`, intent.ts; CR 400.7): a save from what is on the stack (`saveGain`), its "when ~ enters"
 * abilities again (CR 603.6a), its -1/-1 counters and an opponent's Aura gone (CR 122.2, 303.4d); its +1/+1 counters and the bot's own Auras lost. A
 * token exiled is gone for good (CR 111.7): the bot's own a loss, an opponent's removed. `owner`: it returns under its owner's control (CR 110.2), so a
 * creature the bot took goes back and one taken from the bot comes home. An opponent's card that simply comes back is worth nothing to the bot.
 * `delayed`: it comes back only at the beginning of the next end step (Flickerwisp, CR 603.7a), so an opponent's creature taken before the bot's attack
 * is a blocker gone for that combat. The bot's own creature that could attack misses the attack either way (summoning sick when it comes back).
 */
export function blinkScore(ctx: Ctx, id: ObjectId, owner: boolean, delayed = false): number {
  const o = ctx.view.objects[id];
  if (!o) return -1;
  const v = value(ctx, id);
  const mine = controller(ctx, id) === ctx.me;
  if (o.kind === 'token') return mine ? -Math.max(1, v) : v;
  // the bot's own creature comes back summoning sick, or only at the end step (CR 302.6, 603.7a): it misses this turn's attack
  const away = mine || delayed ? awayForAttack(ctx, id, mine) : 0;
  if (!mine) {
    if (owner && o.owner === ctx.me) return v * 1.4;
    if (away > 0) return away;
    // an opponent's card comes back new (CR 400.7): its +1/+1 counters and its controller's Auras are gone, the bot's own Auras on it too (CR 122.2, 303.4d)
    let reset = (o.counters['+1/+1'] ?? 0) - (o.counters['-1/-1'] ?? 0);
    for (const a of ctx.view.zones.battlefield) {
      if (ctx.view.objects[a]?.attachedTo !== id || !isAura(ctx, a)) continue;
      reset += controller(ctx, a) === ctx.me ? -value(ctx, a) : value(ctx, a);
    }
    const held = delayed ? heldOverTheirTurn(ctx, id) : 0;
    return (held > 0 ? held : -0.5) - entersWorth(ctx, id) + reset;
  }
  if (owner && o.owner !== ctx.me) return -v;
  const save = saveGain(ctx, id, { power: 0, toughness: 0 }, ['blink']);
  let gain = entersWorth(ctx, id) + (o.counters['-1/-1'] ?? 0) - (o.counters['+1/+1'] ?? 0);
  for (const a of ctx.view.zones.battlefield) {
    if (ctx.view.objects[a]?.attachedTo !== id) continue;
    if (controller(ctx, a) === ctx.me) gain -= isAura(ctx, a) ? value(ctx, a) : 0.5;
    else gain += isAura(ctx, a) ? 2 : 0;
  }
  if (isType(ctx, id, 'Creature') && neutralized(ctx, id)) gain += v * 0.75;
  return save + gain - away;
}

/**
 * What a creature exiled until the next end step (Flickerwisp, CR 603.7a) changes in the bot's coming attack: before the bot's declare attackers step
 * on its own turn, or in the opponent's end step (it is then away through the bot's whole next turn), an opponent's untapped creature that could block
 * one of the bot's attackers is a blocker gone (about half its worth), and the bot's own creature that could attack this turn loses its attack.
 */
function awayForAttack(ctx: Ctx, id: ObjectId, mine: boolean): number {
  if (!isType(ctx, id, 'Creature')) return 0;
  const s = step(ctx);
  const beforeAttack = isMyTurn(ctx) ? ['upkeep', 'draw', 'main1', 'beginCombat'].includes(s) : s === 'end';
  if (!beforeAttack) return 0;
  if (mine) return isMyTurn(ctx) && canTapToAttack(ctx, id) ? pt(ctx, id).power * 0.5 : 0;
  if (isMyTurn(ctx) && ctx.view.objects[id]?.tapped) return 0;
  const attackers = creatures(ctx, ctx.me).filter((x) => (isMyTurn(ctx) ? canTapToAttack(ctx, x) : !kw(ctx, x, 'defender')) && pt(ctx, x).power > 0);
  return attackers.some((x) => couldBlock(ctx, id, x)) ? Math.max(1, value(ctx, id) * 0.5) : 0;
}

/**
 * A small extra for removing an opponent's creature on the bot's own turn before it attacks (CR 508.1): an untapped one that could block one of the
 * bot's attackers is a blocker gone; a tapped one stays tapped through the bot's combat (it untaps only in its controller's untap step, CR 502.3) and
 * blocks nothing (CR 509.1a). Between two otherwise equal creatures, the one that could block goes first.
 */
function blockerGone(ctx: Ctx, id: ObjectId): number {
  if (!isMyTurn(ctx) || controller(ctx, id) === ctx.me || !isType(ctx, id, 'Creature') || ctx.view.objects[id]?.tapped) return 0;
  if (!['upkeep', 'draw', 'main1', 'beginCombat'].includes(step(ctx))) return 0;
  return creatures(ctx, ctx.me).some((x) => canTapToAttack(ctx, x) && pt(ctx, x).power > 0 && couldBlock(ctx, id, x)) ? 0.25 : 0;
}

/**
 * An opponent's permanent exiled in the bot's own end step "until the beginning of the next end step" (Flickerwisp, CR 603.7a) stays away through that
 * opponent's whole next turn: a land is a land they can't tap for it, a creature one that can't attack or block in it.
 */
function heldOverTheirTurn(ctx: Ctx, id: ObjectId): number {
  if (!isMyTurn(ctx) || step(ctx) !== 'end') return 0;
  if (isType(ctx, id, 'Creature')) return Math.max(1, value(ctx, id) * 0.4);
  return isType(ctx, id, 'Land') ? 1 : 0.3;
}

/**
 * What a blink in a permanent's own "enters" trigger takes from the opponents (Flickerwisp's "exile another target permanent"), counted without
 * weighing the "enters" abilities of what it blinks (no loop): an opponent's token is gone for good (CR 111.7), an opponent's permanent held until the
 * next end step (CR 603.7a) is a blocker away for the coming attack or a land and creature away through their turn.
 */
function blinkTakes(ctx: Ctx, u: TargetUse, sourceId: ObjectId): number {
  if (controller(ctx, sourceId) !== ctx.me) return 0;
  const delayed = u.keywords?.includes('blink:delayed') === true;
  let best = 0;
  for (const o of estimatePool(ctx, u.spec, sourceId).objects) {
    if (controller(ctx, o) === ctx.me) continue;
    const gain = ctx.view.objects[o]?.kind === 'token' ? value(ctx, o) : delayed ? Math.max(awayForAttack(ctx, o, false), heldOverTheirTurn(ctx, o)) : 0;
    best = Math.max(best, gain);
  }
  return Math.min(10, best);
}

/** Aura is a subtype of Enchantment (CR 303.4), not a card type. */
const isAura = (ctx: Ctx, id: ObjectId): boolean => ctx.chars(id)?.subtypes.includes('Aura') ?? false;

/** What a permanent's own "when ~ enters" abilities would do for the bot now (CR 603.6a): their draws, tokens and life, and their best targets. */
function entersWorth(ctx: Ctx, id: ObjectId): number {
  let n = 0;
  for (const { def: a } of ctx.chars(id)?.abilities ?? []) {
    if (a.kind !== 'triggered' || !a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.self === true)) continue;
    const s = summarize(programOf(a));
    n += s.draws * 2 + s.tokens * 2 + s.lifeGain * 0.2;
    for (const u of s.uses) {
      if (u.keywords?.includes('blink')) { n += blinkTakes(ctx, u, id); continue; } // one blink does not count another's "enters" abilities (no loop)
      // a power-only cut ("gets -2/-0 until end of turn", Faerie Duelist) changes nothing outside combat (CR 510.1)
      if (u.kind === 'debuff' && u.polarity === 'harm' && u.amount >= 0 && !['declareAttackers', 'declareBlockers'].includes(step(ctx))) continue;
      const pool = estimatePool(ctx, u.spec, id);
      // the permanent itself, back on the battlefield, is a legal target of its own trigger unless it says "another" (Flametongue Kavu, CR 115.1, 603.3d)
      if (u.spec.kind === 'object' && u.spec.filter?.other !== true && ctx.view.objects[id]?.zone === 'battlefield' && matches(ctx, id, u.spec.filter)) pool.objects.push(id);
      const min = qty(u.spec.min);
      if (pool.objects.length + pool.players.length < min) continue;
      const pick = chooseFrom(ctx, wantOf(u), pool, min, Math.max(min, u.spec.max === 'any' ? 99 : qty(u.spec.max)));
      if (pick.score > 0) n += Math.min(10, pick.score);
      else if (u.polarity === 'harm' && !u.optional) n += pick.score; // a forced harm to the bot's own thing (CR 603.3d)
    }
  }
  return n;
}

/**
 * What the "whenever this is dealt damage" triggers of creature `id` give its controller when `want` damages it (enrageGain): the damage itself, or, of a
 * fight, the other fighter's power (both fight the bot's own creature: the fighter's own trigger counts too). 0 for other effects.
 */
function damageTriggers(ctx: Ctx, want: Want, id: ObjectId): number {
  if (!isType(ctx, id, 'Creature')) return 0;
  if (want.kind === 'damage' && !want.bite) return enrageGain(ctx, id, want.amount * (want.perSource ? (eachObjects(ctx, want.perSource, ctx.me)?.length ?? 1) : 1));
  if (want.kind !== 'fight' || controller(ctx, id) !== ctx.me) return 0;
  const fighters = (fightersOf(ctx, want) ?? []).filter((f) => f !== id);
  if (fighters.length === 0) return 0;
  return Math.max(...fighters.map((f) => enrageGain(ctx, id, Math.max(0, pt(ctx, f).power)) + enrageGain(ctx, f, Math.max(0, pt(ctx, id).power))));
}

/** CR 701.14a: what the bot loses when its own creature `id` (worth `v`) fights its best fighter of `want`: either of the two that dies. */
function ownFightLoss(ctx: Ctx, want: Want, id: ObjectId, v: number): number {
  const fighters = (fightersOf(ctx, want) ?? []).filter((f) => f !== id);
  if (fighters.length === 0) return v;
  return Math.min(...fighters.map((f) => (killsWith(ctx, f, pt(ctx, f).power, id) ? deathLoss(ctx, id, v) : 0) + (killsWith(ctx, id, pt(ctx, id).power, f) ? value(ctx, f) : 0)));
}

/** What hurting this permanent achieves (its value if it is gone, less if it only gets weaker). */
function harmEffect(ctx: Ctx, want: Want, id: ObjectId, v: number): number {
  // a shield counter takes the place of the next damage or destruction (CR 122.1c): that removal only removes the counter
  const shielded = (ctx.view.objects[id]?.counters['shield'] ?? 0) > 0 && (want.kind === 'damage' || want.kind === 'destroy');
  // a regeneration shield, or one its controller can make now with open mana, replaces destruction and lethal damage (CR 701.19a, 701.19c)
  const regenerating = (want.kind === 'damage' || want.kind === 'destroy') && want.cantRegen !== true && regenerates(ctx, id);
  // umbra armor (CR 702.89a) does the same: only the Aura is destroyed
  const indestructible = kw(ctx, id, 'indestructible') || shielded || regenerating || ((want.kind === 'damage' || want.kind === 'destroy') && umbraArmored(ctx, id));
  const creature = isType(ctx, id, 'Creature');
  if ((want.kind === 'destroy' || want.kind === 'exile' || want.kind === 'restrict') && minorCreature(ctx, id)) return v * 0.3;
  // what it becomes is a plain creature of the set size (CR 613.4b): only what it was worth over that is taken away
  if (want.kind === 'restrict' && creature && want.becomes) return Math.max(0.1, v - (1 + Math.max(0, want.becomes.power) * 1.5 + want.becomes.toughness));
  // a lord kept from attacking and blocking (Pacifism) still gives the others its bonus (CR 611.3a): that part of its worth is not taken away
  if (want.kind === 'restrict' && creature && !want.becomes) v = Math.max(0.1, v - lordWorth(ctx, id, (ctx.chars(id)?.abilities ?? []).map((a) => a.def)));
  if (want.kind === 'restrict' && creature && want.stops !== undefined) {
    const aura = auraHarm(ctx, want, id, v);
    if (aura !== null) return aura;
  }
  switch (want.kind) {
    case 'damage': {
      // "each creature you control deals 1 damage to it": once for each of them (CR 120.3)
      const amount = want.amount * (want.perSource ? (eachObjects(ctx, want.perSource, ctx.me)?.length ?? 1) : 1);
      if (isType(ctx, id, 'Planeswalker') && !creature) {
        const loyalty = ctx.view.objects[id]?.counters['loyalty'] ?? 0;
        return amount >= loyalty ? v + 1 : v * (amount / Math.max(1, loyalty)) * 0.7;
      }
      if (!creature) return 0.1;
      const bite = want.bite ? fightNet(ctx, want, id, v) : undefined;
      if (bite !== undefined) return bite > 0 ? v + 0.5 : 0.2;
      // a creature the bot's own damage already on the stack kills (a ripple copy cast while the first Surging Flame waits, CR 608.2): more is wasted
      if (!indestructible && damageFromMe(ctx, id) >= lethalDamage(ctx, id)) return 0.1;
      // a sweep waiting on the stack (Pyroclasm) resolves after this: a creature it kills anyway is not worth more, and its damage counts toward the kill
      const swept = indestructible ? 0 : sweptDamage(ctx, id);
      if (swept >= lethalDamage(ctx, id)) return 0.1;
      if (!indestructible && (amount + swept >= lethalDamage(ctx, id) || (want.deathtouch && amount > 0))) return deathLoss(ctx, id, v) + 0.5 + blockerGone(ctx, id);
      return 0.2;
    }
    // -N/-N kills an indestructible creature too once its toughness is 0 or less (CR 704.5f, 702.12b): only its marked damage doesn't count then
    case 'debuff': {
      if (creature && -want.amount >= (indestructible ? pt(ctx, id).toughness : lethalDamage(ctx, id))) return deathLoss(ctx, id, v) + 0.5 + blockerGone(ctx, id);
      // a -1/-1 that kills nothing matters only to a creature in combat (Tragic Slip without morbid); out of combat it is a card for nothing, as non-lethal damage is
      const fighting = ctx.view.combat?.attackers.some((a) => a.id === id) || ctx.view.combat?.blockers.some((b) => b.id === id);
      return fighting ? v * 0.25 : 0.2;
    }
    case 'destroy': case 'sacrifice': return indestructible ? 0.1 : want.kind === 'destroy' && isType(ctx, id, 'Land') && !creature ? landKillWorth(ctx, id) * (replacedLand(want) ? 0.3 : 1) : deathLoss(ctx, id, v) + (want.kind === 'destroy' ? blockerGone(ctx, id) : 0);
    // a creature borrowed until end of turn that can't attack (defender, CR 702.3b) does nothing for the bot but what a sacrifice outlet makes of it (CR 514.2)
    case 'steal': if (want.brief && creature && neverAttacks(ctx, id) && !sacrificeOutlet(ctx)) return 0.1; return v * 1.4;
    case 'exile': return creature ? Math.max(0.3, v * 1.05 - leftBehind(ctx, id, false)) : v * 1.05 + blockerGone(ctx, id);
    case 'bounce': return ctx.view.objects[id]?.kind === 'token' ? v : bounceEffect(ctx, id, v);
    case 'restrict': {
      if (!creature) return v * 0.3;
      // "can't block" on a tapped creature on the bot's turn: it can't block anyway (CR 509.1a), and it doesn't untap before combat
      if (want.stops?.length && want.stops.every((a) => a === 'block') && ctx.view.objects[id]?.tapped && isMyTurn(ctx)) return 0.05;
      // "can't attack or block" (Pacifism) leaves a creature's activated abilities working, its mana ability (CR 605.1a) or "{T}: deal 1 damage to any
      // target" (Prodigal Pyromancer, CR 602.1): that part of its worth is not taken away
      const kept = v - (want.stopsAbilities ? (want.keepsMana ? manaWorth(ctx, id) : 0) : activatedWorth(ctx, id));
      // an Aura that keeps a creature from attacking takes nothing from one that never attacks (a wall): only what else it stops (blocking) counts
      if (want.stops?.includes('attack') && neverAttacks(ctx, id)) return want.stops.some((a) => a !== 'attack') ? kept * 0.4 : 0.1;
      return kept * 0.8;
    }
    // a tapped creature that doesn't untap in its controller's next untap step can't attack that turn (CR 502.3, 508.1a): worth it, tapped already or not
    case 'tap': return creature && (want.holds || !ctx.view.objects[id]?.tapped) ? v * (want.holds ? 0.4 : 0.3) : 0.05;
    case 'counters': return creature && want.amount >= lethalDamage(ctx, id) ? v : v * 0.3;
    case 'fight': {
      if (!creature) return 0.1;
      const net = fightNet(ctx, want, id, v);
      return net === undefined ? v * 0.6 : net > 0 ? net + 0.5 : net;
    }
    // removing counters does nothing to a permanent that has none (CR 122.8, 608.2b)
    case 'removeCounters': return removeHarm(ctx, want, id, v);
    default: return v * 0.5;
  }
}

/**
 * A land destroyed by a spell that can hit any permanent and gives its controller a basic land back (Assassin's Trophy, CR 701.8, 701.23): they lose
 * little, often a tapped land for an untapped one. A land-only killer (Ghost Quarter, Field of Ruin) is still traded for a utility land.
 */
function replacedLand(want: Want): boolean {
  return want.landBack === true && !(want.spec?.kind === 'object' && want.spec.filter?.types?.length === 1 && want.spec.filter.types[0] === 'Land');
}

/**
 * A harmful Aura on a creature (CR 303.4): -N/-N that brings its toughness to 0 removes it (CR 704.5f, indestructible or not; Dead Weight), a smaller
 * -N/-N only shrinks it; "can't attack or block" leaves its {T} abilities working (CR 602.5: Pacifism on a pinger or a mana creature), while one that
 * also stops activated abilities, or keeps it tapped, shuts them off too (Arrest, Claustrophobia). Null: the usual reading.
 */
function auraHarm(ctx: Ctx, want: Want, id: ObjectId, v: number): number | null {
  const stops = want.stops ?? [];
  if (want.amount < 0 && -want.amount >= pt(ctx, id).toughness) return v + 0.5;
  if (want.amount < 0 && stops.length === 0) return v * 0.3;
  const taps = tapWorth(ctx, id);
  if (taps === 0) return null;
  // a mana ability still works under "unless they're mana abilities" (Bound in Gold, CR 605.1a): only the other {T} abilities are stopped
  if (stops.includes('activate') && want.keepsMana) { const off = taps - tapManaWorth(ctx, id); return off > 0 ? (v - tapManaWorth(ctx, id)) * 0.8 + off * 0.8 : Math.max(0.1, (v - taps) * 0.8); }
  if (stops.includes('activate') || stops.includes('untapDuringUntapStep')) return v * 0.8 + taps * 0.8;
  if (stops.includes('attack') && neverAttacks(ctx, id)) return null; // a wall: the usual reading weighs only what else it stops
  return stops.includes('attack') ? Math.max(0.1, (v - taps) * 0.8) : null;
}

/** The part of `tapWorth` that its {T} mana abilities make up (CR 605.1a). */
function tapManaWorth(ctx: Ctx, id: ObjectId): number {
  return (ctx.chars(id)?.abilities ?? []).filter(({ def: a }) => a.kind === 'activated' && a.cost.tap && a.isMana).length * 1.5;
}

/** The part of a creature's worth (value.ts) that its mana abilities make up (CR 605.1a). */
const manaWorth = (ctx: Ctx, id: ObjectId): number => ((ctx.chars(id)?.abilities ?? []).some((a) => a.def.kind === 'activated' && a.def.isMana) ? 1 : 0);

/** What a creature's {T} abilities are worth on their own, whether or not it attacks or blocks (CR 602.1, 605.1a). */
function tapWorth(ctx: Ctx, id: ObjectId): number {
  let n = 0;
  for (const { def: a } of ctx.chars(id)?.abilities ?? []) if (a.kind === 'activated' && a.cost.tap) n += a.isMana ? 1.5 : 2;
  return n;
}

/**
 * What taking counters off an opponent's permanent achieves (CR 122.8): a planeswalker left with no loyalty is put into the graveyard (CR 704.5i) and a
 * creature left with 0 toughness dies (CR 704.5f), so either is worth the whole permanent; losing +1/+1 counters weakens it; taking off its -1/-1, stun
 * or other harmful counters only helps its controller.
 */
function removeHarm(ctx: Ctx, want: Want, id: ObjectId, v: number): number {
  const counters = ctx.view.objects[id]?.counters ?? {};
  const kind = want.counterKind ?? 'any';
  const taken = (k: string): number => (kind === 'any' || kind === k ? Math.min(counters[k] ?? 0, want.amount) : 0);
  const loyalty = counters['loyalty'] ?? 0;
  if (isType(ctx, id, 'Planeswalker') && loyalty > 0 && taken('loyalty') >= loyalty) return v + 1;
  const plus = taken('+1/+1');
  const minus = taken('-1/-1');
  if (isType(ctx, id, 'Creature') && plus > 0 && pt(ctx, id).toughness - plus + minus <= 0) return v + 0.5;
  const good = Object.keys(counters).filter((k) => !['-1/-1', 'stun', 'poison'].includes(k)).reduce((n, k) => n + taken(k), 0);
  if (good <= minus) return 0;
  return v * 0.3 + plus; // each +1/+1 counter taken off is a point of power and toughness gone for good
}

/** Damage that destroys `dst` from a creature with power `power` (CR 704.5g, 704.5h, 702.2b, 702.12b); false when none does. */
function killsWith(ctx: Ctx, src: ObjectId, power: number, dst: ObjectId, toughnessBoost = 0): boolean {
  if (power <= 0 || kw(ctx, dst, 'indestructible')) return false;
  return kw(ctx, src, 'deathtouch') || power >= pt(ctx, dst).toughness + toughnessBoost - (ctx.view.objects[dst]?.damage ?? 0);
}

/**
 * CR 701.14a: each fighter deals damage equal to its power to the other at once (no first strike in a fight). The bot's creature that would fight the
 * opponent's creature `foe` (worth `v`): the one already chosen for the spell on the stack, the source itself ("it fights"), or, before the cast, the best
 * of the bot's creatures. What it kills less what it loses; undefined when the bot's fighter can't be told (the old estimate is kept).
 */
function fightNet(ctx: Ctx, want: Want, foe: ObjectId, v: number): number | undefined {
  const fighters = fightersOf(ctx, want);
  if (fighters === undefined || fighters.length === 0) return undefined;
  return Math.max(...fighters.map((mine) => duel(ctx, mine, foe, want.fightBoost, want.bite === true, v)));
}

/**
 * The bot's creatures that could be the other fighter of `want` (CR 701.14a): the one already chosen for its spell or ability on the stack, the source
 * itself ("it fights", on the stack or while its activation is scored, `Ctx.activating`), or the bot's creatures; undefined when it can't be told.
 */
function fightersOf(ctx: Ctx, want: Want): ObjectId[] | undefined {
  if (want.fightWith === undefined) return undefined;
  const top = stackTop(ctx);
  const mineOnTop = top !== null && controller(ctx, top) === ctx.me;
  if (want.fightWith === 'self') {
    const src = mineOnTop ? ctx.view.objects[top!]?.stack?.sourceId : ctx.activating;
    if (src === undefined || ctx.view.objects[src]?.zone !== 'battlefield') return undefined;
    return [src];
  }
  const chosen = mineOnTop ? chosenTargets(ctx, top!, want.fightWith).flatMap((t) => (t.kind === 'object' && ctx.view.objects[t.id] ? [t.id] : [])) : [];
  return chosen.length > 0 ? chosen : battlefield(ctx, ctx.me, 'Creature');
}

/**
 * CR 120.3, 603.2: what the controller of creature `id` gets from its "whenever this creature is dealt damage" triggers when it is dealt `amount`
 * (Ripjaw Raptor draws, Sun-Crowned Hunters deals 3 to an opponent, Boros Reckoner and Brash Taunter deal that much). They trigger even on lethal damage
 * (Boros Reckoner ruling). 0 for none, or for damage of 0 (CR 120.8).
 */
export function enrageGain(ctx: Ctx, id: ObjectId, amount: number): number {
  if (amount <= 0) return 0;
  const c = ctx.chars(id);
  if (!c) return 0;
  const opp = controller(ctx, id) === ctx.me ? ctx.opp : ctx.me;
  let n = 0;
  for (const { def: a } of c.abilities) {
    if (a.kind !== 'triggered') continue;
    const self = a.trigger.on.some((e) => { const r = e as { ev?: string; recipient?: { object?: { self?: boolean } }; source?: unknown; combat?: boolean }; return r.ev === 'damage' && r.recipient?.object?.self === true && r.source === undefined && r.combat === undefined; });
    if (!self) continue;
    for (const st of a.effect.steps as readonly { op?: string; amount?: unknown; count?: unknown; who?: { ref?: string } }[]) {
      const n0 = (q: unknown): number => (typeof q === 'number' ? q : (q as { q?: string } | undefined)?.q === 'eventAmount' ? amount : 1);
      const yours = st.who === undefined || st.who.ref === 'you';
      if (st.op === 'damage') n += opp !== undefined && n0(st.amount) >= life(ctx, opp) ? LETHAL : n0(st.amount) * 0.6;
      else if (st.op === 'draw' && yours) n += 2 * n0(st.count);
      else if (st.op === 'createToken' && yours) n += 1.5 * n0(st.count);
      else if (st.op === 'may') n += 1; // Ranging Raptors' land search: a gain its controller may take
      // a cost to its own controller (Jagged Poppet's discard); "that source's controller sacrifices" (Phyrexian Obliterator) hurts the damager
      else if ((st.op === 'discard' || st.op === 'loseLife') && yours) n -= 1.5 * n0(st.count ?? st.amount);
      else if (st.op === 'sacrificeChoice') n -= 1.5 * n0(st.count);
    }
  }
  return n;
}

/**
 * What a pump (`boost` on the bot's creature `id`) cast now in the bot's main phase sets up: the best fight or bite a spell still in its hand then wins
 * (Giant Growth, then Prey Upon; CR 701.14a), when its mana pays for both (by mana value) and none of its creatures wins that fight without the pump.
 * 0 when there is none, the stack is not empty, or the fight spell's own boost depends on power (FightBoost.ifPower).
 */
export function fightSetupGain(ctx: Ctx, id: ObjectId, boost: { power: number; toughness: number }): number {
  if (!isMyTurn(ctx) || stackTop(ctx) !== null || !isType(ctx, id, 'Creature') || controller(ctx, id) !== ctx.me) return 0;
  const mv = (c: ObjectId | undefined): number => (c === undefined ? 0 : ctx.chars(c)?.manaValue ?? Infinity);
  const left = availableMana(ctx, ctx.me) - mv(ctx.casting);
  const foes = ctx.view.zones.battlefield.filter((f) => controller(ctx, f) !== ctx.me && isType(ctx, f, 'Creature') && !ctx.view.objects[f]?.phasedOut);
  let best = 0;
  for (const h of hand(ctx, ctx.me)) {
    if (h === ctx.casting || mv(h) > left || !ctx.chars(h)?.types.some((t) => t === 'Sorcery' || t === 'Instant')) continue;
    const ab = spellAbilityOf(ctx.view.defs[ctx.view.objects[h]?.defId ?? ''], 0);
    if (!ab || ab.kind === 'manual') continue;
    const s = summarize(programOf(ab));
    for (const u of s.uses) {
      if (u.polarity !== 'harm' || u.fightWith === undefined || u.fightWith === 'self' || u.fightBoost?.ifPower !== undefined) continue;
      const fb = u.fightBoost ?? { power: 0, toughness: 0 };
      const bite = u.bite === true;
      const wins = (mine: ObjectId, b: FightBoost): number => Math.max(0, ...foes.map((f) => duel(ctx, mine, f, b, bite, value(ctx, f))));
      if (battlefield(ctx, ctx.me, 'Creature').some((m) => wins(m, fb) > 0)) continue; // the fight spell does it alone
      best = Math.max(best, wins(id, { power: fb.power + boost.power, toughness: fb.toughness + boost.toughness }));
    }
  }
  return best;
}

/** The boost `b` the bot's creature `mine` gets before the fight: none when it is only for a creature of another power (FightBoost.ifPower). */
const boostFor = (ctx: Ctx, mine: ObjectId, b: FightBoost | undefined): FightBoost => (b && (b.ifPower === undefined || pt(ctx, mine).power === b.ifPower) ? b : { power: 0, toughness: 0 });

/** CR 701.14a, 120.3: what the bot's `mine` (with boost `b`) kills of `foe` (worth `v`) less what it loses; a bite deals damage one way only. */
function duel(ctx: Ctx, mine: ObjectId, foe: ObjectId, b: FightBoost | undefined, bite: boolean, v: number): number {
  const boost = boostFor(ctx, mine, b);
  const power = pt(ctx, mine).power + boost.power;
  const kills = killsWith(ctx, mine, power, foe) ? v : 0;
  const hit = bite ? 0 : Math.max(0, pt(ctx, foe).power);
  // their creature's "whenever this is dealt damage" trigger works for them, the bot's own for the bot (Brash Taunter fighting, CR 603.2)
  const triggers = enrageGain(ctx, mine, hit) - enrageGain(ctx, foe, Math.max(0, power));
  return kills + triggers - (!bite && killsWith(ctx, foe, pt(ctx, foe).power, mine, boost.toughness) ? value(ctx, mine) : 0);
}

/** CR 701.14a: what the bot's creature `mine` gains by fighting (or biting, with boost `f`) the best creature the opponents control (`fightNet` from its side). */
function ownFightNet(ctx: Ctx, mine: ObjectId, f?: FightBoost & { bite?: true }): number | undefined {
  const foes = ctx.view.zones.battlefield.filter((id) => controller(ctx, id) !== ctx.me && isType(ctx, id, 'Creature') && !ctx.view.objects[id]?.phasedOut);
  if (foes.length === 0) return undefined;
  return Math.max(...foes.map((foe) => duel(ctx, mine, foe, f, f?.bite === true, value(ctx, foe))));
}

/**
 * What killing a creature takes from its controller when it comes back: persist with no -1/-1 counter returns it with one (CR 702.79a), undying with no
 * +1/+1 counter returns it with one (CR 702.93a). The kill is worth its value less what comes back; exile is not affected (it doesn't die, CR 700.4).
 */
export function deathLoss(ctx: Ctx, id: ObjectId, v: number): number {
  const c = ctx.chars(id);
  const o = ctx.view.objects[id];
  if (!c || !o || !c.types.includes('Creature')) return v;
  const { power, toughness } = pt(ctx, id);
  let back = 0;
  if (kw(ctx, id, 'persist') && (o.counters['-1/-1'] ?? 0) === 0 && toughness > 1) back = charsValue(c, power - 1, toughness - 1);
  else if (kw(ctx, id, 'undying') && (o.counters['+1/+1'] ?? 0) === 0) back = charsValue(c, power + 1, toughness + 1);
  back += leftBehind(ctx, id, true);
  return back > 0 ? Math.max(0.3, v - back) : v;
}

/**
 * The tokens a creature's own "when ~ dies" (`dies`) or "when ~ leaves the battlefield" trigger makes for its controller (Doomed Traveler's Spirit,
 * Thragtusk's Beast; CR 603.6c, 603.10a), as card points: what its controller keeps when it goes. A trigger with a condition is not counted.
 */
export function leftBehind(ctx: Ctx, id: ObjectId, dies: boolean): number {
  let n = 0;
  for (const { def: a } of ctx.chars(id)?.abilities ?? []) {
    if (a.kind !== 'triggered' || a.interveningIf !== undefined) continue;
    const leaves = a.trigger.on.some((e) => e.ev === 'zoneChange' && e.subject?.self === true && e.from === 'battlefield' && (e.to === undefined || (dies && e.to === 'graveyard')));
    if (!leaves) continue;
    for (const st of a.effect.steps) {
      if (st.op !== 'createToken' || ((st.who as { ref?: string } | undefined)?.ref ?? 'you') !== 'you' || typeof st.count !== 'number') continue;
      const t = st.token as { types?: string[]; power?: number; toughness?: number; keywords?: string[] } | undefined;
      const each = t?.types?.includes('Creature') && typeof t.power === 'number' && typeof t.toughness === 'number'
        ? 1 + t.power * 1.5 + t.toughness + (t.keywords ?? []).reduce((x, k) => x + keywordValue(k), 0) : 1;
      n += each * st.count;
    }
  }
  return n;
}

/**
 * Returning a nontoken permanent to its owner's hand (CR 400.7): the card comes back, so it costs its controller the time to cast it again, less when it
 * has an enters trigger they get to use again (Mulldrifter, Man-o'-War, CR 603.6a); their Auras on it go to the graveyard (CR 303.4c, 704.5m).
 */
function bounceEffect(ctx: Ctx, id: ObjectId, v: number): number {
  const c = ctx.chars(id);
  const replay = c?.abilities.some(({ def: a }) => a.kind === 'triggered' && a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.self === true)) === true;
  let r = v * (replay ? 0.2 : 0.45);
  const who = controller(ctx, id);
  for (const other of ctx.view.zones.battlefield) {
    if (ctx.view.objects[other]?.attachedTo === id && controller(ctx, other) === who && ctx.chars(other)?.subtypes.includes('Aura')) r += value(ctx, other) * 0.8;
  }
  return r;
}

/** What each Aura of the bot's already on a creature takes from putting another one there: one removal spell would take them all (CR 303.4d, 704.5m). */
const AURA_PILE = 2;
/** What an Aura gains on a creature the opponents can't target, where no targeted removal takes the creature and its Auras together. */
const AURA_SAFE = 2;

/** How many Auras the bot controls that are attached to this permanent. */
function ownAurasOn(ctx: Ctx, id: ObjectId): number {
  let n = 0;
  for (const a of ctx.view.zones.battlefield) {
    if (ctx.view.objects[a]?.attachedTo !== id || controller(ctx, a) !== ctx.me) continue;
    if (ctx.chars(a)?.subtypes.includes('Aura')) n++;
  }
  return n;
}

/**
 * What untapping this permanent achieves: nothing for an untapped one (CR 701.26a), something for a tapped one, except a permanent of the bot's at the end
 * of the turn before its own, which its untap step untaps anyway (CR 502.3, 513.1) unless an effect keeps it tapped then (exert, CR 701.43b). Two
 * "{T}: Untap another target permanent." creatures (Vizier of Tumbling Sands) would otherwise untap each other there without end.
 */
function untapGain(ctx: Ctx, id: ObjectId): number {
  if (!ctx.view.objects[id]?.tapped) return 0;
  if (loopUntap(ctx, id)) return LOOP_UNTAP;
  const beforeOwnUntap = !isMyTurn(ctx) && nextTurnIsMine(ctx) && (step(ctx) === 'end' || step(ctx) === 'cleanup');
  return beforeOwnUntap && controller(ctx, id) === ctx.me && untapPrevented(ctx.state, id, ctx.me) === null ? 0 : 1;
}

/**
 * Untapping the bot's own tapped permanent with a "tap or untap" choice: a mana source is mana again in the bot's main phase or while it holds a card in
 * hand (CR 106.1, 605.1a), a creature can block on the opponent's turn; nothing just before the bot's own untap step (`untapGain`).
 */
function ownUntapGain(ctx: Ctx, id: ObjectId): number {
  const base = untapGain(ctx, id);
  if (base <= 0) return 0;
  const manaSource = isType(ctx, id, 'Land') || (ctx.chars(id)?.abilities ?? []).some(({ def: a }) => a.kind === 'activated' && a.isMana === true && a.cost.tap === true);
  if (manaSource && hand(ctx, ctx.me).some((h) => !ctx.chars(h)?.types.includes('Land'))) return 1.5;
  if (isType(ctx, id, 'Creature') && !isMyTurn(ctx)) return 1 + value(ctx, id) * 0.1;
  // anything else gains nothing it needs now; a finished untap loop (Kiki-Jiki, Mirror Breaker with Pestermite, `loopUntap`) stops here
  return 0;
}

/** What untapping a piece of the bot's own untap loop is worth while the loop still has to run (more than tapping down an opponent's land). */
const LOOP_UNTAP = 8;

/** The mana an Equipment's equip ability costs (CR 702.6a): its activated ability that attaches the Equipment itself. */
function equipCost(ctx: Ctx, id: ObjectId): number {
  let best = 0;
  for (const { def } of ctx.chars(id)?.abilities ?? []) {
    if (def.kind !== 'activated' || !def.effect.steps.some((st) => st.op === 'attach' && (st.what as { ref?: string }).ref === 'self')) continue;
    best = Math.max(best, (def.cost.mana ?? []).reduce((n, m) => n + (m.kind === 'generic' ? m.amount ?? 0 : m.kind === 'variable' ? 0 : 1), 0));
  }
  return best;
}

/** What helping this permanent achieves: a pump matters in combat, an Aura or Equipment on a creature that can attack. */
function helpEffect(ctx: Ctx, want: Want, id: ObjectId, v: number): number {
  if (want.kind === 'removeCounters' && !Object.values(ctx.view.objects[id]?.counters ?? {}).some((n) => (n ?? 0) > 0)) return 0; // nothing to remove (CR 122.8)
  // the bot's creature of a fight or bite in the same spell (Savage Swipe, Primal Might, Rabid Bite): the one that wins it, with the spell's own boost
  if (want.fighter && isType(ctx, id, 'Creature')) { const net = ownFightNet(ctx, id, want.fighter); if (net !== undefined) return net > 0 ? 0.5 + net : net; }
  if (!isType(ctx, id, 'Creature')) {
    if (want.kind === 'untap') return untapGain(ctx, id);
    // "attach target Equipment you control to target creature you control" (Kor Outfitter): the free attach saves that Equipment's equip cost (CR 702.6a)
    if (want.kind === 'other' && controller(ctx, id) === ctx.me && ctx.chars(id)?.subtypes.includes('Equipment')) return 0.2 + equipCost(ctx, id) * (ctx.view.objects[id]?.attachedTo ? 0.1 : 1);
    return 0.2;
  }
  switch (want.kind) {
    case 'counters': return countersGain(ctx, id, want, v);
    case 'pump': case 'grant': {
      const boost = { power: want.power, toughness: want.amount };
      return Math.max(pumpGain(ctx, id, boost, want.keywords), want.kind === 'pump' ? fightSetupGain(ctx, id, boost) : 0);
    }
    case 'prevent': return Math.max(0.1, saveGain(ctx, id, { power: 0, toughness: want.amount }, [], true));
    case 'attach': {
      // a creature an opponent's Aura holds (Pacifism: can't attack or block) gets nothing from more
      if (neutralized(ctx, id)) return 0.2;
      // a creature sacrificed or exiled at the end step (Ball Lightning, CR 603.7, 513.1a) takes an Aura to the graveyard with it (CR 704.5m): a lasting bonus
      // goes on a creature that stays
      if (leavesAtEndStep(ctx, id)) return 0.25;
      // power on a creature that never attacks (a wall, a Pacified creature) is wasted: an Aura or Equipment that adds power goes on one that attacks
      const g = want.attaches;
      if ((want.power > 0 || (g?.power ?? 0) > 0) && neverAttacks(ctx, id)) return 0.3 + v * 0.05;
      // a toughness cut that kills the creature (CR 704.5f): only for the cards its death draws (Skullclamp), for a creature worth less than them
      if (g && g.toughness < 0 && pt(ctx, id).toughness + g.toughness <= 0) return g.diesDraw ? Math.max(0.1, 12 - v * 0.6) : -1;
      // before combat on its own turn, the creature that can attack now (CR 302.6, 508.1a); a defender never attacks (CR 702.3b);
      // granted haste lets an untapped summoning-sick creature attack this turn (CR 702.10b)
      const attacks = !kw(ctx, id, 'defender') && (canTapToAttack(ctx, id) || (g?.haste === true && !ctx.view.objects[id]?.tapped));
      const beforeCombat = isMyTurn(ctx) && step(ctx) === 'main1';
      // added power counts most on a creature no untapped creature of an opponent can block (a flier past ground creatures, CR 702.9b)
      const evades = want.power > 0 && !kw(ctx, id, 'defender') && ctx.opps.some((p) => battlefield(ctx, p).some((b) => isType(ctx, b, 'Creature') && !ctx.view.objects[b]?.tapped))
        && ctx.opps.every((p) => battlefield(ctx, p).every((b) => !isType(ctx, b, 'Creature') || ctx.view.objects[b]?.tapped || !couldBlock(ctx, b, id)));
      // one that none of the opponent's untapped creatures could block connects, and with it the Equipment's "deals combat damage to a player" trigger
      const foes = ctx.opps.flatMap((p) => creatures(ctx, p)).filter((b) => !ctx.view.objects[b]?.tapped);
      const through = attacks && beforeCombat && foes.length > 0 && !foes.some((b) => couldBlock(ctx, b, id));
      // an Aura on a creature no opponent's spell or ability can target (hexproof, CR 702.11b) can't be taken with it by one removal spell (CR 704.5m)
      const safe = g?.aura === true && ctx.opps.length > 0 && ctx.opps.every((p) => !canBeTargeted(ctx.chars(id)!, ctx.me, null, p));
      const gain = 1 + v * 0.3 + (attacks ? (beforeCombat ? 4 : 1) : 0) + (through ? 2 : 0) + (kw(ctx, id, 'defender') ? 0 : pt(ctx, id).power * 0.2) + (evades ? want.power : 0) + (safe ? AURA_SAFE : 0);
      // still worth something on its only creature: the Aura is cast, only spread when another creature can carry it
      return safe ? gain : Math.max(Math.min(gain, 0.6), gain - ownAurasOn(ctx, id) * AURA_PILE);
    }
    case 'untap': return untapGain(ctx, id);
    // "target creature you control fights target creature you don't control" (CR 701.14a): the creature that wins its fight
    case 'fight': { const net = ownFightNet(ctx, id); return net === undefined ? 0.5 + v * 0.1 : net > 0 ? 0.5 + net : net; }
    default: return 0.5 + v * 0.1;
  }
}

/**
 * +1/+1 counters on the bot's creature (CR 122.1a): what they change in the fight now, and, as they stay, more on a creature that attacks (an evasive
 * one ahead) than on one that never does (a wall, a Pacified creature).
 */
function countersGain(ctx: Ctx, id: ObjectId, want: Want, v: number): number {
  const boost = { power: want.power, toughness: want.amount };
  const now = pumpGain(ctx, id, boost, want.keywords);
  const c = ctx.chars(id);
  const lasting = neverAttacks(ctx, id) ? 0 : 0.5 + v * 0.05 + (c && isEvasive(c) ? 0.5 : 0);
  return now + 1 + lasting;
}

/**
 * The gain of a temporary pump on a creature: in combat, what it changes in the fight, and a win when it makes the bot's combat damage lethal, alone
 * or with what the bot can still add (stakes.ts); saving the creature from removal or damage on the stack (`saveGain`); otherwise little (an Aura or
 * counters last: some value). `keywords`: what it also gives (hexproof, protection, indestructible, trample).
 */
export function pumpGain(ctx: Ctx, id: ObjectId, boost: { power: number; toughness: number }, keywords: readonly string[] = []): number {
  const save = saveGain(ctx, id, boost, keywords);
  // a creature the opponents' spells on the stack kill even with this boost (Doom Blade on its blocker) leaves before combat damage: no fight to win,
  // only the small value of a pump outside combat
  if (save === 0 && doomedOnStack(ctx, id)) return 0.1;
  return Math.max(save, combatPumpGain(ctx, id, boost, keywords));
}

/** The opponents' spells and abilities on the stack kill or take the bot's creature as it is (`threatsTo`, `killedBy`). */
function doomedOnStack(ctx: Ctx, id: ObjectId): boolean {
  if (controller(ctx, id) !== ctx.me || ctx.view.objects[id]?.zone !== 'battlefield') return false;
  const { all, colors } = threatsTo(ctx, id);
  return colors.length > 0 && killedBy(ctx, id, all);
}

function combatPumpGain(ctx: Ctx, id: ObjectId, boost: { power: number; toughness: number }, keywords: readonly string[]): number {
  const combat = ctx.view.combat;
  const a = combat?.attackers.find((x) => x.id === id);
  const win = a && a.defendingPlayer !== ctx.me ? winsCombat(ctx, id, a.defender, boost, keywords) : false;
  // the fight as it will be once the pumps already on the stack resolve, before combat damage (CR 405.5, 608.2)
  const onStack = stackBoosts(ctx);
  const f = (x: ObjectId, extra = { power: 0, toughness: 0 }, double = false): Fighter => {
    const s = onStack.get(x);
    const out = fighter(ctx, x, { power: (s?.power ?? 0) + extra.power, toughness: (s?.toughness ?? 0) + extra.toughness });
    return { ...out, ...(s?.trample ? { trample: true } : {}), ...(double || s?.double ? { double: true } : {}) };
  };
  const double = grantsDouble(ctx, id, keywords);
  if (a && a.blocked) {
    const blockers = a.blockedBy.map((b) => f(b));
    const gain = fightGain(f(id, boost, double), blockers) - fightGain(f(id), blockers);
    return win ? Math.max(50, gain) : gain;
  }
  // double strike on an unblocked attacker: its damage again (CR 702.4b)
  if (a && !a.blocked && ctx.view.turn.step === 'declareBlockers' && a.defendingPlayer !== ctx.me) return win ? 50 : (boost.power + (double ? pt(ctx, id).power + boost.power : 0)) * 0.3;
  const b = combat?.blockers.find((x) => x.id === id);
  if (b) {
    let gain = 0;
    for (const att of b.blocking) {
      const others = (combat!.attackers.find((x) => x.id === att)?.blockedBy ?? [b.id]).map((x) => f(x, x === id ? boost : { power: 0, toughness: 0 }));
      const base = (combat!.attackers.find((x) => x.id === att)?.blockedBy ?? [b.id]).map((x) => f(x));
      gain += fightGain(f(att), base) - fightGain(f(att), others);
    }
    return gain;
  }
  return 0.1;
}

/** Granted double strike that adds a hit: the creature lacks it and no combat damage has been dealt yet this combat (CR 702.4b, 510.4). */
function grantsDouble(ctx: Ctx, id: ObjectId, keywords: readonly string[]): boolean {
  return keywords.includes('double strike') && !kw(ctx, id, 'double strike') && (ctx.view.combat?.damageSteps ?? 0) === 0;
}

/**
 * Whether one boost to every creature of the bot's that `filter` matches ("creatures you control gain double strike", Overrun) makes the bot's attack
 * lethal to a player it attacks this turn, when it was not already (CR 510.1, 704.5a): the boosts are counted together, not one creature at a time.
 */
export function massBoostWins(ctx: Ctx, boost: { power: number; toughness: number; keywords: readonly string[] }, filter: ObjectFilter | undefined): boolean {
  if (!isMyTurn(ctx) || !damageToCome(ctx) || step(ctx) === 'declareAttackers') return false;
  const base: Boosts = stackBoosts(ctx);
  const withIt: Boosts = new Map(base);
  for (const id of battlefield(ctx, ctx.me)) {
    if (!isType(ctx, id, 'Creature') || !matchesFor(ctx, id, filter, ctx.me)) continue;
    const was = withIt.get(id) ?? { power: 0, toughness: 0 };
    withIt.set(id, { power: was.power + boost.power, toughness: was.toughness + boost.toughness, ...(was.trample || boost.keywords.includes('trample') ? { trample: true } : {}), ...(was.double || grantsDouble(ctx, id, boost.keywords) ? { double: true } : {}) });
  }
  return ctx.view.players.some((p) => p.id !== ctx.me && !lethalTo(ctx, p.id, total(combatHits(ctx, p.id, base))) && lethalTo(ctx, p.id, total(combatHits(ctx, p.id, withIt))));
}

/**
 * Whether this boost on the bot's attacker makes its combat damage to the player it attacks lethal this turn (CR 510.1, 704.5a, 704.5c: life or
 * poison, trample over blockers, 702.19b), alone or with the burn and pumps the bot can still afford (`lethalLine`), when it was not already.
 */
function winsCombat(ctx: Ctx, id: ObjectId, defender: string | null, boost: { power: number; toughness: number }, keywords: readonly string[]): boolean {
  if (defender === null || !isMyTurn(ctx) || !damageToCome(ctx) || step(ctx) === 'declareAttackers' || !ctx.view.players.some((p) => p.id === defender)) return false;
  const base: Boosts = stackBoosts(ctx);
  const before = total(combatHits(ctx, defender, base));
  if (lethalTo(ctx, defender, before)) return false;
  const withIt: Boosts = new Map(base);
  const was = withIt.get(id) ?? { power: 0, toughness: 0 };
  withIt.set(id, { power: was.power + boost.power, toughness: was.toughness + boost.toughness, ...(was.trample || keywords.includes('trample') ? { trample: true } : {}), ...(was.double || grantsDouble(ctx, id, keywords) ? { double: true } : {}) });
  const after = total(combatHits(ctx, defender, withIt));
  if (lethalTo(ctx, defender, after)) return true;
  return (after.life > before.life || after.poison > before.poison) && lethalLine(ctx, defender, { life: 0, poison: 0 }, after);
}

interface Threat { damage: number; shrink: number; destroy: boolean; other: boolean }

/**
 * Damage, destruction and removal aimed at the bot's creature by the opponents' spells and abilities on the stack (CR 608.2), all of it (`all`, with the
 * colors of every source in `colors`, of the targeting ones in `hitColors`), and the part of it their untargeted sweeps make ("destroy all creatures", "N damage to each creature", "-N/-N":
 * `sweep`, with the colors of the sweeping sources in `sweepColors`), which hexproof and shroud do not stop (CR 702.11b, 702.18a).
 */
function threatsTo(ctx: Ctx, id: ObjectId): { all: Threat; sweep: Threat; colors: string[][]; hitColors: string[][]; sweepColors: string[][] } {
  const none = (): Threat => ({ damage: 0, shrink: 0, destroy: false, other: false });
  const out = { all: none(), sweep: none(), colors: [] as string[][], hitColors: [] as string[][], sweepColors: [] as string[][] };
  for (const sid of ctx.view.zones.stack) {
    const by = controller(ctx, sid);
    if (by === null || by === ctx.me) continue;
    const s = stackSummary(ctx, sid);
    let swept = false;
    for (const w of s.sweeps) {
      if (w.choice !== undefined || !sweepReaches(ctx, id, w, by)) continue; // an option its controller chooses among is not read (CR 608.2d)
      swept = true;
      for (const t of [out.all, out.sweep]) {
        if (w.kind === 'destroy') t.destroy = true;
        else if (w.kind === 'damage') t.damage += w.damage;
        else if (w.kind === 'shrink') t.shrink += w.damage;
        else t.other = true;
      }
    }
    if (swept) { const cs = [...(ctx.chars(sid)?.colors ?? [])]; out.colors.push(cs); out.sweepColors.push(cs); }
    if (illegalTargetOf(ctx, id, sid)) continue; // it can't reach a creature that is already an illegal target of it
    let hit = false;
    const t = out.all;
    for (const u of s.uses) {
      if (u.polarity !== 'harm' || !chosenTargets(ctx, sid, u.spec.id).some((x) => x.kind === 'object' && x.id === id)) continue;
      hit = true;
      if (u.kind === 'damage') t.damage += u.amount;
      else if (u.kind === 'debuff') t.shrink += -u.amount;
      else if (u.kind === 'destroy') t.destroy = true;
      else if (u.kind === 'counters') t.shrink += u.amount; // -1/-1 counters
      else if (['exile', 'bounce', 'steal', 'sacrifice'].includes(u.kind)) t.other = true; // gone from the bot (a tap or "can't block" is not)
    }
    if (hit) { const cs = [...(ctx.chars(sid)?.colors ?? [])]; out.colors.push(cs); out.hitColors.push(cs); }
  }
  return out;
}

/** Whether these threats kill or take the bot's creature as it is (CR 704.5f-g; indestructible survives destruction and damage, CR 702.12b). */
function killedBy(ctx: Ctx, id: ObjectId, t: Threat): boolean {
  const indestructible = kw(ctx, id, 'indestructible');
  return (t.destroy && !indestructible) || t.other || t.shrink >= pt(ctx, id).toughness
    || (t.damage > 0 && t.damage + t.shrink >= lethalDamage(ctx, id) && !indestructible);
}

/**
 * Saving the bot's creature from what the opponents aim at it on the stack (CR 608.2b: a spell whose only target is illegal does nothing): hexproof or
 * shroud (CR 702.11b, 702.18a) when the sweeps alone don't kill it, protection from every threat's color (CR 702.16b; against a sweep it stops only the
 * damage, CR 702.16e), indestructible against destruction and damage (CR 702.12b), or enough toughness (`prevent`: a prevention shield, which stops
 * only damage, CR 615) to survive the damage and -N/-N (CR 704.5f-g). Its value, or 0.
 */
function saveGain(ctx: Ctx, id: ObjectId, boost: { power: number; toughness: number }, keywords: readonly string[], prevent = false): number {
  if (controller(ctx, id) !== ctx.me || ctx.view.objects[id]?.zone !== 'battlefield') return 0;
  const { all: th, sweep, colors, hitColors, sweepColors } = threatsTo(ctx, id);
  if (colors.length === 0) return 0;
  const lethal = lethalDamage(ctx, id);
  if (!killedBy(ctx, id, th)) return 0;
  const v = value(ctx, id);
  const sweepKills = sweepColors.length > 0 && killedBy(ctx, id, sweep);
  // phased out (CR 702.26d): treated as though it doesn't exist, so neither a sweep nor a targeted spell reaches it
  if (keywords.includes('phaseOut')) return v;
  if (!sweepKills && (keywords.includes('hexproof') || keywords.includes('shroud'))) return v;
  // exiled and returned at once (`blink`, intent.ts): a new object nothing on the stack targets (CR 400.7); a token exiled is gone for good (CR 111.7)
  if (keywords.includes('blink')) return !sweepKills && ctx.view.objects[id]?.kind !== 'token' ? v : 0;
  const fixed = keywords.filter((k) => k.startsWith('protection:color:')).map((k) => k.slice('protection:color:'.length));
  // "protection from the color of your choice" (Brave the Elements): the bot names one color as it resolves, the one every threat shares (answers.ts)
  const chosen = keywords.includes('protection:chosen:color') ? [...new Set(hitColors.flat())].map((c) => [...fixed, c]) : [];
  const covers = (prot: string[]): boolean => {
    const covered = (css: string[][]): boolean => css.every((cs) => cs.some((c) => prot.includes(c)));
    return prot.length > 0 && covered(hitColors) && (!sweepKills || (!sweep.destroy && !sweep.other && sweep.shrink === 0 && covered(sweepColors)));
  };
  if ([fixed, ...chosen].some(covers)) return v;
  if (th.other) return 0;
  if (keywords.includes('indestructible') && th.shrink < pt(ctx, id).toughness + boost.toughness) return v;
  if (th.destroy) return 0;
  const tough = pt(ctx, id).toughness;
  if (prevent) return th.shrink < tough && Math.max(0, th.damage - boost.toughness) < lethal - th.shrink ? v : 0;
  return th.shrink < tough + boost.toughness && th.damage < lethal + boost.toughness - th.shrink ? v : 0;
}

/** What a boost to the bot's creature gains by saving it from what is on the stack only (`saveGain`), not in combat. */
export function stackSaveGain(ctx: Ctx, id: ObjectId, boost: { power: number; toughness: number }, keywords: readonly string[] = []): number {
  return saveGain(ctx, id, boost, keywords);
}

/**
 * What a repeatable "{cost}: ~ gets +N/+N until end of turn" (CR 602.1, 611.2) on the bot's creature gains this activation: the combat gain of one more
 * (combatPumpGain), or saving it from the damage on the stack (CR 608.2, 704.5g) when the activations its untapped mana can still pay for, with the
 * pumps already on the stack, add up to enough; nothing for the save once the pumps on the stack already save it.
 */
export function selfPumpGain(ctx: Ctx, id: ObjectId, boost: { power: number; toughness: number }, cost: readonly ManaSymbol[] | undefined): number {
  const combat = combatPumpGain(ctx, id, boost, []);
  const held = stackBoosts(ctx).get(id);
  const sum = (k: number): { power: number; toughness: number } => ({ power: (held?.power ?? 0) + boost.power * k, toughness: (held?.toughness ?? 0) + boost.toughness * k });
  if (held && held.toughness > 0 && saveGain(ctx, id, sum(0), []) > 0) return combat;
  let times = 1;
  if (cost && cost.length > 0) {
    const units = manaUnits(ctx);
    while (times < 20 && payable(units, Array.from({ length: times + 1 }, () => cost).flat())) times++;
  }
  return Math.max(saveGain(ctx, id, sum(times), []), combat);
}

export function playerScore(ctx: Ctx, want: Want, p: PlayerId): number {
  const opp = p !== ctx.me;
  if (want.polarity === 'help') {
    // a help that must go to an opponent ("target opponent creates tokens", CR 115.1): with several, to the one whose board threatens the bot least
    // "target player draws N cards" at an opponent with fewer cards in their library: they lose at once (CR 121.4, 704.5b; library size is public, CR 400.2)
    if (opp && want.kind === 'draw' && want.amount > libraryCount(ctx, p)) return LETHAL;
    if (opp) return multi(ctx) ? -1 - boardPower(ctx, p) * 0.01 - (p === ctx.opp ? 0.005 : 0) : -1;
    // life gained, or damage prevented, that keeps the bot in the game (CR 119.3, 615.7, 704.5a)
    if (want.kind === 'gainLife' && gainsNoLife(ctx, p)) return 0; // "gains no life" (Sulfuric Vortex) or "can't gain life" (Erebos): nothing to gain
    if (want.kind === 'gainLife' || want.kind === 'prevent') return savesLife(ctx, want.amount, want.kind === 'prevent') ? 50 : want.kind === 'prevent' ? 0.1 : 1;
    if (want.kind !== 'draw') return 1;
    if (want.amount <= 0) return 0; // X = 0: nothing to gain
    return safeToDraw(ctx, want.amount) ? 2 : -2 * want.amount; // never deck itself (CR 121.4, 704.5b)
  }
  if (!opp) return want.poison && want.poison >= 10 - poison(ctx, p) ? -LETHAL : -Math.max(1, want.kind === 'exile' ? graveyardLoss(ctx, want, p) : want.amount) - (want.poison ?? 0);
  // M12-6 (m12 design 7): with several opponents, harm goes to an opponent it kills (LETHAL), else to the focus first (a tie-break above the others)
  if (multi(ctx)) {
    const s = harmToPlayer(ctx, want, p);
    // a mill takes nothing from a board: it goes to the opponent with the fewest cards left in their library (the closest to losing to an empty
    // library, CR 704.5b), not to the focus; an empty library loses nothing (CR 701.17b)
    if (want.kind === 'mill' && s > 0 && s < LETHAL) {
      const n = (ctx.view.zones.library[p] ?? []).length;
      return n === 0 ? 0 : s + 0.1 / (1 + n);
    }
    return s > 0 && s < LETHAL && p === ctx.opp ? s + 0.05 : s;
  }
  return harmToPlayer(ctx, want, p);
}

/**
 * All damage that would be dealt to the player `p` is dealt to a permanent instead ("All damage that would be dealt to you is dealt to enchanted creature
 * instead", Pariah; "... to you and other permanents you control is dealt to this creature instead", Palisade Giant; CR 614.9): of a permanent `p`
 * controls, for every source. Damage aimed at that player only hurts the permanent.
 */
export function damageRedirectedFrom(ctx: Ctx, p: PlayerId): boolean {
  for (const id of ctx.view.zones.battlefield) {
    if (controller(ctx, id) !== p) continue;
    for (const a of ctx.chars(id)?.abilities ?? []) {
      const d = a.def as { kind?: string; effects?: readonly Record<string, unknown>[] };
      if (d.kind !== 'static') continue;
      for (const e of d.effects ?? []) {
        const r = e['replaces'] as Record<string, unknown> | undefined;
        const b = e['body'] as Record<string, unknown> | undefined;
        if (e['s'] !== 'replace' || r?.['ev'] !== 'damage' || b?.['b'] !== 'redirect' || r['source'] !== undefined || r['combat'] !== undefined) continue;
        if ((r['recipient'] as { player?: string; object?: unknown } | undefined)?.player !== 'you' || (r['recipient'] as { object?: unknown }).object !== undefined) continue;
        const to = (b['to'] as { ref?: string } | undefined)?.ref;
        if (to === 'attachedTo' ? ctx.view.objects[id]?.attachedTo === undefined : to !== 'self') continue;
        return true;
      }
    }
  }
  return false;
}

/**
 * A mill of the opponent `p` that leaves cards in their library (CR 701.17a): a step toward their losing at a draw from an empty library (CR 704.5b),
 * worth more the more cards it takes (Archive Trap's thirteen against Hedron Crab's three), up to what removing a creature is worth. An empty library
 * loses nothing (CR 701.17b).
 */
function millWorth(ctx: Ctx, p: PlayerId, want: Want): number {
  const lib = libraryCount(ctx, p);
  if (lib === 0) return 0;
  const n = want.mill?.all ? lib : want.mill?.half === 'down' ? Math.floor(lib / 2) : want.mill?.half === 'up' ? Math.ceil(lib / 2) : want.amount;
  return Math.min(3, 0.3 + 0.2 * Math.min(Math.max(0, n), lib));
}

/** How much a harmful effect aimed at the opponent `p` achieves. */
function harmToPlayer(ctx: Ctx, want: Want, p: PlayerId): number {
  // their damage goes to a permanent of theirs instead (Palisade Giant, Pariah): no life is lost, no game won
  if (want.kind === 'damage' && damageRedirectedFrom(ctx, p)) return 0;
  // poison counters (CR 122.1f): ten or more lose the game (CR 704.5c), with the bot's combat still to come (lethalLine); otherwise a step toward it
  if (want.poison) {
    const loss = want.kind === 'damage' || want.kind === 'loseLife' ? want.amount : 0;
    if (want.poison >= 10 - poison(ctx, p) || lethalLine(ctx, p, { life: loss, poison: want.poison })) return LETHAL;
    return harmToPlayer(ctx, { ...want, poison: 0 }, p) + want.poison * 0.8;
  }
  if (want.kind === 'damage' || want.kind === 'loseLife') {
    if (want.amount >= life(ctx, p)) return LETHAL;
    // with the bot's combat damage still to come and the burn it can still afford this turn (CR 704.5a): one step of a win
    if (want.amount > 0 && lethalLine(ctx, p, { life: want.amount, poison: 0 })) return LETHAL;
    // their "if you have N or more life, you win the game" trigger waiting on the stack is checked again as it resolves (CR 603.4): life below N stops the win
    const floor = winLifeFloor(ctx, p);
    if (want.amount > 0 && floor !== null && life(ctx, p) - want.amount < floor) return LETHAL;
    return want.amount * 0.6;
  }
  // "target player loses the game" (CR 104.3e): a win, unless that player can't lose the game (Platinum Angel, Angel's Grace; CR 104.3b)
  if (want.kind === 'loseGame') return playerRestricted(ctx.state, p, 'cantLoseGame') ? 0 : LETHAL;
  if (want.kind === 'mill') return millsOut(ctx, p, want.amount, want.mill) ? LETHAL : millWorth(ctx, p, want);
  if (want.kind === 'exile') return graveyardLoss(ctx, want, p);
  if (want.kind === 'exchangeLife') return Math.max(0, life(ctx, p) - life(ctx, ctx.me)) * 0.6; // CR 701.12: a gain only from a player with more life
  if (want.kind === 'discard') {
    const n = hand(ctx, p).length;
    if (n === 0) return 0; // an empty hand discards nothing (CR 701.9a)
    // with several opponents: the one who loses the most cards (a player discards only the cards they hold, CR 701.9a)
    return multi(ctx) ? 1.5 + 0.1 * Math.min(n, Math.max(1, want.amount)) : 1.5;
  }
  if (want.kind === 'sacrifice') {
    // The player sacrifices the permanent they value least among those that match (CR 701.21a); with none, nothing happens.
    const can = battlefield(ctx, p).filter((id) => matches(ctx, id, want.filter));
    return can.length === 0 ? 0 : Math.min(...can.map((id) => value(ctx, id)));
  }
  return 1;
}

/**
 * What a player loses to "exile target player's graveyard" (amount 0: every card) or "target player exiles a card from their graveyard" (amount: the cards
 * they choose, the least useful to them): the cards' `graveyardWorth`. An empty graveyard loses nothing.
 */
function graveyardLoss(ctx: Ctx, want: Want, p: PlayerId): number {
  const worths = (ctx.view.zones.graveyard[p] ?? []).map((id) => graveyardWorth(ctx, id)).sort((a, b) => a - b);
  return (want.amount > 0 ? worths.slice(0, want.amount) : worths).reduce((n, w) => n + w, 0);
}

export interface Pick { targets: TargetChoice[]; score: number }

/** Choose between min and max targets from the pool: every target worth aiming at, best first, at least `min`. */
export function chooseFrom(ctx: Ctx, want: Want, pool: Pool, min: number, max: number): Pick {
  const scored: { t: TargetChoice; s: number }[] = [
    ...pool.objects.map((id) => ({ t: { kind: 'object' as const, id }, s: objectScore(ctx, want, id) })),
    ...pool.players.map((id) => ({ t: { kind: 'player' as const, id }, s: playerScore(ctx, want, id) })),
  ].sort((a, b) => b.s - a.s);
  // edh-d-83 (CR 115.1, 601.2c): a spec "for each player / opponent, ... target ... that player controls" takes at most one object of each player (the owner's for a card in a
  // graveyard, rules/targets.ts#perPlayerKey): only the best candidate of each player is kept
  // (CR 115.1, 601.2c) the same for "target creatures controlled by different players": one of each controller
  if (want.spec?.perPlayer === true || want.spec?.perOpponent === true || want.spec?.differentControllers === true) {
    const gy = want.spec.filter?.zone === 'graveyard' && want.spec.differentControllers !== true;
    const seen = new Set<string>();
    for (let i = 0; i < scored.length; i++) {
      const t = scored[i]!.t;
      const o = t.kind === 'object' ? ctx.view.objects[t.id] : undefined;
      if (o === undefined) continue;
      const k = gy ? o.owner : o.controller;
      if (seen.has(k)) { scored.splice(i, 1); i--; } else seen.add(k);
    }
  }
  // CR 601.2d: damage divided as the bot chooses goes where it kills
  if (want.kind === 'damage' && want.spec?.divide?.what === 'damage' && want.amount > 0 && max > 1) {
    const chosen = withRequiredTarget(ctx, scored, dividedDamage(ctx, want, scored, min, max), max);
    return { targets: chosen.map((x) => x.t), score: chosen.reduce((a, x) => a + x.s, 0) };
  }
  // Damage with no fixed number of targets ("any number of targets", divided evenly) is best kept on one target.
  const cap = want.kind === 'damage' && max > 1 && want.spec?.divide === undefined ? Math.max(min, 1) : max;
  const good = scored.filter((x) => x.s > 0).length;
  const n = Math.min(scored.length, Math.max(min, Math.min(cap, good)));
  const limit = want.spec?.groupLimit;
  const picked = limit !== undefined && typeof limit.cmp.value === 'number' ? withinGroupLimit(ctx, scored, limit.stat, { op: limit.cmp.op, value: limit.cmp.value }, n, min, max) : scored.slice(0, n);
  let chosen = withRequiredTarget(ctx, scored, picked, max);
  if (want.spec !== undefined && !groupHolds(ctx, want.spec, chosen.map((x) => x.t))) chosen = groupPick(ctx, want.spec, scored, chosen.length, min, max) ?? chosen;
  return { targets: chosen.map((x) => x.t), score: chosen.reduce((a, x) => a + x.s, 0) };
}

/** The damage that destroys a target (CR 704.5a, 704.5g, 704.5i): a player's life, a creature's lethal damage, a planeswalker's loyalty; Infinity: none. */
export function damageToKill(ctx: Ctx, t: TargetChoice): number {
  if (t.kind === 'player') return Math.max(1, life(ctx, t.id));
  if (isType(ctx, t.id, 'Creature')) return kw(ctx, t.id, 'indestructible') ? Infinity : Math.max(1, lethalDamage(ctx, t.id));
  if (isType(ctx, t.id, 'Planeswalker')) return Math.max(1, ctx.view.objects[t.id]?.counters['loyalty'] ?? 0);
  return Infinity;
}

/**
 * Damage divided as the bot chooses among the targets (CR 601.2d, 601.2c: each target gets at least 1): the set of targets the damage destroys that is
 * worth most (the cheapest of equal ones), then an opponent for what is left; with nothing it can destroy, the one best target. At least `min`.
 */
function dividedDamage<T extends { t: TargetChoice; s: number }>(ctx: Ctx, want: Want, scored: readonly T[], min: number, max: number): T[] {
  const good = scored.filter((x) => x.s > 0).slice(0, 12);
  const loss = want.lossEach ?? 0; // each part comes smaller by this much (Benevolent Unicorn)
  const costs = good.map((x) => damageToKill(ctx, x.t) + loss);
  let best = { mask: 0, v: 0, cost: 0 };
  for (let mask = 1; mask < 1 << good.length; mask++) {
    let cost = 0, v = 0, n = 0;
    for (let i = 0; i < good.length; i++) if (mask & (1 << i)) { cost += costs[i]!; v += good[i]!.s; n++; }
    if (n <= max && cost <= want.amount + loss && (v > best.v || (v === best.v && cost < best.cost))) best = { mask, v, cost };
  }
  const out: T[] = good.filter((_, i) => best.mask & (1 << i));
  const left = want.amount + loss - best.cost;
  if (out.length > 0 && left - loss > 0 && out.length < max) {
    const face = good.find((x) => x.t.kind === 'player' && x.t.id !== ctx.me && !out.includes(x));
    if (face) out.push({ ...face, s: playerScore(ctx, { ...want, amount: left - loss }, face.t.id) });
  }
  if (out.length === 0 && good.length > 0) out.push(good[0]!);
  for (const x of scored) { if (out.length >= min) break; if (!out.some((o) => o.t.kind === x.t.kind && o.t.id === x.t.id)) out.push(x); }
  return out;
}

function groupHolds(ctx: Ctx, spec: TargetSpec, chosen: readonly TargetChoice[]): boolean {
  try { return groupTargetsHold(ctx.state, spec, chosen); } catch { return true; }
}

/**
 * CR 115.1, 601.2c: the rules on a whole set of targets ("two target creatures you control that share a creature type", "different names" ...): the best
 * set that keeps them, of the size wanted (`n`) first, else of any size from `min` to `max`, searched over the best dozen candidates (a bounded search).
 * Undefined when none does.
 */
function groupPick(ctx: Ctx, spec: TargetSpec, scored: readonly { t: TargetChoice; s: number }[], n: number, min: number, max: number): { t: TargetChoice; s: number }[] | undefined {
  const pool = scored.slice(0, 12);
  const sizes = [n, ...Array.from({ length: Math.min(max, 4) - min + 1 }, (_, i) => Math.min(max, 4) - i).filter((k) => k !== n)].filter((k) => k >= min && k <= pool.length);
  for (const k of sizes) {
    let best: { set: { t: TargetChoice; s: number }[]; s: number } | undefined;
    const set: { t: TargetChoice; s: number }[] = [];
    let tries = 0; // at most 500 sets of each size are checked, best candidates first
    const walk = (from: number): void => {
      if (tries > 500) return;
      if (set.length === k) {
        tries++;
        const total = set.reduce((a, x) => a + x.s, 0);
        if ((best === undefined || total > best.s) && groupHolds(ctx, spec, set.map((x) => x.t))) best = { set: [...set], s: total };
        return;
      }
      for (let i = from; i < pool.length; i++) { set.push(pool[i]!); walk(i + 1); set.pop(); }
    };
    walk(0);
    if (best !== undefined) return best.set;
  }
  return undefined;
}

/**
 * CR 601.2c, 602.2b (Standard Bearer, ruling 2004-10-04): "While an opponent is choosing targets ..., that player must choose at least one Flagbearer on the
 * battlefield if able" (a `mustTargetOf` rule of a permanent an opponent of the bot controls): when one of the candidates is such an object and none is
 * chosen, the best of them takes the place of the last choice (or is added when nothing was chosen). A triggered ability is not bound, but the object is
 * a legal target all the same.
 */
function withRequiredTarget<T extends { t: TargetChoice; s: number }>(ctx: Ctx, scored: readonly T[], picked: readonly T[], max: number): T[] {
  if (max < 1) return [...picked];
  const filters: ObjectFilter[] = [];
  for (const id of ctx.view.zones.battlefield) {
    const c = ctx.chars(id);
    if (!c || (controller(ctx, id) ?? ctx.me) === ctx.me) continue;
    for (const a of c.abilities) {
      const d = a.def as { kind?: string; effects?: readonly unknown[] };
      if (d.kind !== 'static') continue;
      for (const e of d.effects ?? []) {
        const r = e as { s?: string; rule?: string; player?: { ref?: string; who?: string }; of?: ObjectFilter };
        if (r.s === 'rule' && r.rule === 'mustTargetOf' && r.of !== undefined && r.player?.ref === 'each' && r.player.who === 'opponent') filters.push(r.of);
      }
    }
  }
  if (filters.length === 0) return [...picked];
  const required = (x: T): boolean => x.t.kind === 'object' && filters.some((f) => (typeof f.zone !== 'string' || ctx.view.objects[x.t.id]?.zone === f.zone) && matches(ctx, x.t.id, f));
  if (picked.some(required)) return [...picked];
  const best = scored.find(required);
  if (best === undefined) return [...picked];
  return picked.length === 0 ? [best] : [...picked.slice(0, picked.length - 1), best];
}

/** The statistic of a target that a group limit adds up (0 for a player or an object the bot cannot see), as the engine reads it (rules/targets.ts#groupStat). */
function groupStatOf(ctx: Ctx, t: TargetChoice, stat: 'power' | 'toughness' | 'manaValue'): number {
  if (t.kind !== 'object') return 0;
  const c = ctx.chars(t.id);
  if (!c) return 0;
  return stat === 'manaValue' ? c.manaValue : pt(ctx, t.id)[stat];
}

/**
 * CR 115.1, 601.2c: a set of targets whose total keeps the spec's limit ("up to two target creature cards with total mana value 3 or less"). At most: the
 * best targets first, each one taken while the total still keeps the limit, then the lowest ones when that leaves fewer than `min`. At least: the best `n`,
 * then the next best until the total is reached (at most `max`).
 */
function withinGroupLimit<T extends { t: TargetChoice; s: number }>(ctx: Ctx, scored: readonly T[], stat: 'power' | 'toughness' | 'manaValue', lim: { op: NumberCmp['op']; value: number }, n: number, min: number, max: number): T[] {
  const total = (xs: readonly T[]): number => xs.reduce((a, x) => a + groupStatOf(ctx, x.t, stat), 0);
  const keeps = (xs: readonly T[]): boolean => cmp(total(xs), { op: lim.op, value: lim.value } as NumberCmp);
  if (lim.op === '>=' || lim.op === '>') {
    const out = scored.slice(0, n);
    for (const x of scored) { if (keeps(out) || out.length >= max) break; if (!out.includes(x)) out.push(x); }
    return out;
  }
  if (lim.op === '<=' || lim.op === '<') {
    const out: T[] = [];
    for (const x of scored) if (out.length < n && keeps([...out, x])) out.push(x);
    if (out.length >= min) return out;
    const low: T[] = [];
    for (const x of [...scored].sort((a, b) => groupStatOf(ctx, a.t, stat) - groupStatOf(ctx, b.t, stat))) if (low.length < min && keeps([...low, x])) low.push(x);
    return low.length >= min ? low : out;
  }
  return scored.slice(0, n);
}

// ---- estimating the candidates before casting -----------------------------------------------------------------------------------

/** The targets the bot can see for a spec (CR 115.1): a rough filter match plus hexproof, shroud and protection (CR 702.11, 702.18, 702.16). */
export function estimatePool(ctx: Ctx, spec: TargetSpec, sourceId: ObjectId | null): Pool {
  const objects: ObjectId[] = [];
  const players: PlayerId[] = [];
  const src = sourceId ? ctx.chars(sourceId) : null;
  const zone = spec.filter?.zone;
  const zones = zone === undefined ? ['battlefield'] : zone === 'any' ? ['battlefield', 'graveyard', 'exile', 'stack'] : Array.isArray(zone) ? zone : [zone];
  const ids: ObjectId[] = [];
  if (spec.kind === 'spell' || spec.kind === 'stackObject' || spec.kind === 'ability') ids.push(...ctx.view.zones.stack);
  else if (spec.kind !== 'player') { // "target player" names no object (CR 115.1)
    if (zones.includes('battlefield')) ids.push(...ctx.view.zones.battlefield);
    if (zones.includes('graveyard')) for (const p of ctx.view.players) ids.push(...(ctx.view.zones.graveyard[p.id] ?? []));
    if (zones.includes('exile')) ids.push(...ctx.view.zones.exile);
  }
  for (const id of ids) {
    const c = ctx.chars(id);
    const o = ctx.view.objects[id];
    if (!c || !o || o.phasedOut) continue;
    if (spec.kind === 'spell' && o.stack?.kind !== 'spell') continue;
    if (spec.kind === 'ability' && o.stack?.kind === 'spell') continue;
    if (spec.kind === 'anyTarget' && !c.types.some((t) => t === 'Creature' || t === 'Planeswalker' || t === 'Battle')) continue;
    if (spec.kind === 'objectOrPlayer' && !matches(ctx, id, spec.filter)) continue;
    if ((spec.kind === 'object' || spec.kind === 'spell') && !matches(ctx, id, spec.filter)) continue;
    if (o.zone === 'battlefield' && !canBeTargeted(c, c.controller, src, ctx.me)) continue;
    if (sourceId !== null && id === sourceId) continue;
    objects.push(id);
  }
  if (spec.kind === 'player' || spec.kind === 'anyTarget' || spec.kind === 'objectOrPlayer') {
    const who = spec.players?.who ?? 'any';
    for (const p of ctx.view.players) {
      if (p.hasLost) continue;
      if (who === 'you' && p.id !== ctx.me) continue;
      if (who === 'opponent' && p.id === ctx.me) continue;
      if (!playerTargetable(ctx, p.id, sourceId)) continue;
      players.push(p.id);
    }
  }
  return { objects, players };
}

/** A player the bot's spell or ability can target (CR 115.1, 702.11b, 702.18a): not one with hexproof ("You have hexproof", Leyline of Sanctity), shroud or protection. */
function playerTargetable(ctx: Ctx, p: PlayerId, sourceId: ObjectId | null): boolean {
  try { return hookpoints.canBeTargeted?.(gameOf(ctx.state), p, sourceId, ctx.me) == null; } catch { return true; }
}

const cmp = (n: number, c: NumberCmp | undefined): boolean => {
  if (!c || typeof c.value !== 'number') return true;
  const v = c.value;
  switch (c.op) {
    case '<=': return n <= v; case '>=': return n >= v; case '==': return n === v; case '!=': return n !== v; case '<': return n < v; case '>': return n > v;
  }
  return true;
};

const anyOf = (have: readonly string[], want: readonly string[] | undefined): boolean => !want || want.some((w) => have.includes(w));

/** A conservative-optimistic filter match: the fields the bot can read are checked, any other field is assumed to match (the engine decides for real). */
export function matches(ctx: Ctx, id: ObjectId, f: ObjectFilter | undefined): boolean {
  if (!f) return true;
  const c = ctx.chars(id);
  const o = ctx.view.objects[id];
  if (!c || !o) return false;
  if (f.anyOf && !f.anyOf.some((g) => matches(ctx, id, g))) return false;
  if (f.not && matches(ctx, id, f.not)) return false;
  const ctl = c.controller || o.controller;
  if (f.controller === 'you' && ctl !== ctx.me) return false;
  if (f.controller === 'opponent' && ctl === ctx.me) return false;
  if (f.owner === 'you' && o.owner !== ctx.me) return false;
  if (f.owner === 'opponent' && o.owner === ctx.me) return false;
  if (!anyOf(c.types, f.types)) return false;
  if (f.allTypes && !f.allTypes.every((t) => c.types.includes(t as never))) return false;
  if (f.notTypes && f.notTypes.some((t) => c.types.includes(t as never))) return false;
  // "nonbasic land", "legendary creature" (CR 205.4): Ravenous Baboons' only nonbasic land may be the bot's own
  if (!anyOf((c.supertypes ?? []) as readonly string[], f.supertypes)) return false;
  if (f.notSupertypes && f.notSupertypes.some((t) => ((c.supertypes ?? []) as readonly string[]).includes(t))) return false;
  if (!anyOf(c.subtypes.map((s) => s.toLowerCase()), f.subtypes?.map((s) => s.toLowerCase()))) return false;
  if (!anyOf(c.colors, f.colors)) return false;
  if (f.notColors && f.notColors.some((x) => c.colors.includes(x))) return false;
  if (f.colorless === true && c.colors.length > 0) return false;
  if (!cmp(c.manaValue, f.manaValue)) return false;
  const p = pt(ctx, id);
  if (!cmp(p.power, f.power) || !cmp(p.toughness, f.toughness)) return false;
  const kws = c.keywords.map((k) => k.keyword);
  if (f.keyword && !anyOf(kws, Array.isArray(f.keyword) ? f.keyword : [f.keyword])) return false;
  if (f.notKeyword && (Array.isArray(f.notKeyword) ? f.notKeyword : [f.notKeyword]).some((k) => kws.includes(k))) return false;
  if (f.tapped !== undefined && o.tapped !== f.tapped) return false;
  if (f.token !== undefined && (o.kind === 'token') !== f.token) return false;
  if (f.attacking === true && !ctx.view.combat?.attackers.some((a) => a.id === id)) return false;
  if (f.blocking === true && !ctx.view.combat?.blockers.some((b) => b.id === id)) return false;
  return true;
}

/**
 * The life the opponent `p` needs for their triggered abilities on the stack that win them the game under an intervening "if you have N or more life"
 * (Felidar Sovereign, Test of Endurance; CR 603.4: checked again as the ability resolves): the lowest such N, or null with none.
 */
function winLifeFloor(ctx: Ctx, p: PlayerId): number | null {
  let floor: number | null = null;
  for (const id of ctx.view.zones.stack) {
    if (controller(ctx, id) !== p || ctx.view.objects[id]?.stack?.kind === 'spell') continue;
    const a = stackAbility(ctx, id);
    if (!a || a.kind !== 'triggered') continue;
    const wins = a.effect.steps.some((st) => (st.op as string) === 'winGame' && ((st as { who?: { ref?: string } }).who?.ref ?? 'you') === 'you');
    const c = a.interveningIf as { cond?: string; left?: { q?: string; of?: { ref?: string } }; op?: string; right?: unknown } | undefined;
    if (!wins || c?.cond !== 'compare' || c.left?.q !== 'life' || (c.left.of?.ref ?? 'you') !== 'you' || typeof c.right !== 'number') continue;
    const need = c.op === '>=' ? c.right : c.op === '>' ? c.right + 1 : null;
    if (need !== null) floor = floor === null ? need : Math.min(floor, need);
  }
  return floor;
}
