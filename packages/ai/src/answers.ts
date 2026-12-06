/**
 * Answers to every decision other than priority and combat. `null` means "cancel" (only offered when the decision is cancellable, CR 734.1).
 */
import { damageBonus, spellDamageLoss, spellSource } from './boosters';
import type {
  AbilityDef, CostDef, ChooseColorDecision, ChooseNameDecision, ChooseNumberDecision, ChooseObjectsDecision, ChooseOptionDecision, ChooseTargetsDecision, Decision,
  DecisionAnswer, DrawOfferDecision, EffectStep, ManaType, MulliganDecision, ObjectFilter, ObjectId, PayCostDecision, PlayerId, ShortcutDecision, TargetChoice, TargetSpec, YesNoDecision, EffectProgram, ObjRef,
} from '@openmtg/engine';
import { attackTaxes, faceChars, manaSources, manaValue, targetOptions, chooseObjectsLimitHolds, chooseObjectsTypesHold, isByHandKind, listLegalActions, obeyRequirements, playerRestricted, castOptionsOf } from '@openmtg/engine';
import { assignCombatDamage, divide } from './assign';
import { byHandOps } from './byhand';
import { crewers } from './crew';
import { stationPick } from './station';
import { allOutIsLethal, boostedAttackWorthIt, chooseAttacks, crackBackLethal } from './attack';
import { chooseBlocks, obeyBlocks } from './block';
import { alreadyGiven, hasGrantedKeywords } from './again';
import { availableMana, isMyTurn, battlefield, boardPower, canTapToAttack, castTax, controller, costChange, creatures, hand, isType, kw as kwOf, lethalDamage, life, multi, opponentAmong, pt, safeToDraw, stackTop, type Ctx } from './context';
import { FROM_GRAVEYARD, cardsToShed, discardEase, keepHand } from './hand';
import { anyEnergy, auraPolarity, countedAs, manaAura, modePrograms, programOf, qty, reanimatingAura, summarize } from './intent';
import { affordsLife, burnReach, costLife, costSymbols, effectLife, lifeIntoAttack, modeLife, painPlan, painlessTypes, survives, type TargetsOf } from './life';
import { manaUnits, payable, sourcesToKeep, payableThen } from './mana';
import { cardsToTop, declinesFreeCast, declinesOwnCast, topOrder } from './miracle';
import { topCardsAway, topCardsOrder, topCardToGraveyard } from './topcards';
import { triggerOrder } from './trigorder';
import { manaBlockersToKeep } from './guard';
import { keepsFoundCard, tutorScore } from './tutor';
import { paidBackByToken, untapsTargetOf } from './combos';
import { isPileChoice, isPilesSeparation, choosePile, separatePiles } from './piles';
import { handOver } from './handover';
import { addsDomain, colorsMade, colorsWanted, drawXCap, manaAuraLand, sacrificeNotWorthIt, xWithoutSacrifice, lockOnX, lockX } from './plays';
import { chooseProliferate, isProliferate, hurtsHolder, ownHarmfulCounters } from './proliferate';
import { bestPick, massBoostGain, ownLandToo, sizedByPower, volleyOf } from './score';
import { removesOf } from './stakes';
import { bestBranch, cheapestExtraCost, choiceIsHarmful, costPartsLoss, effectWorth, keptByPayment, massNet, payWorthIt, punishment, OWN, firstStep } from './own';
import { clashBottom, creatureTypeFor, ownFighter, ownTopName, payTribute, stopperName, putOrRemove, searchTakes, shuffleOwnLibrary, wardBlocks } from './readings';
import { diesValue, leavesAtEndStep, lostAnyway, savesLife, pushColor, pushMode, pushOption, rescueTargets, shieldSource, threatColors, deathDrain, threatFromArtifact, combatShieldColor } from './rescue';
import { saveTargets, teamRegenGain } from './save';
import { eachObjects, optionalSelfHarm, villainousFirst } from './selfharm';
import { chosenTargets, damageIfSacrificed, stackAbility, stackPrograms, stackSummary } from './source';
import { blinkScore, chooseFrom, copyWorth, legendCopy, matches, wantOf, type Want, wantFrom, attachGives, withGives } from './targets';
import { scoreAction, spareXPump } from './plays';
import { drainsForTheWin } from './plays';
import { helpingMe, neverAttacks, value } from './value';
import { wordVote } from './votes';
import { windowOf } from './windows';
import { ownLosses, ownVote, ringBearer, searchGains, taxedAttacks, taxedFinish, taxPayment, unlessPay } from './choices';
import { temptingOffer } from './specials';
import { mutateOver, mutateTarget } from './mutate';
import { forcedBlockTarget, forcedBlockWanted } from './provoke';

/**
 * Shortcuts (engine docs/design/shortcuts.md 6): whether the bot has a play it would make right now, scored as its priority decision scores them
 * (priority.ts#rankedPlays). The bot does not hold priority while the shortcut decision is pending, so `legalActions` would list nothing: the actions it
 * would have with priority are read with `listLegalActions` instead. As at priority, the bot's own spell or ability on top of the stack is left to resolve.
 */
function wantsPriority(ctx: Ctx, d: ShortcutDecision | DrawOfferDecision): boolean {
  const top = stackTop(ctx);
  if (top !== null && controller(ctx, top) === ctx.me) return false;
  const w = windowOf(ctx);
  return listLegalActions(ctx.state, d.player).some((la) => la.kind !== 'pass' && !la.isMana && !isByHandKind(la.kind) && scoreAction(ctx, la, w) > 0);
}

/**
 * A proposed draw by loop (CR 733.4; engine core/draw-offer.ts): the bot accepts only when the game is in a loop (the engine saw this very
 * position at an earlier priority of it, `repeated`) that it cannot break and cannot win. It could
 * break it when it has a play it would make right now (`wantsPriority`, as for a shortcut). It could win it when it may win the game (no "your opponents
 * can't win" on it) and an opponent who can lose the game (no "you can't lose the game") lost life this turn: the loop may be draining that opponent.
 */
function acceptsDraw(ctx: Ctx, d: DrawOfferDecision): boolean {
  if (!d.repeated || wantsPriority(ctx, d)) return false;
  return cannotWinLoop(ctx);
}

/** The loop the game is in can't win the bot the game: it can't win at all, or no opponent who can lose the game lost life this turn. */
export function cannotWinLoop(ctx: Ctx): boolean {
  if (playerRestricted(ctx.state, ctx.me, 'cantWinGame')) return true;
  return !ctx.opps.some((o) => {
    const p = ctx.state.players.find((x) => x.id === o);
    return p !== undefined && !p.hasLost && p.turnStats.lifeLost > 0 && !playerRestricted(ctx.state, o, 'cantLoseGame');
  });
}

export function answer(ctx: Ctx, d: Exclude<Decision, { kind: 'priority' }>): DecisionAnswer | null {
  switch (d.kind) {
    case 'playFirst': return { kind: 'playFirst', player: d.options.includes(ctx.me) ? ctx.me : d.options[0]! }; // CR 103.1: playing first is the tempo
    case 'mulligan': return { kind: 'mulligan', keep: keepHand(ctx, d) };
    case 'chooseObjects': return { kind: 'chooseObjects', ids: chooseObjects(ctx, d) };
    case 'yesNo': {
      const yes = yesNo(ctx, d);
      return yes === null ? null : { kind: 'yesNo', yes };
    }
    case 'chooseOption': return { kind: 'chooseOption', ids: chooseOption(ctx, d) };
    case 'chooseNumber': return { kind: 'chooseNumber', n: chooseNumber(ctx, d) };
    case 'chooseColor': return { kind: 'chooseColor', color: chooseColor(ctx, d) };
    case 'order': return { kind: 'order', ids: topOrder(ctx, d) ?? topCardsOrder(ctx, d) ?? triggerOrder(ctx, d) ?? d.items.map((i) => i.id) }; // any order is legal (CR 603.3b, 401.4); a miracle card to set up first (miracle.ts), its own library's cards it wants most first (topcards.ts), its own triggers that build up first (trigorder.ts), else the engine's
    case 'chooseTargets': {
      const t = chooseTargets(ctx, d);
      return t === null ? null : { kind: 'chooseTargets', targets: t };
    }
    // CR 601.2g-h: the engine's auto-payer keeps flexible sources untapped; an unpayable cost, or one that would take the bot's last life (CR 119.4,
    // 107.4f), is cancelled (the planner then moves on).
    case 'payCost': {
      // CR 104.3b, 119.4, 601.2h: with the life its spell's other costs still take ("pay X life"), and the damage of the sources that would pay
      const plan = painPlan(ctx, costSymbols(d));
      const paid = d.origin === 'cast' ? castLifeCost(ctx) : 0;
      const left = life(ctx, ctx.me) - paid;
      // a payment that takes no life is not refused for the life the bot has (0 or less with Phyrexian Unlife, CR 104.3b, 119.4)
      const affordable = !d.cancellable || (paid <= 0 && plan.life <= 0) || left - plan.life > 0;
      if (d.cancellable && (d.origin ?? 'cast') === 'cast' && sacrificesForCast(ctx, d)) return null; // creatures sacrificed for mana it does not need (CR 605.1a)
      // The auto-payer may tap a painful source though painless mana would do: when that could kill, the bot names the sources itself (CR 601.2g).
      if (affordable && plan.complete && left - plan.worst <= 0 && plan.activations.length + plan.lifeForPhyrexian.length > 0) {
        return { kind: 'payCost', auto: false, activations: plan.activations, ...(plan.lifeForPhyrexian.length > 0 ? { lifeForPhyrexian: plan.lifeForPhyrexian } : {}) };
      }
      // CR 107.4f, 601.2g-h: Phyrexian symbols paid with life when the mana they would take casts another card in hand this turn (Vault Skirge's {B/P}
      // paid with 2 life so the Swamp still casts the Grizzly Bears), life the bot can spare
      const spared = affordable && (d.origin ?? 'cast') === 'cast' ? phyrexianForLater(ctx, d, left - plan.life) : null;
      if (spared) return spared;
      if (d.autoPayable && affordable) {
        // CR 601.2g-h: among equal payments, the sources whose colors the other cards in hand ask for stay untapped (Mountain kept for Lightning Bolt)
        // ... and so do the creatures it keeps untapped to block the opponent's next attack (CR 502.3, 509.1a; guard.ts)
        const avoid = [...new Set([...manaBlockersToKeep(ctx)].filter((id) => d.manaSources.some((s) => s.objectId === id)).concat(sourcesToKeep(ctx, d.manaSources, costSymbols(d))))];
        // an ability's own source is tapped for its cost last: an animated land stays untapped to attack or block (CR 302.6, 602.2b)
        const own = d.origin === undefined || d.origin === 'activate' ? activatingSource(ctx) : undefined;
        if (own !== undefined && !avoid.includes(own) && d.manaSources.some((m) => m.objectId === own)) avoid.push(own);
        // the land the bot's mana Aura spell goes on stays untapped, so its extra mana is there once the Aura is attached (Wild Growth; CR 605.1b)
        for (const land of manaAuraTargets(ctx)) if (!avoid.includes(land) && d.manaSources.some((m) => m.objectId === land)) avoid.push(land);
        const around = avoid.length > 0 ? painlessAround(ctx, d, avoid) : null;
        if (around) return { kind: 'payCost', auto: false, activations: around };
        return avoid.length > 0 ? { kind: 'payCost', auto: true, avoid } : { kind: 'payCost', auto: true };
      }
      return d.cancellable ? null : { kind: 'payCost', auto: false, activations: [] };
    }
    // R1 INTERFACE CHANGE (engine M6-7a): attack and block requirements are enforced (CR 508.1d, 509.1c); the decision says how to obey them.
    // r5-static (engine, CR 508.1h, 509.1d): the bot doesn't attack or block with a creature whose attack or block has a cost (`taxed`): it never has to judge
    // whether it can pay, and a declaration it couldn't pay would only be rejected
    // ... and keeps within the limits of a whole declaration ("No more than one creature can attack each combat", CR 508.1c, 509.1b): the first ones it chose stay
    case 'declareAttackers': {
      // edh-d-89 (CR 508.1b, 724.1; Master Warcraft): another player chose the attacking creatures; the bot keeps the targets they declared (a legal choice, `obeying`)
      // its own choice of what each attacks when that keeps within the declaration's limits and away from attack costs (the declared targets may be only placeholders)
      if (d.allAttack === true) {
        const witness = d.obeying ?? d.candidates.map((c) => ({ attacker: c.id, defender: c.defenders[0]! }));
        const mine = chooseAttacks(ctx, d);
        const own = d.candidates.map((c) => {
          const m = mine.find((a) => a.attacker === c.id)?.defender;
          const free = (x: string | undefined): boolean => x !== undefined && c.defenders.includes(x) && !(c.taxed === true && (c.taxedDefenders === undefined || c.taxedDefenders.includes(x)));
          const w = witness.find((a) => a.attacker === c.id)?.defender;
          return { attacker: c.id, defender: free(m) ? m! : free(w) ? w! : c.defenders.find((x) => free(x)) ?? w ?? c.defenders[0]! };
        });
        const within = (d.limits ?? []).every((l) => own.filter((a) => l.pairs.some((p) => p.attacker === a.attacker && p.defender === a.defender)).length <= l.max);
        return { kind: 'declareAttackers', attacks: within ? own : witness };
      }
      // M12 gaps: with several opponents only the attacks on a taxed defender are dropped (`taxedDefenders`, CR 508.1h): the others stay free
      const untaxed = (c: (typeof d.candidates)[number]): typeof c | null => {
        if (!c.taxed) return c;
        const left = c.taxedDefenders === undefined ? [] : c.defenders.filter((x) => !c.taxedDefenders!.includes(x));
        if (left.length === 0) return null;
        const { taxed: _taxed, taxedDefenders: _at, ...rest } = c;
        return { ...rest, defenders: left };
      };
      // ... unless attacking with every creature is lethal and the bot has the mana for the whole tax (Propaganda, Ghostly Prison): then it attacks and pays
      const free = d.candidates.some((c) => c.taxed) && !payTaxForLethal(ctx, d) ? { ...d, candidates: d.candidates.flatMap((c) => { const u = untaxed(c); return u ? [u] : []; }) } : d;
      // a taxed attack the bot's spare mana pays and that it would make if it were free (choices.ts); a creature that may attack a defender without a tax
      // attacks there
      const asFree = d.candidates.map((c) => { const u = untaxed(c); if (u && u !== c) return u; const { taxed: _t, taxedDefenders: _td, ...rest } = c; return rest; });
      // with several opponents, a taxed player the bot can finish is attacked and paid for though the creature could attack someone else for free
      const finish = taxedFinish(ctx, d);
      const paid = free !== d ? taxedAttacks(ctx, d, chooseAttacks(ctx, { ...d, candidates: asFree }, finish), (keep) => chooseAttacks(ctx, { ...d, candidates: asFree.filter((c) => keep.has(c.id)) }, finish)) : undefined;
      if (paid !== undefined && paid.length > 0 && (d.limits ?? []).length === 0 && obeyRequirements(d, paid) === paid) return { kind: 'declareAttackers', attacks: paid };
      let attacks = obeyRequirements(free, chooseAttacks(ctx, free));
      for (const l of d.limits ?? []) {
        let n = 0;
        attacks = attacks.filter((a) => !l.pairs.some((p) => p.attacker === a.attacker && p.defender === a.defender) || ++n <= l.max);
      }
      // whatever chose them (the requirements' `obeying` hint included), no attack whose cost the bot is not paying is declared (CR 508.1d: a requirement
      // never obliges a cost; 508.1h): it would be refused
      if (free !== d) attacks = attacks.filter((a) => free.candidates.some((c) => c.id === a.attacker && c.defenders.includes(a.defender)));
      return { kind: 'declareAttackers', attacks };
    }
    case 'declareBlockers': {
      const free = d.candidates.some((c) => c.taxed) ? { ...d, candidates: d.candidates.filter((c) => !c.taxed) } : d;
      let blocks = obeyBlocks(ctx, free, chooseBlocks(ctx, free));
      const before = blocks;
      for (const l of d.limits ?? []) {
        const kept = new Set<string>();
        blocks = blocks.filter((b) => !l.blockers.includes(b.blocker) || kept.has(b.blocker) || (kept.size < l.max && kept.add(b.blocker) !== undefined));
      }
      // an attacker that needs several blockers (menace, CR 702.111b) and lost one of them to a limit is not blocked at all (never a block the rules forbid)
      const count = (list: typeof blocks, a: string): number => list.filter((b) => b.attacker === a).length;
      if (blocks.length !== before.length) blocks = blocks.filter((b) => !d.needsMultiple.includes(b.attacker) || count(blocks, b.attacker) === count(before, b.attacker));
      return { kind: 'declareBlockers', blocks };
    }
    case 'assignDamage': return { kind: 'assignDamage', amounts: assignCombatDamage(ctx, d) };
    case 'chooseDivision': return { kind: 'chooseDivision', amounts: divide(ctx, d) };
    case 'chooseReplacement': return { kind: 'chooseReplacement', id: replacementFirst(ctx, d.options) }; // CR 616.1: any order is legal
    case 'chooseName': return { kind: 'chooseName', name: chooseName(ctx, d) };
    // M11-0 (m11 design 7): CR 903.9a-b: the bot always keeps its commander available in the command zone (milestone 10's tuning may refine this)
    // A commander that would be put into the hand stays there (CR 903.9b is a "may"): a cast from the hand pays no commander tax (CR 903.8), and a
    // discard later still offers the command zone (CR 903.9a).
    case 'commanderZone': return { kind: 'commanderZone', command: !(d.rule === '903.9b' && d.zone === 'hand') };
    // The engine did not understand this text. The bot carries out its own mandatory losses it can read for sure (byhand.ts, CR 608.2c); anything else it
    // does not adjust by hand (it could only guess, and a guess could cheat): it records that.
    case 'manualResolve': {
      const ops = byHandOps(ctx, d);
      if (ops !== null) return { kind: 'manualResolve', ops: [...ops, { op: 'note', text: `The AI carries out "${d.text}" by hand for ${d.sourceName}.` }] };
      return { kind: 'manualResolve', ops: [{ op: 'note', text: `The AI resolves nothing by hand for ${d.sourceName}: "${d.text}" was left undone.` }] };
    }
    // Shortcuts (engine docs/design/shortcuts.md 3, 6; CR 733.2b): the bot lets a proposed shortcut run, unless it has a play it would make right now: then
    // it takes priority at pass 1 after the proposer's last step, and plays.
    case 'shortcut': return wantsPriority(ctx, d) ? { kind: 'shortcut', stop: { pass: 1, step: d.steps.length } } : { kind: 'shortcut' };
    case 'drawOffer': return { kind: 'drawOffer', accept: acceptsDraw(ctx, d) };
  }
}

/**
 * CR 508.1h, 508.1i-j: attacking with every candidate at the opponent would be lethal, and the taxes of that attack are mana only and no more than the
 * bot's mana. The engine then asks "Pay it, or declare again?" (answered yes, `yesNo`) and pays; a tax it could not pay is refused before that.
 */
function payTaxForLethal(ctx: Ctx, d: Extract<Decision, { kind: 'declareAttackers' }>): boolean {
  if (!allOutIsLethal(ctx, d)) return false;
  const attacks = d.candidates.filter((c) => c.defenders.includes(ctx.opp)).map((c) => ({ attacker: c.id, defender: ctx.opp }));
  let taxes;
  try { taxes = attackTaxes(ctx.state, attacks); } catch { return false; }
  const pay = taxPayment(taxes);
  // a tax paid with life (a Phyrexian symbol, CR 107.4f) is left to the attacks paid one by one (taxedAttacks), which pay only the life a lethal attack needs
  if (pay === null || pay.life > 0) return false;
  const mana = pay.mana;
  // the attackers are tapped before the tax is paid (CR 508.1f, 508.1h): a mana creature that attacks without vigilance pays nothing
  const attacking = new Set(attacks.map((a) => a.attacker).filter((id) => !kwOf(ctx, id, 'vigilance')));
  let have = ctx.view.players.find((p) => p.id === ctx.me)?.manaPool.length ?? 0;
  try {
    for (const src of manaSources(ctx.state, ctx.me)) if (!attacking.has(src.objectId)) have += Math.max(1, ...src.modes.map((m) => (m.sacrifices ? 0 : m.units.length)));
  } catch { return false; }
  return mana <= have;
}

// ---- targets --------------------------------------------------------------------------------------------------------------------

/** The lands the bot's own mana Aura spell on top of the stack targets (`manaAura`: Wild Growth, Utopia Sprawl), while it is being cast. */
function manaAuraTargets(ctx: Ctx): ObjectId[] {
  const top = stackTop(ctx);
  const o = top !== null ? ctx.view.objects[top] : undefined;
  if (o?.stack?.kind !== 'spell' || controller(ctx, top!) !== ctx.me || !manaAura(ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.abilities ?? [])) return [];
  return o.stack.targets.flat().flatMap((t) => (t.kind === 'object' ? [t.id] : []));
}

/** What the targets of the spell or ability being put on the stack are for: the use of the spec whose text the decision quotes. */
function wantFor(ctx: Ctx, d: ChooseTargetsDecision): Want {
  const stack = [...ctx.view.zones.stack].reverse();
  for (const sid of stack) {
    const s = stackSummary(ctx, sid);
    const found = s.uses.find((x) => x.spec.text === d.targetText);
    const u = found ? sizedByPower(ctx, s.uses, found, sid, (id) => chosenTargets(ctx, sid, id)) : undefined;
    if (u) {
      // Equipment (CR 301.5): what it gives the creature it is attached to, as for an Aura
      const src = u.kind === 'attach' && u.power === 0 ? ctx.view.objects[ctx.view.objects[sid]?.stack?.sourceId ?? ''] : undefined;
      const pol = src ? auraPolarity(ctx.view.defs[src.defId]?.faces[src.face ?? 0]?.abilities ?? []) : null;
      // with the keywords a grant gives (hexproof, protection), a sacrifice's filter, and the deathtouch of an ability's source
      // "gain control of target permanent ... Untap that permanent" (Zealous Conscripts): it also untaps the target, which can restart the bot's loop
      const untaps = u.kind === 'steal' && stackPrograms(ctx, sid).some((p) => untapsTargetOf(p, u.spec.id));
      return { ...withGives(ctx, wantFrom(ctx, u, ctx.view.objects[sid]?.stack?.kind === 'spell' ? sid : ctx.view.objects[sid]?.stack?.sourceId), ctx.view.objects[sid]?.stack?.sourceId), ...(pol?.polarity === 'help' ? { power: pol.power } : {}), ...(untaps ? { orUntap: true as const } : {}) };
    }
    // An Aura spell targets what it will enchant (CR 303.4a, 702.5a).
    const o = ctx.view.objects[sid];
    const c = ctx.chars(sid);
    if (o?.stack?.kind === 'spell' && c?.subtypes.includes('Aura')) {
      if (reanimatingAura(ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.abilities ?? [])) return { polarity: 'help', kind: 'reanimate', amount: 0, power: 0, yours: true };
      const pol = auraPolarity(ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.abilities ?? []);
      if (pol) return { polarity: pol.polarity, kind: pol.polarity === 'help' ? 'attach' : pol.shrinks ? 'debuff' : 'restrict', amount: pol.toughness, power: pol.power, stops: pol.stops, stopsAbilities: pol.stopsAbilities, ...(pol.becomes ? { becomes: pol.becomes } : {}), ...(pol.keepsMana ? { keepsMana: pol.keepsMana } : {}), ...(pol.polarity === 'help' ? { attaches: attachGives(o.defId ? ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.abilities ?? [] : []) } : {}) };
    }
  }
  const mine = /you control|your graveyard/i.test(d.targetText);
  return { polarity: mine ? 'help' : 'harm', kind: 'other', amount: 0, power: 0 };
}

function chooseTargets(ctx: Ctx, d0: ChooseTargetsDecision): TargetChoice[] | null {
  let d = copyAwayFromOriginal(ctx, d0) ?? d0; // a copy of removal takes another object (CR 707.10c)
  // Maze of Ith: the attacker about to deal the bot the most combat damage (rescue.ts)
  const top = stackTop(ctx);
  if (top !== null) d = striveCapped(ctx, top, d);
  const rescue = top !== null ? rescueTargets(ctx, top, programOf(stackAbility(ctx, top)), d.targetText) : undefined;
  if (rescue !== undefined && rescue.every((t) => t.kind === 'object' && d.objects.includes(t.id))) return rescue;
  // Regenerate, Ephemerate: the creature the opponent's removal is about to take (save.ts)
  const saved = top !== null ? saveTargets(ctx, top, programOf(stackAbility(ctx, top)), d.targetText) : undefined;
  if (saved !== undefined && saved.every((t) => t.kind === 'object' && d.objects.includes(t.id))) return saved;
  // provoke (CR 702.39a): the creature whose forced block on the attacker is best for the bot (provoke.ts)
  const provoked = top !== null && d.min <= 1 && d.max >= 1 ? forcedBlockTarget(ctx, top, d.objects) : undefined;
  if (provoked !== undefined) return provoked;
  const merge = mutateTarget(ctx, d); // CR 702.140a: the bot's own creature a mutating spell merges with (mutate.ts)
  if (merge !== undefined) return merge;
  // the bot's own mana Aura spell (Wild Growth, Utopia Sprawl) goes on its own untapped land (CR 303.4a, 605.1b)
  const topObj = top !== null ? ctx.view.objects[top] : undefined;
  if (topObj?.stack?.kind === 'spell' && controller(ctx, top!) === ctx.me && manaAura(ctx.view.defs[topObj.defId]?.faces[topObj.stack.face ?? 0]?.abilities ?? [])) {
    const land = manaAuraLand(ctx, undefined, d.objects);
    if (land !== undefined) return [{ kind: 'object', id: land }];
  }
  let want = wantFor(ctx, d);
  // "deals that much damage plus 2 instead" (Torbran, boosters.ts#damageBonus): the bot's own damage as it will be dealt
  if (top !== null && controller(ctx, top) === ctx.me && want.kind === 'damage' && want.amount > 0) {
    const bonus = damageBonus(ctx, ctx.chars(top)?.colors);
    // "that much damage minus 1" of a spell (Benevolent Unicorn, boosters.ts#spellDamageLoss): as score.ts#bestPick weighs it
    const loss = want.perSource === undefined && spellSource(ctx, top) ? spellDamageLoss(ctx) : 0;
    const divided = want.spec?.divide !== undefined;
    if (loss > 0) want = { ...want, amount: want.amount - loss <= 0 ? 0 : want.amount + (divided ? 0 : bonus) - loss, ...(divided ? { lossEach: loss } : {}) };
    else if (bonus > 0) want = { ...want, amount: want.amount + bonus };
  }
  // Walking Ballista lost anyway: the damage of every counter it has left counts toward killing a creature (score.ts#volleyOf)
  if (top !== null && controller(ctx, top) === ctx.me && want.kind === 'damage' && want.polarity === 'harm') {
    const src = ctx.view.objects[top]?.stack?.sourceId;
    const ab = stackAbility(ctx, top);
    const volley = src !== undefined && ab?.kind === 'activated' ? volleyOf(ctx, src, removesOf(src, ab.cost.other ?? [])) : 1;
    if (volley > 1) want = { ...want, amount: want.amount * volley };
  }
  // CR 701.14a: the bot's own creature that fights for another player's ability (Arena): the one that fares best in the fight (readings.ts)
  if (want.kind === 'fight' && d.min <= 1) {
    const own = ownFighter(ctx, d.objects, d.targetText);
    if (own !== undefined) return [{ kind: 'object', id: own }];
  }
  let safe = top !== null ? survivableTargets(ctx, top, d) : undefined;
  if (safe === null && d.cancellable) return null;
  // CR 702.21a: the bot's own spell or ability is not aimed at a permanent whose ward it can't pay; with too few targets left the cast is taken back,
  // or, when it can't be (a triggered ability, CR 603.3d), every candidate stays
  if (top !== null && controller(ctx, top) === ctx.me) {
    const base = safe ?? { objects: d.objects, players: d.players };
    const objects = base.objects.filter((id) => !wardBlocks(ctx, id, top));
    if (objects.length < base.objects.length) {
      if (objects.length + base.players.length >= d.min) safe = { objects, players: base.players };
      else if (d.cancellable) return null;
    }
  }
  let open = safe ?? { objects: d.objects, players: d.players };
  // CR 701.15a-b: goad makes a creature attack; a creature that never attacks (a wall) is not worth goading while another may be chosen
  if (top !== null && controller(ctx, top) === ctx.me && goadsTarget(ctx, top, d.targetText)) {
    const attackers = open.objects.filter((id) => !neverAttacks(ctx, id));
    if (attackers.length < open.objects.length && attackers.length + open.players.length >= d.min && attackers.length > 0) open = { objects: attackers, players: open.players };
  }
  // a target that already has, from this source, the lasting effect the ability gives is skipped while enough others are left (again.ts)
  let given = top !== null ? alreadyGiven(ctx, ctx.view.objects[top]?.stack?.sourceId, programOf(stackAbility(ctx, top)), open.objects) : new Set<string>();
  // an Aura spell that only gives keywords: not on a creature that already has them (Flight on a flier)
  if (top !== null && given.size === 0 && want.kind === 'attach' && ctx.view.objects[top]?.stack?.kind === 'spell') given = hasGrantedKeywords(ctx, top, open.objects);
  if (top !== null && controller(ctx, top) === ctx.me) for (const id of takenByMine(ctx, top, want)) if (open.objects.includes(id)) given.add(id);
  const fresh = given.size > 0 && open.objects.length - given.size + open.players.length >= d.min
    ? chooseFrom(ctx, want, { objects: open.objects.filter((id) => !given.has(id)), players: open.players }, d.min, d.max) : null;
  // the others only when one of them is worth it; otherwise the usual choice (giving the effect to a creature of an opponent is worse than giving it again)
  const pick = fresh !== null && (fresh.score > 0 || want.kind === 'attach') ? fresh : chooseFrom(ctx, want, open, d.min, d.max); // Equipment goes where it adds something
  // Nothing worth aiming at (only the bot's own things for a harmful effect): take the cast back if the rules allow it (CR 734.1).
  // An opponent named as "target opponent" of the bot's own spell is what the planner weighed the cast with (a mode of Collective Brutality): not a reason
  // to take it back.
  const onlyOpponents = want.polarity === 'harm' && pick.targets.every((t) => t.kind === 'player' && t.id !== ctx.me);
  // the bot's own land of a land-for-land spell (Boom) is a price the planner already weighed: the land it misses least
  const ownLand = top !== null && controller(ctx, top) === ctx.me && ((s) => s.uses.some((u) => u.spec.text === d.targetText && ownLandToo(s, u)))(summarize(programOf(stackAbility(ctx, top))));
  if (pick.score <= 0 && d.cancellable && pick.targets.length > 0 && !onlyOpponents && !ownLand) return null;
  return pick.targets;
}

/**
 * Strive ("This spell costs {2}{G} more to cast for each target beyond the first", CR 601.2f; Consign to Dust, Twinflame): the bot's own spell takes no more
 * targets than its mana pays for, or the cast is refused at the payment and the spell is not cast at all.
 */
function striveCapped(ctx: Ctx, top: ObjectId, d: ChooseTargetsDecision): ChooseTargetsDecision {
  if (controller(ctx, top) !== ctx.me || ctx.view.objects[top]?.stack?.kind !== 'spell') return d;
  const c = ctx.chars(top);
  if (!c) return d;
  const size = (cost: readonly { kind: string; amount?: number }[]): number => cost.reduce((n, m) => n + (m.kind === 'generic' ? (m.amount ?? 0) : m.kind === 'variable' ? 0 : 1), 0);
  const perTarget = c.abilities.flatMap(({ def: a }) => (a.kind === 'static' ? a.effects : [])).map((e) => e as {
    s?: string; applies?: { self?: boolean }; change?: { kind?: string; mana?: { kind: string; amount?: number }[]; times?: unknown };
  }).find((e) => e.s === 'costMod' && e.applies?.self === true && e.change?.kind === 'increase' && JSON.stringify(e.change.times ?? null).includes('"spellTargetCount"'));
  const per = perTarget?.change?.mana ? size(perTarget.change.mana) : 0;
  if (per <= 0) return d;
  const spare = availableMana(ctx, ctx.me) - size(c.manaCost ?? []) - (ctx.view.objects[top]?.stack?.x ?? 0);
  const cap = Math.max(d.min, 1 + Math.floor(Math.max(0, spare) / per));
  return cap < d.max ? { ...d, max: cap } : d;
}

/** The bot's spell or ability on the stack goads the target the decision asks for ("Goad target creature", CR 701.15a). */
function goadsTarget(ctx: Ctx, top: ObjectId, targetText: string): boolean {
  const program = programOf(stackAbility(ctx, top));
  const spec = [program, ...modePrograms(program)].flatMap((p) => p?.targets ?? []).find((t) => t.text === targetText);
  if (!spec || !program) return false;
  const goads = (x: unknown): boolean => {
    if (Array.isArray(x)) return x.some(goads);
    if (x === null || typeof x !== 'object') return false;
    const o = x as { op?: string; action?: string; subject?: { ref?: string; id?: string } };
    if (o.op === 'action' && o.action === 'goad' && o.subject?.ref === 'target' && o.subject.id === spec.id) return true;
    return Object.values(x).some(goads);
  };
  return goads(program.steps) || goads(program.modes);
}

/**
 * The objects another spell or ability of the bot's on the stack already removes or blinks (a doubled "when ~ enters" trigger, Panharmonicon, CR 603.2):
 * a second one aimed at the same object finds it gone, or a new object (CR 400.7, 608.2b), and does nothing, so it goes elsewhere while it can.
 */
function takenByMine(ctx: Ctx, top: ObjectId, want: Want): ObjectId[] {
  const blink = want.keywords?.includes('blink') === true;
  const removal = want.polarity === 'harm' && ['destroy', 'exile', 'bounce', 'steal', 'sacrifice'].includes(want.kind);
  if (!blink && !removal) return [];
  const out: ObjectId[] = [];
  for (const sid of ctx.view.zones.stack) {
    if (sid === top || controller(ctx, sid) !== ctx.me) continue;
    for (const u of stackSummary(ctx, sid).uses) {
      const same = blink ? u.keywords?.includes('blink') === true : u.polarity === 'harm' && ['destroy', 'exile', 'bounce', 'steal', 'sacrifice'].includes(u.kind);
      if (!same) continue;
      for (const t of chosenTargets(ctx, sid, u.spec.id)) if (t.kind === 'object') out.push(t.id);
    }
  }
  return out;
}

/**
 * CR 104.3b, 704.5a: the candidates of the bot's own spell or ability whose effect would not take the bot's last life once chosen: not the bot itself
 * for "target player draws two cards and loses 2 life" at 2 life (Sign in Blood), not a card whose mana value it would lose (Reanimate). Null when fewer
 * than `min` are left (the cast is taken back, CR 734.1); the decision's own candidates when the spell is not the bot's or its target is not found.
 */
function survivableTargets(ctx: Ctx, top: ObjectId, d: ChooseTargetsDecision): { objects: ObjectId[]; players: PlayerId[] } | null {
  const all = { objects: d.objects, players: d.players };
  if (controller(ctx, top) !== ctx.me) return all;
  const program = programOf(stackAbility(ctx, top));
  const programs = [program, ...modePrograms(program).filter((_, i) => ctx.view.objects[top]?.stack?.modes?.includes(i))];
  const spec = programs.flatMap((p) => p?.targets ?? []).find((t) => t.text === d.targetText);
  if (!spec) return all;
  const x = ctx.view.objects[top]?.stack?.x ?? 0;
  const lifeWith = (c: TargetChoice): number => {
    const targetsOf: TargetsOf = (id) => (id === spec.id ? [c] : chosenTargets(ctx, top, id));
    return programs.reduce((n, p) => n + effectLife(ctx, p, x, targetsOf), 0);
  };
  const objects = d.objects.filter((id) => survives(ctx, lifeWith({ kind: 'object', id })));
  const players = d.players.filter((id) => survives(ctx, lifeWith({ kind: 'player', id })));
  if (objects.length === d.objects.length && players.length === d.players.length) return all;
  return objects.length + players.length < d.min ? null : { objects, players };
}

// ---- objects --------------------------------------------------------------------------------------------------------------------

const HARMFUL = /discard|sacrifice|bottom|exile|destroy|graveyard|lose|return .* to (its|their) owner|^Return to your hand .* to pay for /i; // a cost that returns the bot's own permanent (ninjutsu, CR 702.49a): the least valuable
const VOTE_HARM = /\b(exile|destroy|sacrifice|discard|tap|bottom)|\binto (its|their) owners?'? graveyard|\breturn [^.]* to (its|their) owners?'? hand|\bgain control/i;

function chooseObjects(ctx: Ctx, d: ChooseObjectsDecision): ObjectId[] {
  const rules = d.rules ?? [];
  // "... cards from a single graveyard" (Jötun Grunt's cumulative upkeep, CR 702.24a): the choice is made within one graveyard, an opponent's first
  if (/\bfrom a single graveyard\b/.test(d.prompt)) {
    const owners = [...new Set(d.options.map((id) => ctx.view.objects[id]?.owner))].filter((p): p is PlayerId => p !== undefined);
    const size = (p: PlayerId): number => d.options.filter((id) => ctx.view.objects[id]?.owner === p).length;
    const order = owners.filter((p) => size(p) >= Math.max(d.min, 1)).sort((a, b) => Number(a === ctx.me) - Number(b === ctx.me) || size(b) - size(a));
    if (order.length > 0) {
      const options = d.options.filter((id) => ctx.view.objects[id]?.owner === order[0]);
      return chooseObjects(ctx, { ...d, options, max: Math.min(d.max, options.length), prompt: d.prompt.replace(/\bfrom a single graveyard\b/, 'from a graveyard') });
    }
  }
  // "sacrifice it unless you sacrifice ..." (CR 118.12): the permanent the payment keeps never pays for itself
  const kept = / to pay for /.test(d.prompt) ? keptByPayment(ctx) : undefined;
  if (kept !== undefined && d.options.includes(kept) && d.options.length > d.min) d = { ...d, options: d.options.filter((id) => id !== kept) };
  // a sacrifice its token brings straight back (Sword of the Meek for Thopter Foundry, combos.ts#paidBackByToken) pays first: it costs nothing
  const paidBack = / to pay for /.test(d.prompt) && d.min >= 1 ? paidBackByToken(ctx, d.options) : [];
  if (paidBack.length > 0 && paidBack.length >= d.min) return paidBack.slice(0, d.min);
  if (isPilesSeparation(d)) return separatePiles(ctx, d.options);
  const shielded = d.max >= 1 ? shieldSource(ctx, d.options) : undefined; // "a red source of your choice" of the bot's own shield (rescue.ts)
  if (shielded !== undefined) return [shielded];
  // edh-k-1101 (Camouflage, CR 509.1): "Choose the creatures for pile i of N": spread the creatures over the piles, strongest first, so one attacker is not met by the whole board
  const pile = /^Choose the creatures for pile (\d+) of (\d+)\./.exec(d.prompt);
  if (pile !== null && d.options.every((id) => controller(ctx, id) === ctx.me)) {
    const left = Number(pile[2]) - Number(pile[1]) + 1;
    return [...d.options].sort((a, b) => value(ctx, b) - value(ctx, a)).slice(0, Math.min(d.max, Math.ceil(d.options.length / left)));
  }
  const given = handOver(ctx, d, (id) => (ctx.view.objects[id] && ctx.chars(id) ? value(ctx, id) : 1)); // CR 608.2d: what another player's effect takes from the bot
  if (given !== undefined) return given;
  const toTop = cardsToTop(ctx, d, (rest) => cardsToShed(ctx, rest.options, rest.min)); // cards of its hand put on top of its library: its worst ones (miracle.ts)
  if (toTop !== undefined) return toTop;
  const away = topCardsAway(ctx, d); // scry to the bottom, surveil into the graveyard: the cards it does not want to draw (topcards.ts)
  if (away !== undefined) return away;
  const ownCards = d.options.every((id) => ctx.view.objects[id]?.owner === ctx.me);
  // "you may put a land card from among them into your hand; put the rest into your graveyard" (Satyr Wayfinder, Grisly Salvage; CR 608.2d): the card
  // chosen is the one the bot keeps, so it takes as many as it may, its best ones (the word "graveyard" of the rest makes no harm of the choice)
  if (ownCards && d.max > 0 && / to put into [^()]*\bhand \(the rest go into [^()]*\bgraveyard\)$/.test(d.prompt)) {
    return [...d.options].sort((a, b) => value(ctx, b) - value(ctx, a)).slice(0, d.max);
  }
  const returned = exiledToReturn(ctx, d, ownCards);
  if (returned !== undefined) return returned;
  // "Remove a counter from a permanent you control" (Power Conduit; CR 118.3, 122.1): a permanent of its own with a -1/-1 or stun counter pays first
  if (/^Choose the permanent to remove .*counter.* to pay for /.test(d.prompt) && d.max === 1) {
    const harmed = ownHarmfulCounters(ctx).find((id) => d.options.includes(id));
    if (harmed !== undefined) return [harmed];
  }
  // a sacrifice to pay a cost (CR 118.3, 701.21a): first the permanents about to be lost anyway, those that leave something behind when they die first (rescue.ts)
  if (/^Sacrifice\b.* to pay for /.test(d.prompt) && d.min === d.max && !d.limit && d.options.every((id) => controller(ctx, id) === ctx.me)) {
    const winner = d.min === 1 ? lethalSacrifice(ctx, d.options) : undefined; // Fling for exactly lethal: the creature whose power wins the game
    if (winner !== undefined) return [winner];
    const outletSource = ctx.view.zones.stack.length > 0 ? ctx.view.objects[ctx.view.zones.stack.at(-1)!]?.stack?.sourceId : undefined;
    // the outlet itself and the death-drain creatures last (rescue.ts#deathDrain): each sacrifice before them still drains, and the outlet can be used again
    const late = (id: ObjectId) => (id === outletSource ? 2 : deathDrain(ctx, id, [id]) > 0 ? 1 : 0);
    const lost = d.options.filter((id) => lostAnyway(ctx, id)).sort((a, b) => late(a) - late(b) || Number(diesValue(ctx, b)) - Number(diesValue(ctx, a)) || value(ctx, a) - value(ctx, b));
    if (lost.length > 0) {
      const rest = d.options.filter((id) => !lost.includes(id)).sort((a, b) => value(ctx, a) * borrowed(ctx, a) - value(ctx, b) * borrowed(ctx, b));
      return [...lost, ...rest].slice(0, d.min);
    }
    // the cost of the bot's own sacrifice outlet going for the win (CR 602.2a, plays.ts#drainsForTheWin): its death-drain creatures go last, so the ones sacrificed before them drain too
    const paying = ctx.view.zones.stack.at(-1);
    const outlet = paying !== undefined ? ctx.view.objects[paying]?.stack?.sourceId : undefined;
    if (paying !== undefined && controller(ctx, paying) === ctx.me && ctx.view.objects[paying]?.stack?.kind === 'activated'
      && outlet !== undefined && drainsForTheWin(ctx, outlet)) {
      return [...d.options].sort((a, b) => late(a) - late(b) || value(ctx, a) * borrowed(ctx, a) - value(ctx, b) * borrowed(ctx, b)).slice(0, d.min);
    }
  }
  // CR 608.2d, 701.21a: "choose ... to keep; the rest are sacrificed / discarded": the chosen ones stay, so the bot keeps its best and an opponent's worst
  if (/\bto keep\b/i.test(d.prompt) && !/none to keep/i.test(d.prompt) && !rules.includes('CR 704.5j')) return objectsToKeep(ctx, d, ownCards);
  const taken = searchTakes(ctx, d); // CR 701.19a: an opponent's library searched for cards to exile: its best ones (readings.ts)
  if (taken !== undefined) return taken;
  // CR 103.5 bottom, CR 514.1 / 701.9 discard of the bot's own cards (when it picks the cards an opponent discards, the generic rule below takes their best).
  if (ownCards && (rules.includes('CR 103.5') || /discard/i.test(d.prompt))) return cardsToShed(ctx, d.options, d.min, !rules.includes('CR 103.5'));
  if (rules.includes('CR 704.5j')) return [best(ctx, d.options)]; // the legend rule: keep the best one
  const bearer = ringBearer(ctx, d); // the Ring tempts the bot: a creature that can attack carries it (choices.ts)
  if (bearer !== undefined) return bearer;
  // "You may have ~ enter as a copy of any creature" (Clone, Phantasmal Image; CR 707.5, 614.12a): the best one on either side, not a legendary one of
  // its own, which the legend rule would cost it at once (CR 704.5j)
  if (rules.includes('CR 707.5') && d.max === 1 && /\ba copy of\b/.test(d.prompt)) {
    // a copy that "isn't legendary" (Spark Double, CR 707.9b) is not under the legend rule: its own legendary creature is fine to copy
    const entering = /what (.+?) enters as a copy of/.exec(d.prompt)?.[1];
    const notLegendary = Object.values(ctx.view.defs).some((x) => x?.name === entering && x.faces.some((f) => /\bisn't legendary\b/i.test(f.oracleText ?? '')));
    const legend = (id: ObjectId): boolean => !notLegendary && controller(ctx, id) === ctx.me && (ctx.chars(id)?.supertypes ?? []).includes('Legendary');
    const ok = d.options.filter((id) => ctx.view.objects[id] && ctx.chars(id) && !legend(id));
    if (ok.length > 0) return [best(ctx, ok)];
  }
  // its own graveyard cards put onto the battlefield (Exhume, CR 608.2d): not a second copy of a legendary permanent it controls, which the legend rule
  // would put straight back (CR 704.5j), while another card can go
  const resolving = stackTop(ctx);
  if (ownCards && d.options.every((id) => ctx.view.objects[id]?.zone === 'graveyard') && resolving !== null && /\bgraveyards? onto the battlefield\b/i.test(oracleOf(ctx, resolving))) {
    const ok = d.options.filter((id) => !legendCopy(ctx, id));
    if (ok.length > 0 && ok.length < d.options.length) d = { ...d, options: ok };
  }
  // devour N (CR 702.82a): each creature sacrificed gives the entering creature N +1/+1 counters; the bot feeds it its creatures that are lost anyway and the small
  // ones with no other abilities (tokens, a 1/1 Raging Goblin) no bigger than those counters, and keeps the rest
  if (rules.includes('CR 702.82a') && d.min === 0 && d.options.every((id) => controller(ctx, id) === ctx.me)) {
    const entering = /^As (.+?) enters, /.exec(d.prompt)?.[1];
    const eater = entering === undefined ? undefined : Object.values(ctx.view.objects).find((o) => o !== undefined && (o.zone === 'stack' || o.zone === 'battlefield') && ctx.chars(o.id)?.name === entering && (ctx.chars(o.id)?.keywords ?? []).some((k) => k.keyword === 'devour'));
    const n = eater === undefined ? 1 : Math.max(1, ...(ctx.chars(eater.id)?.keywords ?? []).filter((k) => k.keyword === 'devour').map((k) => qty(k.amount)));
    const plain = (id: ObjectId): boolean => (ctx.chars(id)?.abilities ?? []).every(({ def }) => def.kind === 'keyword');
    const small = (id: ObjectId): boolean => { const p = pt(ctx, id); return isType(ctx, id, 'Creature') && plain(id) && p.power <= n && p.toughness <= n; };
    return d.options.filter((id) => lostAnyway(ctx, id) || leavesAtEndStep(ctx, id) || small(id)).slice(0, d.max);
  }
  // "untap a creature you control" (White Plume Adventurer, CR 608.2d): a tapped one, the most valuable first; untapping an untapped one does nothing
  if (/\bto untap\b/.test(d.prompt) && d.max >= 1 && d.options.every((id) => controller(ctx, id) === ctx.me)) {
    const tapped = d.options.filter((id) => ctx.view.objects[id]?.tapped === true).sort((a, b) => value(ctx, b) - value(ctx, a));
    const rest = d.options.filter((id) => !tapped.includes(id));
    return [...tapped, ...rest].slice(0, Math.max(d.min, Math.min(d.max, tapped.length)));
  }
  // Bribery's search, a vote on the bot's own permanents, the bot's own things to give up (choices.ts)
  // CR 608.2d: "choose ... to put onto the battlefield (the rest go on the bottom of ...)" (Collected Company): where the cards not chosen go says
  // nothing about the chosen ones, so only the words before it say whether the choice is harmful
  // the source's name the question ends with ("(0 to 1, for Path to Exile)") says nothing about the choice: its "Exile" does not make it harmful
  const asked = d.prompt.replace(/ \(the rest go [^)]*\)/, '').replace(/, for [^()]*\)\.?$/, ').').replace(/ \(for [^()]*\)\.?$/, '.');
  const special = searchGains(ctx, d) ?? ownVote(ctx, d) ?? ownLosses(ctx, d, HARMFUL.test(asked));
  if (special !== undefined) return special;
  // station (CR 702.184a): the next creature of the turn's plan (station.ts)
  const station = rules.includes('CR 118.3') && d.min === 1 && d.max === 1 ? stationPick(ctx, d.prompt, d.options) : undefined;
  if (station !== undefined) return [station];
  // any other "Tap N creatures to pay for ..." (CR 118.3): the creatures that could not attack anyway first, then the least valuable
  if (rules.includes('CR 118.3') && d.min === d.max && !d.limit && /^Tap \d+ creatures? to pay for /.test(d.prompt) && d.options.every((id) => controller(ctx, id) === ctx.me && isType(ctx, id, 'Creature'))) {
    const busy = (id: ObjectId): number => (canTapToAttack(ctx, id) ? 1 : 0);
    return [...d.options].sort((a, b) => busy(a) - busy(b) || value(ctx, a) - value(ctx, b)).slice(0, d.min);
  }
  // crew and saddle (CR 702.122a, 702.171a): the fewest creatures that would not attack anyway, then the weakest (crew.ts)
  if ((rules.includes('CR 702.122a') || rules.includes('CR 702.171a')) && d.limit !== undefined && d.options.every((id) => controller(ctx, id) === ctx.me)) {
    const values = d.limit.values;
    const crew = crewers(ctx, d.options, d.limit.value, (id) => values[id] ?? 0);
    if (crew !== undefined && chooseObjectsLimitHolds(d, crew)) return crew;
  }
  // CR 701.38a: a vote for objects ("Vote for one of these") hurts the objects voted for when what happens to the one with the most votes does (Council's
  // Judgment exiles it; Custodi Squire returns it to its owner's hand from a graveyard): that sentence of the resolving object's text is read
  const top = rules.includes('CR 701.38a') && /(?:^|: )[Vv]ote for one of these\b/.test(d.prompt) ? stackTop(ctx) : null;
  // the bot's own "choose a land ..., then destroy those lands" (CR 608.2d): the choice is a harmful one even when the prompt does not say so
  const harmful = top !== null ? VOTE_HARM.test(oracleOf(ctx, top).split(/(?<=\.)\s+/).filter((x) => /most votes/i.test(x)).join(' '))
    : HARMFUL.test(asked) || (rules.includes('CR 608.2d') && choiceIsHarmful(ctx)) || bouncesOwnPermanent(ctx, d);
  // CR 601.2h, 702.66a (delve): when mana alone can't pay the spell (delveNeeded), cards of its own graveyard pay the generic mana its mana can't, the
  // least valuable first and the cards it can cast from its graveyard last (escape, flashback: CR 702.138a, 702.34a); otherwise none are exiled (the
  // generic rule below)
  if (harmful && ownCards && rules.includes('CR 601.2h') && / to pay part of /.test(d.prompt) && delveNeeded(ctx)) {
    const castable = (id: ObjectId): number => (ctx.chars(id)?.keywords.some((k) => FROM_GRAVEYARD.has(k.keyword)) ? 1 : 0);
    // the question's maximum is the generic mana of the total cost (CR 601.2f, 702.66b) unless the graveyard holds fewer cards
    const n = d.options.length > d.max ? Math.max(d.min, Math.min(d.max, delveShort(ctx, d.max))) : d.max;
    // a spell that grows for each instant and sorcery card exiled with it (Murktide Regent) is paid with those cards first
    const top = stackTop(ctx);
    const counts = top !== null && /for each instant and sorcery card exiled with it/i.test(oracleOf(ctx, top));
    const spell = (id: ObjectId): number => (counts && ctx.chars(id)?.types.some((t) => t === 'Instant' || t === 'Sorcery') ? 0 : 1);
    return [...d.options].sort((a, b) => castable(a) - castable(b) || spell(a) - spell(b) || value(ctx, a) - value(ctx, b)).slice(0, n);
  }
  // CR 118.3, 702.138a: a cost exiling a set number of the bot's own graveyard cards (escape: "Exile five other cards from your graveyard") keeps the
  // cards it can still cast or use from there (flashback, escape) for last, then the least valuable first
  if (harmful && ownCards && /^Exile (?:from your graveyard \d+\b|\d+ cards? from your graveyard\b)/.test(d.prompt) && d.min === d.max && d.limit === undefined
    && d.options.every((id) => ctx.view.objects[id]?.zone === 'graveyard')) {
    const castable = (id: ObjectId): number => (ctx.chars(id)?.keywords.some((k) => FROM_GRAVEYARD.has(k.keyword)) ? 1 : 0);
    return [...d.options].sort((a, b) => castable(a) - castable(b) || value(ctx, a) - value(ctx, b)).slice(0, d.min);
  }
  // CR 701.59a, 118.3: collect evidence and "exile cards from your graveyard with total mana value N or more": the cards needed for the total and no more,
  // the cards it can still cast from there last and the least value for each point of mana value first; a card of mana value 0 adds nothing and stays
  if (harmful && ownCards && d.limit?.stat === 'manaValue' && (d.limit.op === '>=' || d.limit.op === '>') && d.options.every((id) => ctx.view.objects[id]?.zone === 'graveyard')) {
    const limit = d.limit;
    const castable = (id: ObjectId): number => (ctx.chars(id)?.keywords.some((k) => FROM_GRAVEYARD.has(k.keyword)) ? 1 : 0);
    const mv = (id: ObjectId): number => limit.values[id] ?? 0;
    const order = d.options.filter((id) => mv(id) > 0).sort((a, b) => castable(a) - castable(b) || value(ctx, a) / mv(a) - value(ctx, b) / mv(b));
    const picked: ObjectId[] = [];
    for (const id of order) { if (picked.length >= d.min && chooseObjectsLimitHolds(d, picked)) break; picked.push(id); }
    if (picked.length >= d.min && picked.length <= d.max && chooseObjectsLimitHolds(d, picked)) {
      // a card the total holds without is given back, the most valuable first
      for (const id of [...picked].sort((a, b) => castable(b) - castable(a) || value(ctx, b) - value(ctx, a))) {
        const rest = picked.filter((x) => x !== id);
        if (rest.length >= d.min && chooseObjectsLimitHolds(d, rest)) picked.splice(picked.indexOf(id), 1);
      }
      return picked;
    }
  }
  const ownSearch = !harmful && /^Search your library\b/.test(d.prompt);
  const searchTop = ownSearch ? stackTop(ctx) : null;
  const keeps = searchTop !== null && keepsFoundCard(oracleOf(ctx, searchTop)); // a tutor: the card it can use now (tutor.ts)
  const score = (id: ObjectId): number => {
    const c = ctx.chars(id);
    // a land searched for from the bot's own library (CR 701.23a): one making a color its hand still needs over one of a color it has enough of
    const wanted = ownSearch && c ? colorsWanted(ctx, c) * 0.05 + (addsDomain(ctx, c) ? 0.05 : 0) : 0;
    const mine = (controller(ctx, id) ?? ctx.view.objects[id]?.owner) === ctx.me;
    // one of its own lands to sacrifice (Smallpox, Pox: CR 701.21a): one making a color its hand needs is kept over one of a color it has to spare
    const needed = harmful && mine && c && ctx.view.objects[id]?.zone === 'battlefield' ? colorsWanted(ctx, c, true) * 0.05 : 0;
    const plain = (ctx.view.objects[id] && c ? value(ctx, id) : 1) + landMana(ctx, id) * 0.01 + wanted + needed;
    const v = keeps ? tutorScore(ctx, id, d.options, plain) : plain;
    return harmful ? (mine ? -v * borrowed(ctx, id) * soonGone(ctx, id, d.prompt) : v / farFromCast(ctx, id)) : (mine ? v : -v);
  };
  const sorted = [...d.options].sort((a, b) => score(b) - score(a));
  const good = sorted.filter((id) => score(id) > 0).length;
  // a harmful choice among only an opponent's cards ("you may exile a nonland card from it", CR 608.2d) hurts that opponent: as many as it may, their best
  const theirsOnly = harmful && d.options.length > 0 && d.options.every((id) => { const o = ctx.view.objects[id]; return o !== undefined && o.owner !== ctx.me && (controller(ctx, id) ?? o.owner) !== ctx.me; });
  const n = Math.max(d.min, Math.min(d.max, harmful && !theirsOnly ? Math.min(good, d.min) : good));
  // convoke and improvise (CR 702.51a, 702.126a): only the creatures or artifacts its mana can't stand in for are tapped, the least valuable first, so
  // its blockers and attackers stay untapped when its lands can pay (tapPayersNeeded)
  const need = harmful ? undefined : tapPayersNeeded(ctx, d);
  const makesMana = need === undefined ? new Set<ObjectId>() : manaSourceIds(ctx);
  const last = (id: ObjectId): number => (makesMana.has(id) ? 1 : 0); // a permanent that makes mana is tapped last (tapPayersNeeded)
  const order = need === undefined ? sorted : [...d.options].sort((a, b) => last(a) - last(b) || value(ctx, a) - value(ctx, b));
  const m = need === undefined ? n : Math.min(n, need);
  const picked = convokes(d) ? convokers(ctx, d, order, m) : order.slice(0, Math.min(m, order.length));
  // edh-next-147: a limit of at least a total ("sacrifice creatures with total power 12 or more") adds the next choices, in the order above, until it holds
  if (d.limit !== undefined && (d.limit.op === '>=' || d.limit.op === '>')) {
    for (const id of sorted) { if (chooseObjectsLimitHolds(d, picked) || picked.length >= d.max) break; if (!picked.includes(id)) picked.push(id); }
    return picked;
  }
  // FAST5 T66: a decision with a total limit ("total mana value 4 or less") drops the lowest-valued choices until the limit holds
  while (picked.length > 0 && !chooseObjectsLimitHolds(d, picked)) picked.pop();
  // edh-d-85: a set that must hold N card types among them: the chosen ones if they do, else every option if they do and that many may be chosen, else none
  if (!chooseObjectsTypesHold(d, picked)) return d.options.length <= d.max && chooseObjectsTypesHold(d, d.options) && chooseObjectsLimitHolds(d, d.options) ? [...d.options] : d.min === 0 ? [] : picked;
  return picked;
}

/**
 * A spell card in an opponent's hand that their mana is far from casting (CR 202.3, 601.2f): its mana value less their mana sources (one more for a land
 * card in that hand, next turn's land drop, CR 305.2). Three or more short, its value is divided by that number, so the bot takes a card they can use soon
 * (a Lightning Bolt over an Emrakul with two lands out); 1 for anything else.
 */
const CHEAPER_KEYWORDS = new Set(['delve', 'convoke', 'improvise', 'affinity', 'emerge', 'evoke', 'dash', 'surge', 'spectacle', 'prowl', 'madness', 'miracle', 'suspend', 'foretell', 'ninjutsu', 'bestow', 'offering', 'assist', 'undaunted', 'blitz', 'plot', 'freerunning', 'cycling']);
function farFromCast(ctx: Ctx, id: ObjectId): number {
  const o = ctx.view.objects[id];
  const c = ctx.chars(id);
  if (!o || !c || o.zone !== 'hand' || o.owner === ctx.me || c.types.includes('Land')) return 1;
  // a card cast for less than its mana cost, or for no mana at all (delve, convoke, Force of Will's "rather than pay"; CR 118.9, 601.2f) is not far off
  if (c.keywords.some((k) => CHEAPER_KEYWORDS.has(k.keyword))) return 1;
  if (c.abilities.some(({ def }) => def.kind === 'static' && def.effects.some((e) => ['alternativeCost', 'costMod'].includes((e as { s?: string }).s ?? '')))) return 1;
  const landDrop = hand(ctx, o.owner).some((h) => h !== id && ctx.chars(h)?.types.includes('Land')) ? 1 : 0;
  const short = c.manaValue - availableMana(ctx, o.owner) - landDrop;
  return short >= 3 ? short : 1;
}

/**
 * "Return a permanent you control to its owner's hand" (Kor Skyfisher, Stonecloaker; CR 608.2d): every option is one of the bot's own permanents on the
 * battlefield, so the choice costs it something and the least valuable one goes back (a land it can play again), not the creature that just entered.
 */
function bouncesOwnPermanent(ctx: Ctx, d: ChooseObjectsDecision): boolean {
  return /\bto put into [^.]*\bhand\b/.test(d.prompt) && d.options.length > 0
    && d.options.every((id) => ctx.view.objects[id]?.zone === 'battlefield' && controller(ctx, id) === ctx.me);
}

/**
 * A permanent the bot controls that another player owns (Threaten, Control Magic; CR 108.4, 613.1b) is the one to give up first when it must lose one of
 * its permanents: it goes back to its owner sooner or later, and losing it costs that player the card. The factor its value is weighed by.
 */
function borrowed(ctx: Ctx, id: ObjectId): number {
  const o = ctx.view.objects[id];
  return o?.zone === 'battlefield' && o.owner !== ctx.me && controller(ctx, id) === ctx.me ? 0.25 : 1;
}

/**
 * The factor a permanent of the bot's own is weighed by when it must give one up: a quarter for one that leaves at the next end step anyway (Ball
 * Lightning, a creature Sneak Attack put in; CR 603.7), less for one that leaves something behind when it dies, when the choice puts it into the
 * graveyard (a sacrifice or a destruction; CR 701.21a, 701.8a, 603.10a).
 */
function soonGone(ctx: Ctx, id: ObjectId, prompt: string): number {
  if (leavesAtEndStep(ctx, id)) return 0.25;
  return /\b(sacrifice|destroy)/i.test(prompt) && diesValue(ctx, id) ? 0.8 : 1;
}

/**
 * "Sacrifice a creature: ... damage equal to the sacrificed creature's power" (Fling; CR 601.2h, 608.2h): the least valuable of these creatures whose
 * power deals an opponent the bot targets at least their life, so the spell wins the game. Undefined when none does (the cheapest one is paid as usual).
 */
function lethalSacrifice(ctx: Ctx, options: readonly ObjectId[]): ObjectId | undefined {
  const top = stackTop(ctx);
  if (top === null || ctx.view.objects[top]?.controller !== ctx.me) return undefined;
  const kills = (id: ObjectId): boolean => (damageIfSacrificed(ctx, top, id) ?? []).some(({ target, amount }) =>
    target.kind === 'player' && target.id !== ctx.me && amount >= life(ctx, target.id));
  return [...options].sort((a, b) => value(ctx, a) - value(ctx, b)).find(kills);
}

/**
 * The mana a land makes in one activation, and a little for each color it can make (CR 305.6, 106.1): it orders lands of equal value, so the one making
 * two mana (Dimir Aqueduct) is kept over a basic land. A land with no mana ability is kept for what else it does (Glacial Chasm, Maze of Ith), over a
 * basic land, and the source of the resolving object (the Chasm asking for a land) above all. 0 for anything but a land.
 */
function landMana(ctx: Ctx, id: ObjectId): number {
  const c = ctx.chars(id);
  if (!c || !c.types.includes('Land')) return 0;
  const top = stackTop(ctx);
  if (top !== null && (ctx.view.objects[top]?.stack as { sourceId?: ObjectId } | undefined)?.sourceId === id) return 5;
  let most = colorsMade(c).length > 0 ? 1 : 0;
  for (const ab of c.abilities) {
    const d = ab.def;
    if (d.kind !== 'activated' || !d.isMana) continue;
    for (const st of d.effect.steps) if (st.op === 'addMana') most = Math.max(most, (st.units ?? [['C']]).length);
  }
  return most === 0 ? 1.5 : most + colorsMade(c).length * 0.1;
}

/**
 * CR 601.2h, 702.51a, 702.126a: how many of the bot's own objects a "Tap untapped ... to pay part of <spell>" choice must tap: the spell's total cost (its
 * mana value, or the question's maximum when a tax makes it higher) less the mana its other sources and its mana pool can make, and at least one for each
 * colored symbol none of those sources can make. Undefined when the answer is not known that way (mana can't be spent on the spell, an ability's cost).
 */
function tapPayersNeeded(ctx: Ctx, d: ChooseObjectsDecision): number | undefined {
  if (!(d.rules ?? []).includes('CR 601.2h') || !/^Tap untapped .* to pay part of /.test(d.prompt)) return undefined;
  if (!d.options.every((id) => controller(ctx, id) === ctx.me)) return undefined;
  const top = stackTop(ctx);
  const o = top !== null ? ctx.view.objects[top] : undefined;
  if (top === null || o?.stack?.kind !== 'spell' || /can't spend mana to cast/i.test(oracleOf(ctx, top))) return undefined;
  const mv = ctx.chars(top)?.manaValue;
  if (mv === undefined) return undefined;
  const offered = new Set(d.options);
  let mana = ctx.view.players.find((p) => p.id === ctx.me)?.manaPool.length ?? 0;
  let offeredMana = 0;
  const made = new Set<string>();
  const makers = new Map<string, number>(); // how many of the other sources can make each color
  try {
    for (const src of manaSources(ctx.state, ctx.me)) {
      const modes = src.modes.filter((x) => !x.sacrifices);
      if (modes.length === 0) continue;
      if (offered.has(src.objectId)) { offeredMana += Math.max(1, ...modes.map((x) => x.units.length)); continue; }
      mana += Math.max(1, ...modes.map((x) => x.units.length));
      const colors = new Set<string>();
      for (const x of modes) for (const u of x.units) for (const t of u) { made.add(t); colors.add(t); }
      for (const c of colors) makers.set(c, (makers.get(c) ?? 0) + 1);
    }
  } catch { return undefined; }
  const cost = ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.manaCost ?? [];
  // each colored symbol beyond the sources that make its color ({G}{G} with one Forest) is paid by a creature
  const wanted = new Map<string, number>();
  for (const x of cost) if (x.kind === 'colored') wanted.set(x.color, (wanted.get(x.color) ?? 0) + 1);
  const short = [...wanted].reduce((n, [c, k]) => n + Math.max(0, k - (makers.get(c) ?? 0)), 0);
  const unmade = short + cost.filter((x) => x.kind === 'monoHybrid' ? !made.has(x.color) : x.kind === 'hybrid' ? !x.colors.some((c) => made.has(c)) : false).length;
  const total = Math.max(mv, d.max);
  // an offered permanent that also makes mana (an artifact land, a mana creature) pays as mana instead when the others offered cover the rest: it is
  // tapped last (the order in `chooseObjects`), so it can still pay a colored symbol (improvise pays only generic mana, CR 702.126a)
  const others = d.options.filter((id) => !manaSourceIds(ctx).has(id)).length;
  const fewer = Math.max(0, total - mana - offeredMana, unmade);
  return fewer <= others ? fewer : Math.max(0, total - mana, unmade);
}

/** The bot's permanents with a mana ability it can use now (CR 605.1a). */
function manaSourceIds(ctx: Ctx): Set<ObjectId> {
  try { return new Set(manaSources(ctx.state, ctx.me).filter((src) => src.modes.some((x) => !x.sacrifices)).map((src) => src.objectId)); } catch { return new Set(); }
}

/** CR 702.51a, 601.2h: the convoke choice of a spell's cost ("each pays for {1} or for one mana of that creature's color"). */
const convokes = (d: ChooseObjectsDecision): boolean => (d.rules ?? []).includes('CR 601.2h') && / to pay part of /.test(d.prompt) && /that creature's color/.test(d.prompt);

/**
 * CR 702.51a, 601.2h: the creatures to tap for convoke, `n` of them at most. Each colored symbol of the spell's mana cost gets a creature of one of its colors
 * when one can be found (a matching over all the options, so a creature of two colors is not spent on a symbol another creature could pay); the rest are
 * the first of `order` and pay generic mana, as many as the engine's offer leaves for generic mana (its `max` counts every symbol the creatures can still
 * pay, the cost changes included, so `max` less the colored symbols is the generic mana left). The answer lists creatures of one matching color first,
 * then those of more, then the others: the engine pays each chosen creature in turn, a symbol of its color first (rules/payment-options.ts).
 */
function convokers(ctx: Ctx, d: ChooseObjectsDecision, order: readonly ObjectId[], n: number): ObjectId[] {
  const top = stackTop(ctx);
  const o = top !== null ? ctx.view.objects[top] : undefined;
  const cost = o?.stack?.kind === 'spell' ? ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.manaCost : undefined;
  if (!cost) return order.slice(0, Math.min(n, order.length));
  const symbols: string[][] = [];
  for (const m of cost) {
    if (m.kind === 'colored' || m.kind === 'monoHybrid') symbols.push([m.color]);
    else if (m.kind === 'hybrid') symbols.push([...m.colors]);
  }
  const colorsOf = (id: ObjectId): string[] => (ctx.chars(id)?.colors ?? []) as string[];
  // a matching of symbols to creatures (augmenting paths), the creatures tried in `order`
  const holder = new Map<ObjectId, number>();
  const assign = (sym: number, seen: Set<ObjectId>): boolean => {
    for (const id of order) {
      if (seen.has(id) || !colorsOf(id).some((c) => symbols[sym]!.includes(c))) continue;
      seen.add(id);
      const had = holder.get(id);
      if (had === undefined || assign(had, seen)) { holder.set(id, sym); return true; }
    }
    return false;
  };
  for (let i = 0; i < symbols.length; i++) assign(i, new Set());
  const colored = order.filter((id) => holder.has(id)).slice(0, n);
  // the rest pay generic mana: at most the cost's generic part (its mana value, X included, less its colored symbols), never more than the question allows
  const genericPart = Math.max(0, (top !== null ? ctx.chars(top)?.manaValue ?? 0 : 0) - symbols.length, d.max - symbols.length);
  const generic = Math.max(0, Math.min(n - colored.length, d.max - colored.length, genericPart));
  const rest = order.filter((id) => !holder.has(id)).slice(0, generic);
  const matching = (id: ObjectId): number => colorsOf(id).filter((c) => symbols.some((cs) => cs.includes(c))).length;
  return [...[...colored].sort((a, b) => matching(a) - matching(b)), ...rest];
}

/** The objects to keep: the bot's own cards in hand are the ones it would not shed; otherwise its most valuable permanents and an opponent's least. */
function objectsToKeep(ctx: Ctx, d: ChooseObjectsDecision, ownCards: boolean): ObjectId[] {
  if (ownCards && d.options.every((id) => ctx.view.objects[id]?.zone === 'hand')) {
    const shed = new Set(cardsToShed(ctx, d.options, Math.max(0, d.options.length - d.max)));
    return d.options.filter((id) => !shed.has(id)).slice(0, d.max);
  }
  const score = (id: ObjectId): number => {
    const v = (ctx.view.objects[id] && ctx.chars(id) ? value(ctx, id) : 1) + landMana(ctx, id) * 0.01;
    return (controller(ctx, id) ?? ctx.view.objects[id]?.owner) === ctx.me ? v : -v;
  };
  const sorted = [...d.options].sort((a, b) => score(b) - score(a));
  const n = Math.max(d.min, Math.min(d.max, sorted.filter((id) => score(id) > 0).length));
  const picked = sorted.slice(0, Math.min(n, sorted.length));
  return chooseObjectsLimitHolds(d, picked) ? picked : keptWithinLimit(d, sorted, picked, score);
}

/**
 * A total limit on what is kept ("creatures with total power 4 or less", Slaughter the Strong, CR 608.2d): the set of the wanted ones (`picked`) worth
 * the most in all that keeps the limit and the decision's count, by trying every set when they are few, else the most valuable first while they fit.
 */
function keptWithinLimit(d: ChooseObjectsDecision, sorted: readonly ObjectId[], picked: readonly ObjectId[], score: (id: ObjectId) => number): ObjectId[] {
  const fits = (set: readonly ObjectId[]): boolean => set.length >= d.min && set.length <= d.max && chooseObjectsLimitHolds(d, set);
  let best: ObjectId[] | null = null;
  let bestScore = -Infinity;
  if (picked.length <= 12) {
    for (let mask = 0; mask < 1 << picked.length; mask++) {
      const set = picked.filter((_, i) => (mask & (1 << i)) !== 0);
      const total = set.reduce((t, id) => t + score(id), 0);
      if (total > bestScore && fits(set)) { best = set; bestScore = total; }
    }
  } else {
    const set: ObjectId[] = [];
    for (const id of picked) if (chooseObjectsLimitHolds(d, [...set, id])) set.push(id);
    if (fits(set)) best = set;
  }
  if (best !== null) return best;
  // fewer than the minimum fit among the wanted ones: the others are added, the most valuable first, while the limit holds
  const set: ObjectId[] = [];
  for (const id of sorted) if (set.length < d.max && chooseObjectsLimitHolds(d, [...set, id])) set.push(id);
  return set;
}

/**
 * Delve is needed when mana can't pay the spell being cast ("You can't spend mana to cast this spell", Hogaak) or the bot's mana is less than its mana
 * value; otherwise the bot pays with mana and keeps its graveyard (flashback, threshold, reanimation).
 */
function delveNeeded(ctx: Ctx): boolean {
  const top = stackTop(ctx);
  if (top === null) return true;
  if (/can't spend mana to cast/i.test(oracleOf(ctx, top))) return true;
  return availableMana(ctx, ctx.me) < (ctx.chars(top)?.manaValue ?? Infinity);
}

/** Keywords that let the bot cast or use a card from its graveyard (CR 702.34a, 702.138a, 702.84a, 702.81a, 702.133a, 702.128a, 702.146a, 702.141a). */
/**
 * How much generic mana delve must pay (CR 702.66a): the generic mana of the total cost (`generic`, CR 601.2f) less what the bot's mana can pay beyond the
 * rest of its cost; all of it when mana can't be spent on it.
 */
function delveShort(ctx: Ctx, generic: number): number {
  const top = stackTop(ctx);
  if (top === null || /can't spend mana to cast/i.test(oracleOf(ctx, top))) return generic;
  const cost = ctx.chars(top)?.manaCost ?? [];
  if (cost.some((m) => m.kind === 'variable')) return generic;
  const rest = cost.filter((m) => m.kind !== 'generic').length;
  return Math.max(0, generic - Math.max(0, availableMana(ctx, ctx.me) - rest));
}

function best(ctx: Ctx, ids: readonly ObjectId[]): ObjectId {
  return [...ids].sort((a, b) => value(ctx, b) - value(ctx, a) || (ctx.view.objects[a]?.tapped ? 1 : 0) - (ctx.view.objects[b]?.tapped ? 1 : 0))[0]!;
}

// ---- replacement effects --------------------------------------------------------------------------------------------------------

/** The replacement effects of the objects named `name` (on the battlefield or in the bot's graveyard), with their controllers. */
function replacementsNamed(ctx: Ctx, name: string): { body: Record<string, unknown>; ev?: string; mine: boolean }[] {
  const ids = [...ctx.view.zones.battlefield, ...(ctx.view.zones.graveyard[ctx.me] ?? [])];
  const out: { body: Record<string, unknown>; ev?: string; mine: boolean }[] = [];
  for (const id of ids) {
    const o = ctx.view.objects[id];
    if (!o || ctx.view.defs[o.defId]?.name !== name) continue;
    for (const ab of ctx.chars(id)?.abilities ?? []) {
      if (ab.def.kind !== 'static') continue;
      for (const e of ab.def.effects) {
        const r = e as { s?: string; body?: Record<string, unknown>; replaces?: { ev?: string } };
        if (r.s === 'replace' && r.body) out.push({ body: r.body, ...(r.replaces?.ev !== undefined ? { ev: r.replaces.ev } : {}), mine: controller(ctx, id) === ctx.me });
      }
    }
  }
  return out;
}

/**
 * CR 616.1: the player affected chooses the order of the replacement effects, so the bot takes the order that leaves it best off: damage reduced or
 * prevented before it is multiplied, and a cap ("it deals 2 damage instead") last; a plain change of destination before one with a follow-up (a void counter
 * that lets the opponent play the card). Ties keep the engine's order.
 */
function replacementFirst(ctx: Ctx, options: readonly { id: string; label: string }[]): string {
  // the source's name ends at the first ": " after which no card of that name is in play ("Circle of Protection: Red: prevent ...")
  const nameOf = (label: string): string => {
    // options of several controllers name whose each is: "Furnace of Rath (yours): ...", "Furnace of Rath (Alice's): ..." (effects/propose.ts#labelsOf)
    const parts = label.replace(/ \((?:yours|[^()]*'s)\)(?=: )/, '').split(': ');
    for (let i = parts.length - 1; i >= 1; i--) { const n = parts.slice(0, i).join(': '); if (replacementsNamed(ctx, n).length > 0) return n; }
    return parts[0] ?? '';
  };
  const rank = (label: string): number => {
    const all = replacementsNamed(ctx, nameOf(label));
    if (all.length === 0) return 1;
    // a source with several replacement effects (Gisela, Blade of Goldnight): the label says which one is offered
    const r = all.length > 1 && /prevent/i.test(label) ? all.find((x) => x.body['b'] === 'prevent') ?? all[0]! : all[0]!;
    const b = r.body;
    if (b['b'] === 'prevent') return 0;
    if (b['b'] === 'modify') {
      const amount = b['amount'] as { mul?: number; set?: unknown; add?: unknown } | undefined;
      if (amount?.mul !== undefined) return amount.mul > 1 ? 2 : 0;
      if (amount?.set !== undefined) return 3;
      if (amount?.add !== undefined) return /"op":"-"|-\d/.test(JSON.stringify(amount.add)) ? 0 : 2;
      if (b['destination'] !== undefined) return b['then'] !== undefined && !r.mine ? 1.5 : 1;
    }
    return 1;
  };
  // several dredge cards in its graveyard offer to replace one draw (CR 702.52a, 616.1): of those whose mill its library can spare, the biggest dredge
  // (the most cards for its graveyard), then the most valuable card, comes back
  const dredges = options.map((o) => ({ o, n: Number(/: Dredge (\d+)$/.exec(o.label)?.[1] ?? NaN), id: /^foreign:([^:]+):/.exec(o.id)?.[1] }));
  if (options.length > 1 && dredges.every((x) => !Number.isNaN(x.n) && x.id !== undefined && ctx.view.objects[x.id]?.zone === 'graveyard')) {
    const safe = dredges.filter((x) => safeToDraw(ctx, x.n));
    if (safe.length > 0) return safe.sort((a, b) => b.n - a.n || value(ctx, b.id!) - value(ctx, a.id!))[0]!.o.id;
  }
  // several umbra armor Auras on one permanent (CR 702.89a, 616.1): the one applied is destroyed, so the least valuable Aura goes
  const umbras = options.map((o) => ({ o, id: /^foreign:([^:]+):/.exec(o.id)?.[1] }));
  const isUmbra = (id: string | undefined): boolean => id !== undefined && ctx.view.objects[id]?.zone === 'battlefield'
    && (ctx.chars(id)?.abilities ?? []).some((ab) => ab.def.kind === 'static' && ab.def.effects.some((e) => (e as { body?: { b?: string } }).body?.b === 'umbraArmor'));
  if (options.length > 1 && umbras.every((x) => isUmbra(x.id))) return umbras.sort((a, b) => value(ctx, a.id!) - value(ctx, b.id!))[0]!.o.id;
  // a life gain the bot's own options say the end of ("(This first: you lose 3 life in all.)", effects/propose.ts#lifeGainOutcomes): the most life wins
  const lifeEnd = (label: string): number | null => {
    const m = /\(This first: you (?:(gain no life)|(gain|lose) (\d+) life in all)\.\)$/.exec(label);
    return m === null ? null : m[1] !== undefined ? 0 : (m[2] === 'gain' ? 1 : -1) * Number(m[3]);
  };
  const ends = options.map((o) => lifeEnd(o.label));
  if (ends.every((x) => x !== null)) return options[ends.indexOf(Math.max(...(ends as number[])))]!.id;
  let best = options[0]!;
  let bestRank = rank(best.label);
  for (const o of options.slice(1)) { const k = rank(o.label); if (k < bestRank) { best = o; bestRank = k; } }
  return best.id;
}

// ---- yes / no -------------------------------------------------------------------------------------------------------------------

/**
 * "As <land> enters, you may pay N life. If you don't, it enters tapped." (CR 614.12a, 118.12; shock lands, the land face of a modal double-faced card):
 * the life is paid only when the land's mana, untapped, lets a card in hand be cast this turn that the bot's mana can't pay now. In the bot's own turn
 * before its end step any such card counts; otherwise (a fetch land cracked in another player's turn or in the end step) only an instant or a card with
 * flash does, since the land untaps in the bot's next untap step anyway. For a land whose colors are not known, it is paid.
 */
function untappedUseful(ctx: Ctx, prompt: string): boolean {
  const name = /^As (.+) enters, you may pay/.exec(prompt)?.[1];
  const s = ctx.view.turn.step;
  if (name === undefined) return true;
  const sorcerySpeed = ctx.view.turn.activePlayer === ctx.me && s !== 'end' && s !== 'cleanup';
  let entering: ObjectId | undefined;
  let made: string[] = [];
  for (const o of Object.values(ctx.view.objects)) {
    const def = o.owner === ctx.me && o.zone !== 'battlefield' ? ctx.view.defs[o.defId] : undefined;
    const i = def?.faces.findIndex((f) => f.name === name) ?? -1;
    if (def && i >= 0) { entering = o.id; made = colorsMade(faceChars(def, i)); break; }
  }
  if (entering === undefined || made.length === 0) return true;
  const units = manaUnits(ctx);
  return hand(ctx, ctx.me).some((h) => {
    if (h === entering) return false;
    const c = ctx.chars(h);
    if (!c || c.types.includes('Land') || !c.manaCost || c.manaCost.length === 0) return false;
    if (!sorcerySpeed && !c.types.includes('Instant') && !kwOf(ctx, h, 'flash')) return false;
    return !payable(units, c.manaCost) && payable([...units, made], c.manaCost);
  });
}

/** The bot's attacker named in a "Divide N combat damage from <name> among ..." prompt is blocked (CR 509.1h). */
function blockedDivider(ctx: Ctx, prompt: string): boolean {
  const name = /^Divide \d+ combat damage from (.*) among /.exec(prompt)?.[1];
  return (ctx.view.combat?.attackers ?? []).some((a) => a.blocked && controller(ctx, a.id) === ctx.me && ctx.chars(a.id)?.name === name);
}

/** `null` = cancel the action being taken (CR 734.1). */
/**
 * The bot's creature spell being cast whose kicker only buys a boost to its controller's creatures for this turn on entering ("When ~ enters, if it was
 * kicked, creatures you control get +1/+0 and gain haste until end of turn", Goblin Bushwhacker; CR 702.33d, 603.4, 611.2a): that boost, or null.
 */
function kickedTurnBoost(ctx: Ctx): { id: ObjectId; power: number; toughness: number; keywords: string[] } | null {
  const id = stackTop(ctx);
  const c = id !== null && controller(ctx, id) === ctx.me ? ctx.chars(id) : undefined;
  if (!c || !c.types.includes('Creature')) return null;
  const kicked = c.abilities.filter(({ def: a }) => JSON.stringify(a).includes('"kicked":true'));
  if (kicked.length !== 1) return null;
  const a = kicked[0]!.def;
  if (a.kind !== 'triggered' || (a.interveningIf as { cond?: string } | undefined)?.cond !== 'wasCast') return null;
  if (!a.trigger.on.every((e) => e.ev === 'zoneChange' && e.subject?.self === true && e.to === 'battlefield')) return null;
  let power = 0, toughness = 0;
  const keywords: string[] = [];
  for (const st of a.effect.steps as { op: string; duration?: { d?: string }; effects?: { s?: string; affects?: { ref?: string; filter?: { types?: string[]; controller?: string } }; mods?: { layer?: unknown; power?: number; toughness?: number; add?: { kind?: string; keyword?: string }[] }[] }[] }[]) {
    if (st.op !== 'effect' || st.duration?.d !== 'endOfTurn') return null;
    for (const e of st.effects ?? []) {
      const f = e.affects?.filter;
      if (e.s !== 'continuous' || e.affects?.ref !== 'each' || f?.controller !== 'you' || !(f.types ?? []).includes('Creature')) return null;
      for (const m of e.mods ?? []) {
        if (m.layer === '7c') { power += m.power ?? 0; toughness += m.toughness ?? 0; continue; }
        if (m.layer === 6 && (m.add ?? []).every((x) => x.kind === 'keyword' && typeof x.keyword === 'string')) { keywords.push(...(m.add ?? []).map((x) => x.keyword!)); continue; }
        return null;
      }
    }
  }
  return { id: id!, power, toughness, keywords };
}

/**
 * Whether paying that kicker gets used: before combat on the bot's own turn, with a creature (the spell's own among them, with haste) that would attack
 * boosted or an attack that is lethal (attack.ts#boostedAttackWorthIt). Otherwise the kicker's mana stays for another spell (CR 601.2b, 118.8).
 */
function kickedBoostAttacks(ctx: Ctx): boolean {
  const b = kickedTurnBoost(ctx);
  if (!b || !isMyTurn(ctx) || !['upkeep', 'draw', 'main1', 'beginningOfCombat'].includes(ctx.view.turn.step) || (ctx.view.combat?.attackers.length ?? 0) > 0) return false;
  return boostedAttackWorthIt(ctx, () => b, [b.id]);
}

function yesNo(ctx: Ctx, d: YesNoDecision): boolean | null {
  const p = d.prompt;
  const rules = d.rules ?? [];
  // The bot never pays or attests anything by hand ("Confirm: <restriction>", CR 602.5b; "Pay this cost by hand", CR 118.3). Answering "no" would only be
  // rejected (the engine wants a cancel), so it cancels the action instead, and the planner moves on to its next play.
  if (/by hand|I paid it|^Confirm:/i.test(p) || d.yesLabel === 'I paid it') return d.cancellable ? null : false;
  // A condition the engine does not understand (CR 608.2c, `{cond:'ask'}`): the bot can't know, and a guess could cheat; "no" leaves the effect undone.
  if (rules.includes('CR 608.2c')) return false;
  // "loses 3 life unless that player sacrifices ... or discards ..." of another player's effect: the cheaper of paying and not (choices.ts)
  if (rules.includes('CR 118.12a')) {
    const top = stackTop(ctx);
    const pay = top !== null ? unlessPay(ctx, p, programOf(stackAbility(ctx, top))) : undefined;
    if (pay !== undefined) return pay;
  }
  // the question itself, not the card's words quoted after it ("... pay {2}? (... You may choose new targets for the copy.)", Rings of Brighthearth)
  if (/choose new targets/i.test(p.replace(/ \(.*\)$/, ''))) return retargetCopy(ctx, p);
  // edh-k-2 (Butcher Orgg's optional division, CR 510.1a, 510.1c): a blocked attacker divides, so what its blockers don't need goes to the player;
  // unblocked, it all goes to the player the usual way
  if (/^Divide .* combat damage/i.test(p)) return blockedDivider(ctx, p);
  if (/enters tapped either way/i.test(p)) return false; // paying would not make it enter untapped
  if (/enters tapped/i.test(p) && /life/i.test(p)) return life(ctx, ctx.me) > 10 && untappedUseful(ctx, p);
  if (rules.includes('CR 702.174a')) return promiseGift(ctx, p);
  if (rules.includes('CR 702.104a') && /^Tribute \d+:/.test(p)) return payTribute(ctx, p); // the opponent's creature keeps the counters (readings.ts)
  if (rules.includes('CR 701.30a') && /^Clash(?: \(.*\))?: /.test(p)) return clashBottom(ctx, p); // a card the bot wants to draw stays on top
  if (rules.includes('CR 118.8') && /^Pay the .+ cost .*for .+\?$/.test(p) && optionalLoss(ctx, p) > CHEAP_OPTIONAL_LOSS) return false; // not a real permanent or card for a bonus (casualty, bargain)
  if (rules.includes('CR 702.33a') && kickedTurnBoost(ctx) !== null) return ctx.cancels === 0 && kickedBoostAttacks(ctx);
  if (/Pay the .* cost for/i.test(p)) return ctx.cancels === 0; // an optional additional cost: try it once; after a cancelled attempt, cast without it
  // the opening hand question before keeping (Serum Powder): the bot exiles a hand it would not keep, a new hand of the same size instead of a mulligan
  if (rules.includes('CR 103.5')) return !keepHand(ctx, { ...ctx.decision, kind: 'mulligan', handSize: hand(ctx, ctx.me).length - 1, mulligans: 0 } as MulliganDecision);
  if (rules.includes('CR 701.55')) return villainousFirst(ctx); // a villainous choice: the option that costs the bot less (CR 701.55a)
  if (rules.includes('CR 608.2d') && REPEAT.test(p)) return repeatProcess(ctx, p);
  const bid = /: the high bid is (\d+) life \(.*\)\. Top it\?$/.exec(p);
  if (bid !== null && rules.includes('CR 608.2d')) return Number(bid[1]) + 1 <= bidCeiling(ctx);
  if (rules.includes('CR 608.2g') && declinesOwnCast(ctx, p) === false) return false; // a miracle that would do nothing now (miracle.ts)
  if (rules.includes('CR 608.2g') && declinesFreeCast(ctx, p) === false) return false; // a free spell that would do nothing or hurt the bot (miracle.ts)
  if (/: do you shuffle your library\?$/.test(p)) {
    const shuffle = shuffleOwnLibrary(ctx); // a top card the bot put back itself (Ponder)
    if (shuffle !== undefined) return shuffle;
  }
  if (/: do you put .+ into your graveyard\?$/.test(p)) {
    const away = topCardToGraveyard(ctx, p); // the explored card it can cast from its graveyard (Think Twice): into the graveyard (topcards.ts)
    if (away !== undefined) return away;
  }
  if (rules.includes('CR 608.2d') || rules.includes('CR 603.5')) return mayDo(ctx, p);
  if (rules.includes('CR 118.12')) {
    // the payment that lets a chain spell be copied ("you may pay {R}{R}. If you do, you may copy this spell"): not when the copy is worth nothing
    const top = stackTop(ctx);
    if (copiesThisSpell(ctx, top) && !copyWorthIt(ctx, top, stackSummary(ctx, top))) return false;
    // the payment that copies the ability the bot just activated (Rings of Brighthearth, CR 707.10): not when the copy is worth nothing (an equip again)
    const copied = top !== null ? activatedCopied(ctx, top) : null;
    if (copied !== null && copyWorth(ctx, copied) <= 0) return false;
    // "you may pay {U}{R}. If you do, copy that spell" (Riku of Two Reflections): not for a copy that, on the same target, only spoils the spell
    const spell = top !== null && paysToCopy(ctx, top) ? spellBeingCopied(ctx) : undefined;
    if (spell !== undefined && removalWasted(ctx, spell) && !freshRemovalTarget(ctx, spell)) return false;
  }
  // "pay ...?" (CR 118.12, 118.12a): not life the bot would not survive or can't spare, not a sacrifice worth more than what it keeps (own.ts)
  if (rules.some((r) => r.startsWith('CR 118.12'))) {
    const pay = payWorthIt(ctx);
    if (pay !== undefined) return pay;
  }
  // "apply this effect?" of an optional replacement (CR 616.1, 609.3): a skipped draw only when drawing would deck the bot; dredge only when the cards it
  // mills leave enough to draw (CR 702.52a, 121.4)
  if (rules.includes('CR 616.1') && rules.includes('CR 609.3')) {
    // the question is "<source>: apply this effect?" or "<source>: <the ability's words> Do you?" (or "Apply this effect?"); a name can hold ": " itself, so
    // each prefix before a ": " is tried as the source's name
    const names = /(?:\bapply this effect|\bDo you)\?$/i.test(p) ? [...p.matchAll(/: /g)].map((m) => p.slice(0, m.index)) : [];
    for (const name of names) {
      const dredge = [...(ctx.view.zones.graveyard[ctx.me] ?? [])].map((id) => ({ id, c: ctx.chars(id) })).find((x) => ctx.view.defs[ctx.view.objects[x.id]?.defId ?? '']?.name === name)?.c?.abilities
        .find((a) => a.def.kind === 'keyword' && a.def.keyword === 'dredge');
      if (dredge && dredge.def.kind === 'keyword') return safeToDraw(ctx, Number((dredge.def as { amount?: number }).amount ?? 0));
      if (replacementsNamed(ctx, name).some((r) => r.body['b'] === 'skip' && r.ev === 'draw')) return !safeToDraw(ctx, 1);
    }
  }
  if (rules.includes('CR 705.2')) {
    const flip = flipAgain(ctx, p);
    if (flip !== undefined) return flip;
  }
  return true; // "pay ...?" to save the bot's own spell, "apply this effect?": the bot's choices are good for the bot
}

/** The most an optional additional cost that sacrifices or discards may take from the bot (a Treasure, a Clue, a spare token), in `value` terms. */
const CHEAP_OPTIONAL_LOSS = 2;

/**
 * What the optional additional cost a "Pay the <name> cost for <spell>?" question asks about takes from the bot: the cheapest permanents it would sacrifice
 * or cards it would discard (CR 601.2b, 118.8; casualty CR 702.153a, bargain CR 702.166a, "Kicker--Sacrifice a creature"), weighed as its own; 0 for a
 * cost of mana or life only, or when the spell on top of the stack is not the bot's.
 */
function optionalLoss(ctx: Ctx, prompt: string): number {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return 0;
  const c = ctx.chars(top);
  if (!c) return 0;
  const label = (name: string | undefined): string => (name === undefined ? 'additional' : name.replace(/:\d+$/, '').replace(/([a-z])([A-Z])/g, '$1 $2')).toLowerCase();
  const asked = prompt.toLowerCase();
  const option = castOptionsOf(c).additional.find((o) => o.optional && !o.repeatable && asked.startsWith(`pay the ${label(o.name)} cost`)
    && (o.cost.other ?? []).some((part) => part.kind === 'sacrifice' || part.kind === 'discard'));
  if (!option) return 0;
  const loss = costPartsLoss(ctx, option.cost, top);
  return loss === Infinity ? Infinity : loss * OWN;
}

/**
 * "Flip again?" of a coin flipped until a loss or a stop (CR 705.2). With "if you lose a flip, ~ has no effect" (Fiery Gambit) the next flip risks every
 * win so far, so the bot stops after its first won flip. With doubling life stakes (Game of Chaos: the winner of a flip decides) a flip is even odds, so
 * the bot flips on only when winning it is lethal to the opponent and losing it is not lethal to the bot (CR 704.5a).
 */
function flipAgain(ctx: Ctx, prompt: string): boolean | undefined {
  if (/won \d+ flips? in a row\. Flip again\?$/.test(prompt)) {
    const top = stackTop(ctx);
    const voids = top !== null && JSON.stringify(programOf(stackAbility(ctx, top)) ?? null).includes('"lostVoids":true');
    return voids ? false : undefined;
  }
  const stakes = /^Flip again\?(?: \(the life stakes double to (\d+)\))?$/.exec(prompt);
  if (stakes === null) return undefined;
  const next = Number(stakes[1] ?? 1);
  const top = stackTop(ctx);
  const target = top !== null ? (ctx.view.objects[top]?.stack?.targets ?? []).flat().find((t) => t.kind === 'player' && t.id !== ctx.me)?.id : undefined;
  return life(ctx, target ?? ctx.opp) <= next && life(ctx, ctx.me) > next;
}

/**
 * A gift (CR 702.174a): the opponent gets it when the spell resolves, whatever the promised bonus does. An extra turn (CR 500.7) outweighs any bonus but
 * one that saves the bot from the attack it faces now (Perch Protection: its permanents phase out and its life can't change), so it is promised only then;
 * a smaller gift (a card, a Food, a tapped Fish) is promised, as before.
 */
function promiseGift(ctx: Ctx, prompt: string): boolean {
  const name = /^Promise an opponent a gift for (.+)\?$/.exec(prompt)?.[1];
  const def = Object.values(ctx.view.defs).find((x) => x?.name === name);
  const gift = def?.faces.flatMap((f) => f.abilities).find((a) => a.kind === 'keyword' && a.keyword === 'gift');
  const quality = gift?.kind === 'keyword' ? String((gift as { quality?: unknown }).quality ?? '') : '';
  if (!/extra turn/i.test(quality)) return true;
  const attackers = ctx.view.combat?.attackers.filter((a) => a.defendingPlayer === ctx.me) ?? [];
  return attackers.reduce((n, a) => n + pt(ctx, a.id).power, 0) >= life(ctx, ctx.me);
}

const REPEAT = /^(.*): repeat this process\?(?: Those cards: .*)?$/;

/**
 * "You may repeat this process any number of times" (CR 608.2c, 608.2d): each "yes" runs the process once more, and only "no" ends the resolution. The
 * bot repeats only a process that puts cards into its own hand (Ad Nauseam), a few times, while its life and library can spare it (CR 119.4, 121.4): a
 * repeat it can't weigh (a sacrifice, a discard at random, more cards exiled, a payment of life for nothing) is declined, so the loop always ends.
 */
function repeatProcess(ctx: Ctx, prompt: string): boolean {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return false;
  if (!/\bput (that card|it|them|those cards) into your hand\b/i.test(oracleOf(ctx, top))) return false;
  const source = REPEAT.exec(prompt)?.[1] ?? '';
  const name = ctx.view.players.find((pl) => pl.id === ctx.me)?.name ?? ctx.me;
  const turn = ctx.view.turn.number;
  const done = ctx.view.log.filter((e) => e.turn === turn && e.text === `${name} repeats the process (${source}).`).length;
  // the next card can cost as much life as the biggest mana value among the bot's own cards it has seen (its library holds the rest of that deck): never a
  // repeat that card would kill it (CR 119.4, 704.5a)
  const biggest = Object.values(ctx.view.objects).reduce((n, o) => (o.owner === ctx.me && o.kind === 'card' && o.zone !== 'library' ? Math.max(n, ctx.chars(o.id)?.manaValue ?? 0) : n), 0);
  return done < 4 && life(ctx, ctx.me) > Math.max(10, biggest) && safeToDraw(ctx, 1);
}

/**
 * A bid of life (CR 608.2d, 119.3; Illicit Auction, Mages' Contest, Pain's Reward): the most life the bot would lose for the prize, the value of the
 * creature or spell the bidding is for (four for cards), and never so much that fewer than ten life would be left. Each top is the least bid
 * ("bid more than N" is answered with its minimum), so the bidding ends once the high bid passes this ceiling.
 */
function bidCeiling(ctx: Ctx): number {
  const top = stackTop(ctx);
  const target = top === null ? undefined : (ctx.view.objects[top]?.stack?.targets ?? []).flat().find((t) => t.kind === 'object' && ctx.view.objects[t.id] !== undefined);
  const worth = target !== undefined && target.kind === 'object' ? Math.round(value(ctx, target.id)) : 4;
  return Math.max(0, Math.min(worth, life(ctx, ctx.me) - 10));
}

const NUMBER_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/**
 * "You may ..." while a spell or ability resolves (CR 608.2d, 603.5). The resolving object is still on top of the stack (CR 608.2n): the bot declines when
 * the optional part would hurt only its own things or help only the opponent's (the targets were chosen earlier, CR 603.3d), and an optional draw that
 * would leave it a nearly empty library (CR 121.4, 704.5b).
 */
function mayDo(ctx: Ctx, prompt: string): boolean {
  const top = stackTop(ctx);
  const s = top !== null ? stackSummary(ctx, top) : null;
  const words = /\bdraws? (a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+) cards?\b/i.exec(prompt)?.[1]?.toLowerCase();
  const drawn = Math.max(s?.mayDraws ?? 0, words === undefined ? 0 : NUMBER_WORDS[words] ?? Number(words));
  if (!safeToDraw(ctx, drawn)) return false;
  if (optionalSelfHarm(ctx)) return false; // its life total set lower, its creatures shrunk (CR 119.5, 613.4b)
  if (temptingOffer(ctx) === false) return false; // a tempting offer of an opponent's: the caster gains again for each who accepts (specials.ts)
  if (!s || top === null) return true;
  const provoke = forcedBlockWanted(ctx, top); // "you may have target creature ... block it" only for a block that is good for the bot (provoke.ts)
  if (provoke !== undefined) return provoke;
  // "any player may have ~ deal 5 damage to them" (CR 608.2d, 101.4): only a punishment the bot can afford, never for its own spell (own.ts)
  const punish = punishment(ctx);
  if (punish !== undefined) return punish;
  if (copiesThisSpell(ctx, top) && !copyWorthIt(ctx, top, s)) return false;
  if (sacrificeForNothing(ctx, top)) return false;
  if (rummageForNothing(ctx, top)) return false;
  if (discardSweepForNothing(ctx, top)) return false;
  if (givesCountersAway(ctx, top)) return false;
  const explored = exploreKeeps(ctx, top);
  if (explored !== undefined) return !explored;
  // an optional exchange of control (CR 701.12b): only for a creature worth more than the one the bot gives
  const swap = s.uses.filter((u) => u.optional && u.kind === 'exchangeControl').flatMap((u) => chosenTargets(ctx, top, u.spec.id));
  if (swap.length > 0) {
    const worth = (mine: boolean): number => swap.reduce((n, t) => n + (t.kind === 'object' && ((controller(ctx, t.id) ?? ctx.view.objects[t.id]?.owner) === ctx.me) === mine ? value(ctx, t.id) : 0), 0);
    return worth(false) > worth(true);
  }
  for (const u of s.uses) {
    if (!u.optional) continue;
    const chosen = chosenTargets(ctx, top, u.spec.id);
    if (chosen.length === 0) continue;
    const mine = (t: TargetChoice): boolean => (t.kind === 'player' ? t.id === ctx.me : (controller(ctx, t.id) ?? ctx.view.objects[t.id]?.owner) === ctx.me);
    // a blink whose target loses by it (the bot's own token is exiled for good, CR 111.7; targets.ts#blinkScore)
    if (u.keywords?.includes('blink') && chosen.some((t) => t.kind === 'object' && blinkScore(ctx, t.id, u.keywords!.includes('blink:owner')) < 0)) return false;
    // "you may tap or untap target permanent" asking about the untap (the target is tapped): untapping the bot's own permanent is a help
    if (u.orUntap && /\buntap\b/i.test(prompt)) { if (chosen.every(mine)) continue; return false; }
    // (its own lands it aimed its own Terastodon at, for the Elephants it gets back: targets.ts#spareLand)
    // an opponent's helpful Aura on the bot's own creature counts as the bot's (their Rancor on its Llanowar Elves, value.ts#helpingMe)
    const ours = (t: TargetChoice): boolean => mine(t) || (t.kind === 'object' && helpingMe(ctx, t.id) > 0);
    if (u.polarity === 'harm' && chosen.every(ours) && !(u.gives !== undefined && u.gives > 0 && controller(ctx, top) === ctx.me)) return false;
    if (u.polarity === 'help' && chosen.every((t) => !mine(t))) return false;
  }
  return true;
}

/**
 * "You may move a +1/+1 counter from this creature onto that creature" (graft, CR 702.58a; CR 122.1a) and the like: a counter that helps its holder is
 * not given to the creature of another player that the trigger's event names.
 */
function givesCountersAway(ctx: Ctx, top: ObjectId): boolean {
  type St = { op?: string; do?: St[]; to?: { ref?: string; role?: string }; kind?: string };
  const steps = (programOf(stackAbility(ctx, top))?.steps ?? []) as unknown as St[];
  const roles = (ctx.view.objects[top]?.stack?.event?.roles ?? {}) as Record<string, { objects?: { id: ObjectId }[] } | undefined>;
  return steps.some((may) => may.op === 'may' && (may.do ?? []).some((d) => {
    if ((d.op !== 'moveCounters' && d.op !== 'putCounters') || d.kind === '-1/-1' || d.to?.ref !== 'event' || d.to.role === undefined) return false;
    const onto = roles[d.to.role]?.objects ?? [];
    return onto.length > 0 && onto.every((h) => (controller(ctx, h.id) ?? ctx.view.objects[h.id]?.owner) !== ctx.me);
  }));
}

/**
 * "You may sacrifice ... If you do, return a creature card from your graveyard to the battlefield" (Scavenger's Talent; CR 608.2d, 608.2c): the reward
 * chooses from a set of cards none of which exists, so the sacrifice would buy nothing; declined.
 */
function sacrificeForNothing(ctx: Ctx, top: ObjectId): boolean {
  type St = { op?: string; as?: string; do?: St[]; cond?: { cond?: string; step?: string }; then?: St[]; from?: { ref?: string; filter?: ObjectFilter & { zone?: string } }; min?: number };
  const steps = (programOf(stackAbility(ctx, top))?.steps ?? []) as unknown as St[];
  for (let i = 0; i < steps.length; i++) {
    const may = steps[i]!;
    if (may.op !== 'may' || may.as === undefined || !(may.do ?? []).some((d) => d.op === 'sacrifice' || d.op === 'sacrificeChoice')) continue;
    const next = steps[i + 1];
    if (next?.op !== 'if' || next.cond?.cond !== 'did' || next.cond.step !== may.as) continue;
    const pick = next.then?.[0];
    const f = pick?.from?.filter;
    if (pick?.op !== 'chooseObjects' || pick.from?.ref !== 'each' || !f || (pick.min ?? 0) < 1 || typeof f.zone !== 'string') continue;
    const zone = f.zone as 'graveyard' | 'exile' | 'hand' | 'library';
    const pool = zone === 'exile' ? ctx.view.zones.exile ?? [] : Object.values((ctx.view.zones as unknown as Record<string, Record<string, ObjectId[]>>)[zone] ?? {}).flat();
    if (!pool.some((id) => matches(ctx, id, f))) return true;
  }
  return false;
}

/**
 * "You may discard a card. If you do, draw a card" (Keldon Raider; CR 608.2d, 701.9a): worth it only with a card in hand that is worse than a random draw,
 * a land beyond the five it wants, a spell it is far from paying for, or one that loses little by being discarded (a madness card whose madness cost it can
 * pay now is cast for it, CR 702.35a; a flashback card is still cast from the graveyard, CR 702.34a). Declined when every card in hand is one it will use.
 */
function rummageForNothing(ctx: Ctx, top: ObjectId): boolean {
  type St = { op?: string; as?: string; do?: St[]; cond?: { cond?: string; step?: string }; then?: St[]; who?: { ref?: string }; count?: unknown };
  const steps = (programOf(stackAbility(ctx, top))?.steps ?? []) as unknown as St[];
  const i = steps.findIndex((st) => st.op === 'may' && st.as !== undefined && st.do?.length === 1 && st.do[0]!.op === 'discard' && st.do[0]!.count === 1);
  if (i < 0) return false;
  const next = steps[i + 1];
  if (next?.op !== 'if' || next.cond?.cond !== 'did' || next.cond.step !== steps[i]!.as || !(next.then ?? []).some((st) => st.op === 'draw')) return false;
  const cards = hand(ctx, ctx.me);
  const isLand = (id: ObjectId): boolean => ctx.chars(id)?.types.includes('Land') === true;
  const lands = battlefield(ctx, ctx.me).filter(isLand).length;
  const handLands = cards.filter(isLand).length;
  const dead = cards.some((id) => (isLand(id) ? lands + handLands > 5 : (ctx.chars(id)?.manaValue ?? 0) > lands + handLands + 2) || discardEase(ctx, id) > 0);
  return cards.length > 0 && !dead;
}

/**
 * "Then you may discard two cards. When you do, ~ deals X damage to each creature, where X is the greatest mana value among cards discarded this way"
 * (Ill-Timed Explosion; CR 603.12, 701.9a): the discard buys only the sweep, so it is declined when the sweep, with X the greatest mana value among the
 * cards the bot would discard (hand.ts#cardsToShed), would not pay off (the same bar a sweep spell is cast at, score.ts).
 */
function discardSweepForNothing(ctx: Ctx, top: ObjectId): boolean {
  type St = { op?: string; as?: string; do?: St[]; when?: { did?: string }; amount?: { q?: string; stat?: string; of?: { ref?: string } } };
  const program = programOf(stackAbility(ctx, top));
  const steps = (program?.steps ?? []) as unknown as St[];
  const i = steps.findIndex((st) => st.op === 'may' && st.as !== undefined && st.do?.length === 1 && st.do[0]!.op === 'discard');
  if (i < 0) return false;
  const next = steps[i + 1];
  if (next?.op !== 'reflexive' || next.when?.did !== steps[i]!.as || steps.length !== i + 2) return false;
  const reward = summarize({ targets: [], steps: next.do ?? [] } as never);
  if (reward.sweeps.length === 0 || reward.uses.length > 0 || reward.draws + reward.tokens + reward.lifeGain + reward.oppDamage > 0) return false;
  const byDiscard = (next.do ?? []).some((d) => d.amount?.q === 'stat' && d.amount.stat === 'manaValue' && d.amount.of?.ref === 'bound');
  const shed = cardsToShed(ctx, hand(ctx, ctx.me), qty((steps[i]!.do![0] as { count?: Parameters<typeof qty>[0] }).count ?? 1), true);
  const x = Math.max(0, ...shed.map((id) => ctx.chars(id)?.manaValue ?? 0));
  const s = byDiscard ? { ...reward, sweeps: reward.sweeps.map((w) => (w.kind === 'damage' ? { ...w, damage: x } : w)) } : reward;
  return massNet(ctx, s) < 4;
}

/**
 * Explore (CR 701.44a): the revealed nonland card is on top of the bot's library, and the "may" puts it into the graveyard. True (keep it, answer no) for a
 * card the bot can cast with its lands and one more; false (put it away) for one it can't yet; undefined when this is not an explore's question.
 */
function exploreKeeps(ctx: Ctx, top: ObjectId): boolean | undefined {
  const steps = JSON.stringify(programOf(stackAbility(ctx, top))?.steps ?? []);
  if (!/"action":"explore"/.test(steps) || /"op":"may"/.test(steps)) return undefined;
  const card = (ctx.view.zones.library[ctx.me] ?? [])[0];
  const c = card !== undefined ? ctx.chars(card) : undefined;
  if (!c || c.types.includes('Land')) return undefined;
  const lands = battlefield(ctx, ctx.me).filter((id) => ctx.chars(id)?.types.includes('Land')).length;
  return c.manaValue <= lands + 1;
}

/**
 * The activated ability a resolving "you may pay {2}. If you do, copy that ability" trigger copies (Rings of Brighthearth; CR 603.2, 707.10): the bot's
 * own activated ability right under it on the stack. Null for any other resolving object.
 */
function activatedCopied(ctx: Ctx, top: ObjectId): ObjectId | null {
  if (ctx.view.objects[top]?.stack?.kind !== 'triggered' || !/\bcopy that ability\b/i.test(oracleOf(ctx, top))) return null;
  const stack = ctx.view.zones.stack;
  for (let i = stack.indexOf(top) - 1; i >= 0; i--) {
    const o = ctx.view.objects[stack[i]!];
    if (o?.stack?.kind === 'activated') return controller(ctx, stack[i]!) === ctx.me ? stack[i]! : null;
  }
  return null;
}

/** The resolving spell says "may copy this spell" (Chain of Smog, Chain Lightning, Chain of Vapor ...). */
function copiesThisSpell(ctx: Ctx, top: ObjectId | null): top is ObjectId {
  if (top === null) return false;
  const o = ctx.view.objects[top];
  return o?.stack?.kind === 'spell' && /\bmay copy this spell\b/i.test(oracleOf(ctx, top));
}

/** The chain spell lets its copy take a new target ("may copy this spell and may choose a new target for that copy", CR 707.10c). */
const copyRetargets = (ctx: Ctx, top: ObjectId): boolean => /\bmay choose (?:a )?new targets? for (?:that|the) copy\b/i.test(oracleOf(ctx, top));

/** Damage is all the spell does to its targets (Chain Lightning): a copy with a new target hurts an opponent or their permanent. */
const damageOnly = (s: ReturnType<typeof stackSummary>): boolean => s.uses.length > 0 && s.uses.every((u) => u.kind === 'damage');

/**
 * Every target word of the spell has a legal target on an opponent's side for a copy the bot controls (CR 115.1, 707.10c): an opponent, or a permanent
 * an opponent controls. Not when they all have hexproof, protection or "You have hexproof" (Leyline of Sanctity): the new target could only be the bot's.
 */
function opponentTargets(ctx: Ctx, top: ObjectId, s: ReturnType<typeof stackSummary>): boolean {
  try {
    return s.uses.every((u) => {
      const t = targetOptions(ctx.state, u.spec, ctx.me, top, top);
      return t.players.some((p) => p !== ctx.me) || t.objects.some((id) => { const c = controller(ctx, id); return c !== null && c !== ctx.me; });
    });
  } catch { return false; }
}

/**
 * "Choose new targets for <copy>?" (CR 115.7d, 707.10c): yes when a damage-only spell's targets are all the bot's own or gone, so the copy is aimed at an
 * opponent or their permanent by the bot's usual target choice; otherwise the targets are kept.
 */
function retargetCopy(ctx: Ctx, prompt: string): boolean {
  const top = copiedSpell(ctx, prompt);
  if (top === null) return false;
  // a copy of removal on the same object only spoils the spell: another object of an opponent's instead (CR 707.10c, 608.2b)
  const spell = spellBeingCopied(ctx);
  if (spell !== undefined && removalWasted(ctx, spell) && freshRemovalTarget(ctx, spell)) return true;
  if (ctx.view.objects[top]?.stack?.kind !== 'spell') return false;
  const s = stackSummary(ctx, top);
  if (counterBack(ctx, top, s)) return true;
  if (!damageOnly(s) || !opponentTargets(ctx, top, s)) return false;
  const mine = (t: TargetChoice): boolean => (t.kind === 'player' ? t.id === ctx.me : (controller(ctx, t.id) ?? ctx.view.objects[t.id]?.owner) === ctx.me);
  const chosen = s.uses.flatMap((u) => chosenTargets(ctx, top, u.spec.id));
  return chosen.length > 0 && chosen.every((t) => (t.kind === 'object' && ctx.view.objects[t.id]?.zone !== 'battlefield' && ctx.view.objects[t.id]?.zone !== 'stack') || mine(t));
}

/** Removal whose second instance on the same target does nothing more: the first one takes the object (CR 608.2b: the other then has no legal target). */
const REMOVAL = new Set(['destroy', 'exile', 'bounce', 'steal', 'counter']);

/** A pay step whose "If you do" copies a spell (Riku of Two Reflections, CR 118.12, 707.10). */
function paysToCopy(ctx: Ctx, top: ObjectId): boolean {
  const pay = firstStep(programOf(stackAbility(ctx, top))?.steps ?? [], 'pay');
  return (pay?.then ?? []).some((st) => st.op === 'copy');
}

/**
 * The spell a copy is being made of, while the copying spell or ability is on top of the stack: the spell that triggered it ("copy that spell", Riku of
 * Two Reflections), else the spell it targets (Twincast), else the top itself (a chain spell, "copy this spell").
 */
function spellBeingCopied(ctx: Ctx): ObjectId | undefined {
  const top = stackTop(ctx);
  if (top === null) return undefined;
  const onStack = (id: ObjectId | undefined): id is ObjectId => id !== undefined && ctx.view.objects[id]?.zone === 'stack' && ctx.view.objects[id]?.stack?.kind === 'spell';
  const roles = (ctx.view.objects[top]?.stack?.event?.roles ?? {}) as Record<string, { objects?: { id: ObjectId }[] } | undefined>;
  const byEvent = roles['spell']?.objects?.[0]?.id;
  if (onStack(byEvent) && byEvent !== top) return byEvent;
  const targeted = (ctx.view.objects[top]?.stack?.targets ?? []).flat().find((t) => t.kind === 'object' && onStack(t.id));
  if (targeted !== undefined) return targeted.id;
  return onStack(top) ? top : undefined;
}

/**
 * Each target of `spell` is an opponent's object its removal takes (destroy, exile, return to hand, gain control, counter; damage at least the creature's
 * toughness left): a copy aimed at the same objects takes them first and the spell itself then does nothing (CR 707.10, 608.2b).
 */
function removalWasted(ctx: Ctx, spell: ObjectId): boolean {
  const s = stackSummary(ctx, spell);
  const removal = s.uses.filter((u) => u.polarity === 'harm' && (REMOVAL.has(u.kind) || u.kind === 'damage'));
  if (removal.length === 0 || removal.length !== s.uses.length) return false;
  return removal.every((u) => {
    const chosen = chosenTargets(ctx, spell, u.spec.id);
    return chosen.length > 0 && chosen.every((t) => {
      if (t.kind !== 'object' || ctx.view.objects[t.id] === undefined) return false;
      const c = controller(ctx, t.id);
      if (c === null || c === ctx.me) return false;
      return u.kind !== 'damage' || (ctx.view.objects[t.id]?.zone === 'battlefield' && u.amount >= lethalDamage(ctx, t.id));
    });
  });
}

/** Every target word of `spell` has a legal opponent's object it does not already target (CR 115.1, 707.10c): the copy's new target. */
function freshRemovalTarget(ctx: Ctx, spell: ObjectId): boolean {
  return copyTargetsAway(ctx, spell).every((ids) => ids.length > 0);
}

/** Per target word of `spell`: the legal objects of opponents it does not already target (CR 115.1). */
function copyTargetsAway(ctx: Ctx, spell: ObjectId): ObjectId[][] {
  try {
    return stackSummary(ctx, spell).uses.map((u) => {
      const taken = new Set(chosenTargets(ctx, spell, u.spec.id).map((t) => t.id));
      const theirs = (id: ObjectId): boolean => { const c = controller(ctx, id); return c !== null && c !== ctx.me; };
      return targetOptions(ctx.state, u.spec, ctx.me, spell, spell).objects.filter((id) => !taken.has(id) && theirs(id));
    });
  } catch { return [[]]; }
}

/**
 * "Choose the targets of the copy" (CR 707.10c) after `retargetCopy` said yes for removal: the objects the spell already takes are left out, so the copy
 * takes another one. Undefined when the choice is not such a copy's.
 */
function copyAwayFromOriginal(ctx: Ctx, d: ChooseTargetsDecision): ChooseTargetsDecision | undefined {
  if (!(d.rules ?? []).includes('CR 707.10c') || !/^Choose the targets of the copy/.test(d.prompt)) return undefined;
  const spell = spellBeingCopied(ctx);
  if (spell === undefined || !removalWasted(ctx, spell)) return undefined;
  const taken = new Set(stackSummary(ctx, spell).uses.flatMap((u) => chosenTargets(ctx, spell, u.spec.id).map((t) => t.id)));
  const objects = d.objects.filter((id) => !taken.has(id));
  return objects.length + d.players.length >= d.min && objects.length > 0 ? { ...d, objects } : undefined;
}

/**
 * A copy of an opponent's counterspell aimed at the bot's own spell (Twincast on a Counterspell, CR 707.10c): a new target, so the bot's target choice
 * aims the copy at that counterspell (or another opponent spell) and the bot's spell is saved (targets.ts#theirCounterBack).
 */
function counterBack(ctx: Ctx, top: ObjectId, s: ReturnType<typeof stackSummary>): boolean {
  if (controller(ctx, top) === ctx.me || s.uses.length === 0 || !s.uses.every((u) => u.kind === 'counter')) return false;
  return s.uses.some((u) => chosenTargets(ctx, top, u.spec.id).some((t) => t.kind === 'object' && controller(ctx, t.id) === ctx.me && ctx.view.objects[t.id]?.zone === 'stack'));
}

/**
 * The spell a "Choose new targets for the copy of <name>?" question copies: the topmost spell on the stack with that name. That is the resolving spell
 * itself for a chain spell (Chain Lightning), the spell a copy effect targets for Twincast, Reverberate or Dualcaster Mage (which is still resolving
 * above it), and the spell under its storm, casualty or replicate trigger (CR 707.10, 707.10c). The stack top when the prompt names no spell there.
 */
function copiedSpell(ctx: Ctx, prompt: string): ObjectId | null {
  const name = /copy of (.+?)\?/i.exec(prompt)?.[1];
  const stack = ctx.view.zones.stack;
  for (let i = stack.length - 1; i >= 0 && name !== undefined; i--) {
    const o = ctx.view.objects[stack[i]!];
    const def = ctx.view.defs[o?.defId ?? ''];
    if (o?.stack?.kind === 'spell' && (def?.name === name || def?.faces[o.stack.face ?? 0]?.name === name)) return stack[i]!;
  }
  return stackTop(ctx);
}

/**
 * CR 707.10, 707.10c: a copy of a spell has the same targets unless its controller changes them, and the bot keeps them ("Choose new targets" is
 * answered no) except for a damage-only spell whose copy may take a new target (`retargetCopy`: Chain Lightning, its copy then aimed at an opponent). So
 * the copy does again what the spell does to its current targets: it is worth nothing when every target is gone (a new object,
 * CR 400.7; the copy does nothing, CR 608.2b), when it would only hurt the bot's own things, or only help the opponent's. A chain spell aimed at the
 * bot would otherwise come back on the bot without end. The optional parts that lead to the copy (a land to sacrifice, a card to discard) follow it.
 */
function copyWorthIt(ctx: Ctx, top: ObjectId, s: ReturnType<typeof stackSummary>): boolean {
  if (copyRetargets(ctx, top) && damageOnly(s) && opponentTargets(ctx, top, s)) return true;
  let targeted = false;
  let live = false;
  for (const u of s.uses) {
    const chosen = chosenTargets(ctx, top, u.spec.id);
    if (chosen.length === 0) continue;
    targeted = true;
    const left = chosen.filter((t) => t.kind === 'player' || ctx.view.objects[t.id] !== undefined);
    if (left.length === 0) continue;
    live = true;
    const mine = (t: TargetChoice): boolean => (t.kind === 'player' ? t.id === ctx.me : (controller(ctx, t.id) ?? ctx.view.objects[t.id]?.owner) === ctx.me);
    if (u.polarity === 'harm' && left.every(mine)) return false;
    if (u.polarity === 'help' && left.every((t) => !mine(t))) return false;
  }
  return !targeted || live;
}

const PERMANENT_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Land', 'Planeswalker'];
const EXILE_TO_RETURN = /\bexile any number of cards from your graveyard with \w+ or more card types among them\. If you do, put an? (\w+) card from among them onto the battlefield\b/i;

/**
 * "You may exile any number of cards from your graveyard with four or more card types among them. If you do, put a permanent card from among them onto
 * the battlefield" (Winter, Cynical Opportunist; CR 205.2a, 608.2d): the exiled cards pay for one of them coming back, so the choice is not a plain loss.
 * The bot takes its most valuable card of the kind named that is not a land (a land is not worth the cards; Tree of Tales) (not a second copy of a legendary permanent it controls, CR 704.5j), then the fewest
 * other cards that make up the card types, each time the one adding the most missing types, the ones it can still cast from the graveyard last
 * (flashback, escape) and the least valuable first. None when no such card is there or the types can't be made up. Undefined: not this choice.
 */
function exiledToReturn(ctx: Ctx, d: ChooseObjectsDecision, ownCards: boolean): ObjectId[] | undefined {
  const t = d.typesAtLeast;
  if (t === undefined || d.min !== 0 || !ownCards || !d.options.every((id) => ctx.view.objects[id]?.zone === 'graveyard')) return undefined;
  const top = stackTop(ctx);
  const kind = top === null ? undefined : EXILE_TO_RETURN.exec(oracleOf(ctx, top))?.[1]?.toLowerCase();
  if (kind === undefined) return undefined;
  const typesOf = (id: ObjectId): readonly string[] => t.types[id] ?? [];
  const fits = (id: ObjectId): boolean => {
    const ts = typesOf(id);
    return (kind === 'permanent' ? ts.some((x) => PERMANENT_TYPES.includes(x)) : ts.some((x) => x.toLowerCase() === kind)) && !ts.includes('Land') && !legendCopy(ctx, id);
  };
  const worth = (id: ObjectId): number => (ctx.chars(id) ? value(ctx, id) : 1);
  const back = d.options.filter(fits).sort((a, b) => worth(b) - worth(a))[0];
  if (back === undefined) return [];
  const castable = (id: ObjectId): number => (ctx.chars(id)?.keywords.some((k) => FROM_GRAVEYARD.has(k.keyword)) ? 1 : 0);
  const rest = d.options.filter((id) => id !== back).sort((a, b) => castable(a) - castable(b) || worth(a) - worth(b));
  const picked = [back];
  const have = new Set(typesOf(back));
  while (have.size < t.n && picked.length < d.max) {
    const gain = (id: ObjectId): number => typesOf(id).filter((x) => !have.has(x)).length;
    const most = Math.max(0, ...rest.filter((id) => !picked.includes(id)).map(gain));
    const next = most > 0 ? rest.find((id) => !picked.includes(id) && gain(id) === most) : undefined;
    if (next === undefined) return [];
    picked.push(next);
    for (const x of typesOf(next)) have.add(x);
  }
  return chooseObjectsTypesHold(d, picked) ? picked : [];
}

function oracleOf(ctx: Ctx, id: ObjectId): string {
  const o = ctx.view.objects[id];
  return o ? ctx.view.defs[o.defId]?.faces[o.stack?.face ?? 0]?.oracleText ?? '' : '';
}

// ---- options, numbers, colors, names --------------------------------------------------------------------------------------------

/**
 * CR 101.4, 506.2 (Pramikon, Sky Rampart; Teyo, Geometric Tactician): "choose left or right" before "each player may attack only the nearest opponent in the chosen
 * direction": the bot is then attacked only by its neighbor on the other side, so it takes the side whose attacker has the smaller board, then the side whose
 * nearest opponent (the one it may attack) has the smaller board. Two players, or a tie: no preference.
 */
function directionChoice(ctx: Ctx, usable: ChooseOptionDecision['options']): string | undefined {
  const left = usable.find((o) => /^left\b/.test(o.label));
  const right = usable.find((o) => /^right\b/.test(o.label));
  if (left === undefined || right === undefined || usable.length !== 2) return undefined;
  const seats = ctx.view.players;
  const n = seats.length;
  const at = seats.findIndex((p) => p.id === ctx.me);
  const neighbor = (step: number): PlayerId | undefined => {
    for (let k = 1; k < n; k++) { const p = seats[(((at + step * k) % n) + n) % n]!; if (!p.hasLost && p.id !== ctx.me) return p.id; }
    return undefined;
  };
  const next = neighbor(1);
  const prev = neighbor(-1);
  if (at < 0 || next === undefined || prev === undefined || next === prev) return undefined;
  // left: the bot attacks `next`, and `prev` attacks the bot; right: the other way round
  const threat = { left: boardPower(ctx, prev), right: boardPower(ctx, next) };
  if (threat.left !== threat.right) return threat.left < threat.right ? left.id : right.id;
  const target = { left: boardPower(ctx, next), right: boardPower(ctx, prev) };
  if (target.left !== target.right) return target.left < target.right ? left.id : right.id;
  return undefined;
}

/**
 * CR 705.1, 705.2, 614.1a (Krark's Thumb: "flip two coins and ignore one"): the coin the bot keeps. A called flip keeps the side it called, which wins the
 * flip; an uncalled one keeps heads (the side no "comes up tails" instruction punishes, Mana Clash).
 */
function keptCoin(d: ChooseOptionDecision, usable: ChooseOptionDecision['options']): string | undefined {
  if (!/ignore all but one: which result do you keep\?$/.test(d.prompt)) return undefined;
  const call = /^You called (heads|tails)\./.exec(d.prompt)?.[1] ?? 'heads';
  return usable.find((o) => o.id === call)?.id ?? usable[0]?.id;
}

function chooseOption(ctx: Ctx, d: ChooseOptionDecision): string[] {
  const usable = d.options.filter((o) => !o.disabled);
  const rules = d.rules ?? [];
  if (isPileChoice(d)) return [choosePile(ctx, usable)];
  const coin = keptCoin(d, usable);
  if (coin !== undefined) return [coin];
  if (isProliferate(d)) return chooseProliferate(ctx, d); // CR 701.34a
  const side = directionChoice(ctx, usable);
  if (side !== undefined) return [side];
  // a protection choice that leaves the opponent no blocker for a lethal attack (Giver of Runes, rescue.ts#pushThrough)
  const push = pushOption(ctx, usable);
  if (push !== undefined) return [push];
  if (rules.includes('CR 702.132a')) return []; // assist: the bot pays the whole cost itself and asks nobody for help
  const over = mutateOver(ctx, d); // CR 702.140c: on top or underneath (mutate.ts)
  if (over !== undefined) return [over];
  const shield = protectionOption(ctx, usable);
  if (shield !== undefined) return [shield];
  const chapter = readAheadChapter(ctx, d, usable);
  if (chapter !== undefined) return [chapter];
  const room = dungeonRoom(ctx, d, usable);
  if (room !== undefined) return [room];
  // the kind of counter a cost removes from the bot's own permanent (CR 118.3, 122.1): a -1/-1 or stun counter first
  const own = /^Choose the kind of counter to remove from .* \(cost of /.test(d.prompt) ? usable.find((o) => hurtsHolder(o.id)) : undefined;
  if (own !== undefined) return [own.id];
  // CR 601.2b, 118.8: of several additional costs, the one that costs the bot least (4 life at 20 rather than its only creature; own.ts)
  if (rules.includes('CR 601.2b') && rules.includes('CR 118.8')) {
    const cheapest = cheapestExtraCost(ctx, d.options);
    if (cheapest !== undefined) return [cheapest];
  }
  // CR 608.2d: "Destroy all lands or all creatures": the option whose branch is worth most to the bot (own.ts)
  if (rules.includes('CR 608.2d')) {
    const parity = oddOrEven(ctx, usable);
    if (parity !== undefined) return [parity];
    const counter = putOrRemove(ctx, usable);
    if (counter !== undefined) return [counter];
    const branch = bestBranch(ctx, usable);
    if (branch !== undefined) return [branch];
  }
  if (rules.includes('CR 700.2')) {
    // the protection mode that leaves the opponent no blocker for a lethal attack (Akroma's Will; rescue.ts#pushThrough)
    const push = pushMode(ctx);
    if (push !== undefined && d.min <= 1 && usable.some((o) => o.id === push)) return [push];
    const scores = foeModeScores(ctx, usable.map((o) => Number(o.id))) ?? modeScores(ctx, usable.map((o) => Number(o.id)));
    const ranked = usable.map((o, i) => ({ id: o.id, s: scores[i]! })).sort((a, b) => b.s - a.s);
    const budget = pawprintBudget(ctx);
    if (budget !== undefined) return pawprintModes(d, ranked, budget);
    // CR 104.3b, 704.5a: no more of the modes' own life loss ("You lose 2 life") than the bot survives, unless the spell asks for more modes (`d.min`)
    const lives = modeLosses(ctx);
    const loss = (id: string): number => lives[Number(id)] ?? 0;
    if (d.allowRepeat) {
      const mix = repeatModes(ctx, d, ranked, loss);
      if (mix !== undefined) return mix;
      let k = ranked[0]!.s > 0 ? Math.min(d.max, 5) : d.min;
      while (k > d.min && !survives(ctx, k * loss(ranked[0]!.id))) k--;
      return Array.from({ length: Math.max(d.min, k) }, () => ranked[0]!.id);
    }
    const good = ranked.filter((r) => r.s > 0).length;
    // edh-players-19 (CR 700.2, 603.3c): "you may choose two": no mode, or all `max` of them
    if (d.noneOrAll === true) {
      const all = good >= d.max ? ranked.slice(0, d.max) : [];
      return survives(ctx, all.reduce((n, r) => n + loss(r.id), 0)) ? all.map((r) => r.id) : [];
    }
    const n = escalateCount(ctx, ranked, d.min, Math.max(d.min, Math.min(d.max, good, 1 + escalateRoom(ctx))));
    const out: string[] = [];
    let lost = 0;
    const affords = modeCostsPayable(ctx);
    // CR 119.3, 506.4: nor a mode whose own life loss puts the bot into reach of the opponents' next attack while another mode worth something costs
    // none (Abzan Charm's "draw two cards and you lose 2 life" at 6 life facing two 2/2s, its +1/+1 counters mode open)
    const lossFree = ranked.some((r) => r.s > 0 && loss(r.id) === 0);
    const intoAttack = (r: { id: string }): boolean => lossFree && loss(r.id) > 0 && lifeIntoAttack(ctx, lost + loss(r.id));
    for (const r of ranked.slice(0, n)) if (survives(ctx, lost + loss(r.id)) && !intoAttack(r) && affords([...out, r.id])) { out.push(r.id); lost += loss(r.id); }
    // the modes held back for the attack are not chosen while a mode worth something that costs no life fills the spell's count
    if (lossFree && out.length < d.min) for (const r of ranked) if (out.length < d.min && !out.includes(r.id) && r.s > 0 && loss(r.id) === 0 && affords([...out, r.id])) out.push(r.id);
    // too few modes left: the spell's least ones, by the life they cost
    for (const r of [...ranked].filter((q) => !out.includes(q.id)).sort((p, q) => loss(p.id) - loss(q.id))) if (out.length < d.min) out.push(r.id);
    return out;
  }
  const multiplayer = multiplayerChoice(ctx, d, usable.map((o) => o.id));
  if (multiplayer !== undefined) return multiplayer;
  // Players: an opponent for "choose an opponent", the bot itself for "under whose control".
  const opp = usable.find((o) => o.id === ctx.opp);
  const self = usable.find((o) => o.id === ctx.me);
  if (/control/i.test(d.prompt) && self) return [self.id];
  if (opp) return [opp.id];
  return usable.slice(0, Math.max(d.min, Math.min(1, d.max))).map((o) => o.id);
}

const COLOR_WORDS: Readonly<Record<string, string>> = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };

/**
 * "Gains protection from artifacts or from the color of your choice" (Apostle's Blessing, CR 702.16b): with an opponent's spell or ability on the stack
 * about to take the bot's permanent, the quality of that source: its color, else "artifacts" for a colorless artifact source. Undefined otherwise.
 */
function protectionOption(ctx: Ctx, usable: ChooseOptionDecision['options']): string | undefined {
  const word = (o: { id: string; label: string }): string => o.label.toLowerCase();
  if (usable.filter((o) => COLOR_WORDS[word(o)] !== undefined).length < 3) return undefined;
  const threat = threatColors(ctx);
  const color = usable.find((o) => threat.includes(COLOR_WORDS[word(o)] ?? ''));
  if (color !== undefined) return color.id;
  const fightColor = combatShieldColor(ctx);
  const inFight = usable.find((o) => fightColor !== undefined && COLOR_WORDS[word(o)] === fightColor);
  if (inFight !== undefined) return inFight.id;
  return threatFromArtifact(ctx) ? usable.find((o) => word(o) === 'artifacts')?.id : undefined;
}

/**
 * CR 702.155b, 715.3b: read ahead's chapter. The Saga starts on chapter I unless its first chapters would cost the bot more than they give (The Elder
 * Dragon War's 2 damage to each creature against the bot's own small creatures): those are skipped, never a chapter worth something.
 */
function readAheadChapter(ctx: Ctx, d: ChooseOptionDecision, usable: ChooseOptionDecision['options']): string | undefined {
  const m = /^As (.+) enters, choose the chapter it starts on/.exec(d.prompt);
  if (!m || usable.length === 0) return undefined;
  const top = stackTop(ctx);
  const named = (id: string): boolean => ctx.view.defs[ctx.view.objects[id]?.defId ?? '']?.name === m[1];
  const def = top !== null && named(top) ? ctx.view.defs[ctx.view.objects[top]!.defId] : Object.values(ctx.view.defs).find((x) => x?.name === m[1]);
  const chapters = (def?.faces[0]?.abilities ?? []).filter((a): a is Extract<AbilityDef, { kind: 'chapter' }> => a.kind === 'chapter');
  if (chapters.length === 0) return undefined;
  const worth = (n: number): number => chapters.filter((a) => a.chapters.includes(n)).reduce((t, a) => t + effectWorth(ctx, summarize(a.effect), () => 0), 0);
  const ranked = usable.map((o) => ({ id: o.id, w: worth(Number(o.id)) }));
  return (ranked.find((r) => r.w >= 0) ?? [...ranked].sort((a, b) => b.w - a.w)[0])?.id;
}

/**
 * CR 701.49a, 309.2a: the dungeon to enter: Lost Mine of Phandelver when it is offered (every room helps and it is completed in four ventures; the first in
 * the list, Dungeon of the Mad Mage, needs seven). CR 701.49b, 309.5a: the next room: the one whose room ability is worth most to the bot, a targeted
 * ability at its best legal target (Undercity's Forge with only an opponent's creature to put the counters on is worth less than Lost Well's scry);
 * a tie keeps the dungeon's own order.
 */
function dungeonRoom(ctx: Ctx, d: ChooseOptionDecision, usable: ChooseOptionDecision['options']): string | undefined {
  if (d.prompt === 'Venture into the dungeon: choose a dungeon to enter.') return usable.find((o) => o.id === 'Lost Mine of Phandelver')?.id;
  const m = /^Venture into the dungeon \((.+)\): choose the next room\.$/.exec(d.prompt);
  if (!m || usable.length < 2) return undefined;
  const def = Object.values(ctx.view.defs).find((x) => x?.name === m[1] && x.faces[0]?.types.includes('Dungeon' as never));
  const rooms = def?.faces[0]?.abilities ?? [];
  const worth = (i: number): number => {
    const program = (rooms[i] as { effect?: Parameters<typeof summarize>[0] } | undefined)?.effect;
    if (program === undefined) return 0;
    const s = summarize(program);
    // a target the bot must take although it helps the other side (a negative pick) counts against the room; no legal target: the ability does nothing
    const picks = s.uses.reduce((n, u) => n + (bestPick(ctx, u, null)?.score ?? 0), 0);
    return effectWorth(ctx, { ...s, uses: [] }, () => 0) + picks;
  };
  let best: { id: string; w: number } | undefined;
  for (const o of usable) {
    const w = worth(Number(o.id));
    if (best === undefined || w > best.w) best = { id: o.id, w };
  }
  return best?.id;
}

/**
 * "Choose odd or even. Exile each creature with mana value of the chosen quality." (Extinction Event; CR 202.3, 607.2d): of the bot's own resolving
 * spell or ability, the quality whose step does most for it: for a step that removes or damages the creatures (exile, destroy, damage, sacrifice, -N/-N),
 * the opponents' creatures it hits less the bot's own; for any other step, the other way round. Zero is even (CR 202.3). Undefined when the options are
 * not "odd" and "even" or the step is not read.
 */
function oddOrEven(ctx: Ctx, options: readonly { id: string; label: string }[]): string | undefined {
  const odd = options.find((o) => o.label === 'odd');
  const even = options.find((o) => o.label === 'even');
  if (odd === undefined || even === undefined) return undefined;
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return undefined;
  const steps = programOf(stackAbility(ctx, top))?.steps ?? [];
  const choice = steps.find((st) => st.op === 'chooseValue' && (st as { what?: string }).what === 'oddEven') as { link?: string } | undefined;
  if (choice?.link === undefined) return undefined;
  const link = choice.link;
  const quality = (x: unknown): string | undefined => {
    if (x === null || typeof x !== 'object') return undefined;
    const c = (x as { chosen?: { link?: string; quality?: string } }).chosen;
    if (c?.link === link && (c.quality === 'oddEven' || c.quality === 'oddEvenPower')) return c.quality;
    for (const v of Object.values(x)) { const q = quality(v); if (q !== undefined) return q; }
    return undefined;
  };
  const step = steps.find((st) => st !== (choice as unknown) && quality(st) !== undefined);
  if (step === undefined) return undefined;
  const q = quality(step)!;
  const o = step as unknown as { op: string; to?: { zone?: string }; mods?: { power?: number }[]; kind?: string };
  const harm = o.op === 'destroy' || o.op === 'sacrifice' || o.op === 'damage' || (o.op === 'move' && o.to?.zone !== 'battlefield')
    || (o.op === 'putCounters' && o.kind === '-1/-1') || (o.mods ?? []).some((m) => (m.power ?? 0) < 0);
  const net = (wantOdd: boolean): number => {
    let n = 0;
    for (const id of ctx.view.zones.battlefield) {
      const c = ctx.chars(id);
      if (!c?.types.includes('Creature')) continue;
      const k = q === 'oddEvenPower' ? pt(ctx, id).power : c.manaValue;
      if ((Math.abs(k) % 2 === 1) !== wantOdd) continue;
      const v = Math.max(1, value(ctx, id));
      n += (controller(ctx, id) === ctx.me) === harm ? -v : v;
    }
    return n;
  };
  return net(true) > net(false) ? odd.id : even.id;
}

// ---- M12-6: the multiplayer choices (m12 design 7, D13; M12-2's and M12-3's decisions) -------------------------------------------------------------

const HELPFUL_RESULT = /\b(draws?|gains?|creates?|untaps?|onto the battlefield under (his|her|their) control)\b/i;
const HARMFUL_RESULT = /\b(loses?|sacrifices?|destroy|exile|damage|discards?|mills?|can't|goad)/i;

/**
 * The choices among players that only a game with several opponents asks (D13: never with one candidate), and votes (CR 701.38a-d, M12-3). Undefined:
 * not one of them (the generic answer follows). Each answer names only offered options, so a redirected decision (CR 800.4g-h) is answered as well.
 *  - CR 310.12a, 704.5x: a Siege's protector: the opponent with the least power to block with (the bot attacks the battle to defeat it, CR 310.12b).
 *  - CR 508.5a: the defending player of the bot's spell or ability; CR 601.7a: "an opponent", and which opponent makes a choice for the bot's spell;
 *    CR 800.4g: another opponent instead of one who left: the focus (`opponentAmong`).
 *  - CR 701.38a: a vote for words: M12 gaps, the word whose outcome is worth most to the bot (votes.ts: what each word does in the resolving spell or
 *    ability); the first word when it can't tell (or with one opponent, D17); a vote for players: the bot itself when the vote's result reads as helpful
 *    only, otherwise an opponent (the focus). Every vote it must cast (`min`) goes to that one choice.
 */
function multiplayerChoice(ctx: Ctx, d: ChooseOptionDecision, ids: string[]): string[] | undefined {
  const rules = d.rules ?? [];
  if (ids.length === 0) return undefined;
  const players = ids.every((id) => ctx.view.players.some((p) => p.id === id));
  const votes = (id: string): string[] => Array.from({ length: Math.max(1, d.allowRepeat ? d.min : Math.min(1, d.max)) }, () => id);
  if (rules.includes('CR 701.38a')) {
    if (!players) return votes(wordVote(ctx, ids) ?? ids[0]!);
    const top = stackTop(ctx);
    const o = top !== null ? ctx.view.objects[top] : undefined;
    const text = `${d.prompt} ${o ? ctx.view.defs[o.defId]?.faces[o.stack?.face ?? 0]?.oracleText ?? '' : ''}`;
    const result = text.split(/most votes/i).slice(1).join(' ') || text;
    const helpful = HELPFUL_RESULT.test(result) && !HARMFUL_RESULT.test(result);
    return votes(helpful && ids.includes(ctx.me) ? ctx.me : opponentAmong(ctx, ids) ?? ids[0]!);
  }
  if (!players) return undefined;
  if (rules.includes('CR 310.12a') || rules.includes('CR 704.5x')) {
    const opps = ctx.opps.filter((p) => ids.includes(p));
    if (opps.length === 0) return undefined;
    const defense = (p: PlayerId): number => creatures(ctx, p).filter((id) => !ctx.view.objects[id]?.tapped).reduce((n, id) => n + pt(ctx, id).toughness, 0);
    return [[...opps].sort((a, b) => defense(a) - defense(b))[0]!];
  }
  // CR 702.174a: the opponent a gift is promised to gets it (a card, a Food, a Fish): the one whose board threatens the bot least, never the focus while
  // another is offered
  if (rules.includes('CR 702.174a')) {
    const opps = ctx.opps.filter((p) => ids.includes(p));
    if (opps.length === 0) return undefined;
    const power = (p: PlayerId): number => creatures(ctx, p).reduce((n, id) => n + pt(ctx, id).power, 0) + (p === ctx.opp ? 0.5 : 0);
    return [[...opps].sort((a, b) => power(a) - power(b))[0]!];
  }
  if (['CR 508.5a', 'CR 601.7a', 'CR 800.4g'].some((r) => rules.includes(r))) {
    const p = opponentAmong(ctx, ids);
    return p !== undefined ? [p] : undefined;
  }
  return undefined;
}

/**
 * CR 702.120a, 700.2h: how many modes beyond the first the bot can pay the escalate cost of the spell being cast for (Collective Brutality: "Discard a
 * card" each), from the cards left in its hand, its mana beyond the spell's own cost, its permanents to sacrifice and its life. Without escalate, no cap.
 */
function escalateRoom(ctx: Ctx): number {
  const top = stackTop(ctx);
  const esc = top === null ? undefined : programOf(stackAbility(ctx, top))?.modes?.escalate
    ?? (ctx.chars(top)?.keywords.find((k) => k.keyword === 'escalate') as { cost?: CostDef } | undefined)?.cost;
  if (esc === undefined || top === null) return Infinity;
  let room = Infinity;
  const mana = (esc.mana ?? []).reduce((n, m) => n + (m.kind === 'generic' ? m.amount : m.kind === 'variable' ? 0 : 1), 0);
  if (mana > 0) room = Math.floor(Math.max(0, availableMana(ctx, ctx.me) - (ctx.chars(top)?.manaValue ?? 0)) / mana);
  for (const part of esc.other ?? []) {
    const count = typeof (part as { count?: unknown }).count === 'number' ? (part as { count: number }).count : 1;
    if (part.kind === 'discard') room = Math.min(room, Math.floor(hand(ctx, ctx.me).filter((h) => h !== top).length / Math.max(1, count)));
    else if (part.kind === 'sacrifice') room = Math.min(room, Math.floor(battlefield(ctx, ctx.me).filter((id) => matches(ctx, id, part.filter)).length / Math.max(1, count)));
    else if (part.kind === 'payLife' && typeof part.amount === 'number' && part.amount > 0) room = Math.min(room, Math.max(0, Math.ceil(life(ctx, ctx.me) / part.amount) - 1));
    else room = Math.min(room, 0); // a cost the bot can't count: the first mode only
  }
  return room;
}

/** CR 700.2i: "Choose up to N {P} worth of modes": N and each mode's pawprints, read from the spell being cast (on top of the stack, CR 601.2a). */
/**
 * Whether the bot's mana pays the spell on the stack with these modes chosen: its mana cost, each mode's own cost (spree, CR 702.172a) and the escalate
 * cost of each mode beyond the first (CR 700.2h, 702.120a); the engine refuses a set of modes that costs more. A spell without mode costs: always.
 */
function modeCostsPayable(ctx: Ctx): (ids: readonly string[]) => boolean {
  const top = stackTop(ctx);
  const modes = top !== null ? programOf(stackAbility(ctx, top))?.modes : undefined;
  const o = top !== null ? ctx.view.objects[top] : undefined;
  const keyword = (ctx.view.defs[o?.defId ?? '']?.faces[o?.stack?.face ?? 0]?.abilities ?? []).find((a) => a.kind === 'keyword' && a.keyword === 'escalate');
  const escalate = modes?.escalate ?? (keyword?.kind === 'keyword' ? keyword.cost : undefined);
  if (top === null || modes === undefined || (escalate === undefined && modes.options.every((m) => m.cost === undefined))) return () => true;
  const units = manaUnits(ctx);
  const base = [...(ctx.chars(top)?.manaCost ?? []).filter((m) => m.kind !== 'variable'), ...(castTax(ctx, top) > 0 ? [{ kind: 'generic' as const, amount: castTax(ctx, top) }] : [])];
  // "Escalate--Tap an untapped creature you control." (Collective Effort): each tap uses a permanent that makes no mana while there is one, else a mana source
  const taps = (escalate?.other ?? []).filter((p): p is Extract<typeof p, { kind: 'tapUntapped' }> => p.kind === 'tapUntapped');
  const steady = escalate !== undefined && (escalate.other ?? []).every((p) => p.kind === 'tapUntapped') && escalate.tap !== true;
  const perMode = taps.reduce((n, p) => n + (typeof p.count === 'number' ? p.count : 1), 0);
  const makesMana = manaSourceIds(ctx);
  const types = taps.flatMap((p) => p.filter.types ?? []);
  const tappable = battlefield(ctx, ctx.me).filter((id) => !ctx.view.objects[id]?.tapped && (types.length === 0 || types.some((t) => isType(ctx, id, t))));
  const spare = tappable.filter((id) => !makesMana.has(id)).length;
  return (ids) => {
    if (modes.options.some((m, i) => ids.includes(String(i)) && m.cost !== undefined && ((m.cost.other ?? []).length > 0 || m.cost.tap === true))) return true; // a cost other than mana: the engine weighs it
    const beyond = Math.max(0, ids.length - 1);
    if (beyond > 0 && escalate !== undefined && !steady) return true; // an escalate cost of another kind: the engine weighs it
    const tapped = beyond * perMode;
    if (tapped > tappable.length) return false;
    const extra = ids.flatMap((id) => modes.options[Number(id)]?.cost?.mana ?? []);
    const more = Array.from({ length: beyond }, () => escalate?.mana ?? []).flat();
    const lost = Math.max(0, tapped - spare); // mana sources tapped for the cost no longer pay mana
    return payable(units, [...base, ...extra, ...more, ...(lost > 0 ? [{ kind: 'generic' as const, amount: lost }] : [])]);
  };
}

function pawprintBudget(ctx: Ctx): { total: number; weights: number[] } | undefined {
  const top = stackTop(ctx);
  const modes = top !== null ? programOf(stackAbility(ctx, top))?.modes : undefined;
  if (modes?.pawprints === undefined) return undefined;
  return { total: modes.pawprints, weights: modes.options.map((o) => o.pawprints ?? 0) };
}

/**
 * CR 700.2i, 700.2d: the modes worth most whose pawprints add up to the budget at most (a mode chosen again counts again), at most `max` modes. A
 * small exact search: the budget and the number of modes are a handful.
 */
function pawprintModes(d: ChooseOptionDecision, ranked: { id: string; s: number }[], budget: { total: number; weights: number[] }): string[] {
  const weight = (id: string): number => budget.weights[Number(id)] ?? Infinity;
  const usable = ranked.filter((r) => weight(r.id) <= budget.total && weight(r.id) > 0);
  let best: { s: number; ids: string[] } = { s: -Infinity, ids: [] };
  const search = (from: number, left: number, ids: string[], s: number): void => {
    if (ids.length >= d.min && (s > best.s || (s === best.s && ids.length < best.ids.length))) best = { s, ids: [...ids] };
    if (ids.length >= d.max) return;
    for (let i = from; i < usable.length; i++) {
      const r = usable[i]!;
      if (weight(r.id) > left || (r.s <= 0 && ids.length >= d.min)) continue;
      ids.push(r.id);
      search(d.allowRepeat ? i : i + 1, left - weight(r.id), ids, s + r.s);
      ids.pop();
    }
  };
  search(0, budget.total, [], 0);
  return best.ids;
}

/**
 * CR 700.2d: "You may choose the same mode more than once" (Mystic Confluence, Fiery Confluence): the mix of modes worth most, each copy of a mode
 * counted for what it adds: a targeted mode again adds nothing unless it deals damage (bouncing the same creature three times returns it once), a
 * "damage to each creature" mode again deals the damage again (a third ping that kills the bot's own creature is a loss). Undefined: not the bot's
 * own spell, or a mode it can't read.
 */
function repeatModes(ctx: Ctx, d: ChooseOptionDecision, ranked: { id: string; s: number }[], loss: (id: string) => number): string[] | undefined {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return undefined;
  const modes = modePrograms(programOf(stackAbility(ctx, top)));
  const opts = ranked.filter((r) => r.s > -5 && modes[Number(r.id)] !== undefined);
  if (opts.length === 0 || opts.length > 6 || d.max > 5 || opts.some((r) => r.s === -1)) return undefined;
  // the worth of k copies of a mode: its first copy as scored, then what each further copy adds
  const worth = (r: { id: string; s: number }, k: number): number => {
    if (k === 0) return 0;
    const s = summarize(modes[Number(r.id)]);
    const flat = s.draws * 3 + s.tokens * 2 + s.lifeGain * 0.3 + s.oppDamage * 0.6 + s.other * 0.3;
    // the bot answers each copy's target on its own and can't see the earlier copy's (the spell's targets are filled in once all are chosen), so a
    // further copy of a mode that doesn't deal damage would go to the same target again and is worth nothing more
    const picked = (j: number): number => s.uses.reduce((n, u) => n + (u.kind !== 'damage' ? (j === 1 ? 0 : NaN) : bestPick(ctx, { ...u, spec: { ...u.spec, min: j, max: j } }, top)?.score ?? NaN), 0);
    const swept = (j: number): number => (s.sweeps.length === 0 ? 0 : massNet(ctx, { ...s, sweeps: s.sweeps.map((w) => (w.kind === 'damage' ? { ...w, damage: w.damage * j } : w)) }));
    let n = r.s;
    for (let j = 2; j <= k; j++) {
      const more = picked(j) - picked(j - 1);
      n += flat + (Number.isNaN(more) ? 0 : more) + swept(j) - swept(j - 1);
    }
    return n;
  };
  let best: { v: number; counts: number[] } | undefined;
  const counts = opts.map(() => 0);
  const search = (i: number, left: number): void => {
    const used = counts.reduce((a, b) => a + b, 0);
    if (i === opts.length) {
      if (used < d.min) return;
      if (!survives(ctx, opts.reduce((n, r, j) => n + counts[j]! * loss(r.id), 0))) return;
      const v = opts.reduce((n, r, j) => n + worth(r, counts[j]!), 0);
      if (best === undefined || v > best.v + 1e-9 || (Math.abs(v - best.v) <= 1e-9 && used < best.counts.reduce((a, b) => a + b, 0))) best = { v, counts: [...counts] };
      return;
    }
    for (let c = 0; c <= left; c++) { counts[i] = c; search(i + 1, left - c); }
    counts[i] = 0;
  };
  search(0, d.max);
  if (best === undefined) return undefined;
  const out = opts.flatMap((r, j) => Array.from({ length: best!.counts[j]! }, () => r.id));
  return out.length > 0 ? out : undefined;
}

/**
 * CR 702.120a: escalate ("Pay this cost for each mode chosen beyond the first", Collective Brutality): as many of the best modes as the bot can pay
 * the escalate cost for, and only while a mode adds more than its escalate cost takes (a discard: the least valuable card in hand, `costPartsLoss`;
 * mana: the lands left after the spell's own cost). `n`: the modes it would choose with no escalate cost. Not the bot's own spell: `n`.
 */
function escalateCount(ctx: Ctx, ranked: { id: string; s: number }[], min: number, n: number): number {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me || n <= 1) return n;
  const o = ctx.view.objects[top];
  const face = ctx.view.defs[o?.defId ?? '']?.faces[o?.stack?.face ?? 0];
  const keyword = face?.abilities.find((a) => a.kind === 'keyword' && /^escalate$/i.test(a.keyword));
  const cost = programOf(stackAbility(ctx, top))?.modes?.escalate ?? (keyword?.kind === 'keyword' ? keyword.cost : undefined);
  if (cost === undefined) return n;
  const spellMana = manaValue(face?.manaCost ?? null, o?.stack?.x ?? 0);
  const loss = (extra: number): number => {
    if (extra === 0) return 0;
    const times = (q: unknown): unknown => (typeof q === 'number' ? q * extra : q === undefined ? extra : q);
    const parts = (cost.other ?? []).map((p) => ({ ...p, ...('count' in p ? { count: times((p as { count?: unknown }).count) } : {}), ...('amount' in p ? { amount: times((p as { amount?: unknown }).amount) } : {}) }));
    if (cost.mana !== undefined && availableMana(ctx, ctx.me) < spellMana + extra * manaValue(cost.mana)) return Infinity;
    return costPartsLoss(ctx, { ...cost, other: parts } as typeof cost);
  };
  let k = 1;
  let worth = ranked[0]?.s ?? 0;
  for (let j = 2; j <= n; j++) {
    const next = worth + ranked[j - 1]!.s;
    if (loss(j - 1) === Infinity || (j > min && next - loss(j - 1) <= worth - loss(k - 1))) break;
    worth = next;
    k = j;
  }
  return Math.max(Math.min(min, n), k);
}

/** The life each mode of the bot's own spell or ability on top of the stack makes the bot lose (CR 700.2, 119.3); none for another player's. */
function modeLosses(ctx: Ctx): number[] {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return [];
  return modeLife(ctx, programOf(stackAbility(ctx, top)), ctx.view.objects[top]?.stack?.x ?? 0);
}

/** CR 700.2: the value of each mode of the spell or ability being cast (the bot's own object on top of the stack). */
function modeScores(ctx: Ctx, indices: number[]): number[] {
  const top = stackTop(ctx);
  const program = top ? programOf(stackAbility(ctx, top)) : undefined;
  const modes = modePrograms(program);
  return indices.map((i) => {
    const m = modes[i];
    if (!m) return 0;
    const s = summarize(m);
    if (s.manual && s.uses.length === 0) return -1;
    const mana = manaModeScore(ctx, m, top);
    if (mana !== undefined) return mana;
    let score = 0;
    for (const u of s.uses) {
      const pick = bestPick(ctx, u, top);
      if (!pick) return -5;
      score += pick.score;
    }
    score += s.draws * 3 + s.tokens * 2 + s.lifeGain * 0.3 + s.oppDamage * 0.6 + s.other * 0.3;
    if (s.lifeGain > 0 && lifeKeepsAlive(ctx, s.lifeGain)) score += 100;
    score += massNet(ctx, s);
    score += eachCountersNet(ctx, m);
    const regen = teamRegenGain(ctx, m, true); // "Regenerate each creature you control" (Golgari Charm): what it saves from being destroyed now (save.ts)
    if (regen !== undefined && regen > 0) score += 100 + regen;
    // "Permanents you control gain indestructible" (CR 702.12b): the creatures it saves from a sweep or removal on the stack, as the cast was scored
    // (only the saving: outside combat a boost to many creatures would otherwise add up to a gain with nothing to save them from)
    for (const b of s.massBoosts ?? []) { const g = massBoostGain(ctx, b, ctx.view.combat === undefined || ctx.view.combat === null); if (g >= 2) score += 100 + g; }
    // "Draw two cards, then discard two cards" (a loot): the discards the bot's hand now can't cover come out of the cards it draws (the hand's own losses
    // are weighed by `massNet`): with an empty hand a loot only sorts the cards, it gains none
    const discards = s.losses.reduce((n, l) => n + (l.kind === 'discard' && l.who === 'you' ? l.count : 0), 0);
    if (discards > 0 && s.draws > 0) score -= Math.min(s.draws, Math.max(0, discards - hand(ctx, ctx.me).length)) * 2.5;
    return score;
  });
}

/**
 * "Put a +1/+1 counter on each creature you control" (Felidar Retreat's second mode, CR 122.1a): a lasting +1/+1 for each of the bot's creatures, worth
 * about what one such counter on a chosen creature is outside combat (targets.ts#countersGain), less on a creature that never attacks; on an opponent's
 * creature the same is a loss. -1/-1 counters the other way round, a creature they kill counted at its whole value (CR 704.5f).
 */
function eachCountersNet(ctx: Ctx, m: EffectProgram): number {
  let n = 0;
  for (const st of m.steps) {
    if (st.op !== 'putCounters' || (st.kind !== '+1/+1' && st.kind !== '-1/-1')) continue;
    let ids = eachObjects(ctx, st.on as ObjRef, ctx.me);
    // "each creature that player controls" of the opponent who chooses the mode (Misfortune: {ref:'anOpponent'}): the opponents' creatures
    const who = ((st.on as { filter?: { controller?: unknown } }).filter?.controller as { ref?: string } | undefined)?.ref;
    if (ids !== null && ids.length === 0 && (who === 'anOpponent' || who === 'opponent')) ids = ctx.opps.flatMap((p) => creatures(ctx, p));
    if (ids === null) continue;
    n -= 0.3; // read here instead of as one of the summary's `other` steps
    const per = typeof st.count === 'number' ? st.count : 1;
    for (const id of ids) {
      const who = controller(ctx, id);
      const sign = who === ctx.me ? 1 : who !== null && ctx.opps.includes(who) ? -1 : 0;
      if (sign === 0 || !isType(ctx, id, 'Creature')) continue;
      const grow = per * (neverAttacks(ctx, id) ? 0.3 : 1.5);
      n += st.kind === '+1/+1' ? sign * grow : -sign * (pt(ctx, id).toughness <= per ? value(ctx, id) : grow);
    }
  }
  return n;
}

/**
 * Life the bot gains that keeps it alive (CR 104.3a, 704.5a): through the harm already on its way (`savesLife`), or, two players on the bot's own turn,
 * through the opponent's attack on the next turn that its creatures at home could not stop (`crackBackLethal`).
 */
function lifeKeepsAlive(ctx: Ctx, n: number): boolean {
  if (savesLife(ctx, n)) return true;
  if (!isMyTurn(ctx) || multi(ctx)) return false;
  const home = creatures(ctx, ctx.me);
  return crackBackLethal(ctx, home) && !crackBackLethal(ctx, home, n);
}

/**
 * CR 700.2, 106.4: a mode that only adds mana (Jeska's Will's "Add {R} for each card in target opponent's hand"). Its target is only counted, not harmed,
 * and the mana empties at the end of the step (CR 500.4), so it is worth something only when it lets the bot cast a nonland card in hand that its mana
 * can't pay for once this spell is paid; otherwise 0, and a mode that does something (exile the top three cards to play them) wins. Undefined for any
 * other mode.
 */
function manaModeScore(ctx: Ctx, m: EffectProgram, top: ObjectId | null): number | undefined {
  if (m.steps.length === 0 || !m.steps.every((st) => st.op === 'addMana')) return undefined;
  const extra: string[][] = [];
  for (const st of m.steps) {
    if (st.op !== 'addMana' || st.who.ref !== 'you') continue;
    for (const u of st.units ?? []) extra.push([...u]);
    // "for each card in target opponent's hand": as many as the most cards any opponent holds
    const dyn = st.dynamic as { type?: string } | undefined;
    if (dyn) for (let i = Math.max(0, ...ctx.opps.map((p) => hand(ctx, p).length)); i > 0; i--) extra.push(dyn.type ? [dyn.type] : ['W', 'U', 'B', 'R', 'G', 'C']);
  }
  if (extra.length === 0) return 0;
  const units = manaUnits(ctx);
  const first = (top !== null ? ctx.chars(top)?.manaCost : undefined) ?? [];
  for (const h of hand(ctx, ctx.me)) {
    const o = ctx.chars(h);
    if (!o || o.types.includes('Land') || !o.manaCost || o.manaCost.length === 0) continue;
    if (payableThen(units, first, [], o.manaCost) || !payableThen(units, first, extra, o.manaCost)) continue;
    return 5;
  }
  return 0;
}

/**
 * CR 700.2 ("An opponent chooses one ...", Misfortune): the bot chooses the mode of another player's spell or ability. Each mode is scored as that
 * player would score it (their "you", the bot as "that player"), and the bot takes the one worth least to them: the scores are turned round.
 * Undefined when the object on top of the stack is the bot's own.
 */
function foeModeScores(ctx: Ctx, indices: number[]): number[] | undefined {
  const top = stackTop(ctx);
  const caster = top !== null ? controller(ctx, top) : undefined;
  if (caster == null || caster === ctx.me) return undefined;
  const others = ctx.view.players.filter((p) => p.id !== caster && !p.hasLost).map((p) => p.id);
  const asCaster: Ctx = { ...ctx, me: caster, opp: ctx.me, opps: [ctx.me, ...others.filter((p) => p !== ctx.me)] };
  // -1 (a mode it can't read) and -5 (no legal choice for it) mark modes the caster's view can't judge: unknown to the bot, not good for it
  return countedAs(caster, () => modeScores(asCaster, indices)).map((v) => (v === -1 || v === -5 ? 0 : -v));
}

/** The bot's own spell on the stack would be paid by sacrificing permanents worth more than it (plays.ts#sacrificeNotWorthIt). */
function sacrificesForCast(ctx: Ctx, d: PayCostDecision): boolean {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return false;
  return sacrificeNotWorthIt(ctx, top, costSymbols(d).reduce((n, m) => n + (m.kind === 'generic' ? m.amount : 1), 0));
}

/**
 * Multikicker on the bot's own spell with {X} in its cost (CR 702.33c, 107.3; Comet Storm): each kick takes mana X would have had, so the kicks are only
 * as many as there are opposing targets for the extra damage, and never so many that X is left at 0. Undefined for a spell without X.
 */
function kicksBesideX(ctx: Ctx, d: ChooseNumberDecision): number | undefined {
  const top = stackTop(ctx);
  const o = top !== null ? ctx.view.objects[top] : undefined;
  if (top === null || !o || controller(ctx, top) !== ctx.me || o.stack?.kind !== 'spell') return undefined;
  const cost = ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.manaCost ?? [];
  const xs = cost.filter((m) => m.kind === 'variable').length;
  if (xs === 0) return undefined;
  const fixed = cost.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : m.kind === 'variable' ? 0 : 1), 0);
  const each = (d.prompt.match(/cost ((?:\{[^}]+\})+) for /)?.[1]?.match(/\{[^}]+\}/g) ?? []).reduce((n, sym) => n + (/^\{\d+\}$/.test(sym) ? Number(sym.slice(1, -1)) : 1), 0) || 1;
  const spare = availableMana(ctx, ctx.me) - fixed;
  const foes = ctx.opps.length + ctx.opps.reduce((n, p) => n + battlefield(ctx, p).filter((id) => isType(ctx, id, 'Creature') || isType(ctx, id, 'Planeswalker')).length, 0);
  let best = { k: d.min, worth: 0 };
  for (let k = d.min; k <= d.max; k++) {
    const x = Math.floor((spare - k * each) / xs);
    if (x <= 0) break;
    const worth = Math.min(k + 1, foes) * x;
    if (worth > best.worth) best = { k, worth };
  }
  return best.k;
}

/**
 * CR 705.2, 608.2c (Squee's Revenge: "Choose a number. Flip a coin that many times or until you lose a flip, whichever comes first. If you win all the flips,
 * draw two cards for each flip."): the payoff grows with the number and the chance of winning every flip shrinks, so the bot picks the number n with the
 * most n * p^n, p being the chance to win one flip (one half, three quarters with one Krark's Thumb, CR 614.1a), and never more cards than its library spares.
 */
function flipsToRisk(ctx: Ctx, d: ChooseNumberDecision): number | undefined {
  if (!/: choose a number$/.test(d.prompt)) return undefined;
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return undefined;
  const steps = programOf(stackAbility(ctx, top))?.steps ?? [];
  const flip = steps.find((st) => st.op === 'flipCoin' && st.untilLose === true && st.times !== undefined);
  if (flip === undefined) return undefined;
  const draws = steps.some((st) => st.op === 'draw');
  const thumbs = battlefield(ctx, ctx.me).filter((id) => /"rule":"coinAdvantage"/.test(JSON.stringify(ctx.view.defs[ctx.view.objects[id]?.defId ?? '']?.faces ?? []))).length;
  const p = 1 - 0.5 ** (2 ** thumbs);
  let best = Math.max(d.min, Math.min(d.max, 1));
  for (let n = best + 1; n <= Math.min(d.max, 20); n++) {
    if (draws && !safeToDraw(ctx, 2 * n)) break;
    if (n * p ** n > best * p ** best) best = n;
  }
  return best;
}

function chooseNumber(ctx: Ctx, d: ChooseNumberDecision): number {
  // A number the engine does not understand (CR 608.2c, `{q:'ask'}`): the least, the value that does nothing, rather than a guess.
  if ((d.rules ?? []).includes('CR 608.2c')) return d.min;
  // CR 107.3a: X as large as the bot can pay (the decision's max), but no more cards drawn than the library can spare (CR 121.4). The spell or ability
  // being cast is on top of the stack (CR 601.2a).
  if (/value for X/i.test(d.prompt)) {
    const top = stackTop(ctx);
    const cap = top !== null && controller(ctx, top) === ctx.me ? drawXCap(ctx, programOf(stackAbility(ctx, top)), d.max) : Infinity;
    let hi = Math.max(d.min, Math.min(d.max, cap));
    if (top === null || controller(ctx, top) !== ctx.me) return hi;
    hi = Math.max(d.min, Math.min(hi, xWithoutSacrifice(ctx, top))); // no creature sacrificed for mana to make X larger (Ashnod's Altar)
    const copyX = xForEnterCopy(ctx, top, d.min, hi); // Mockingbird: the X that reaches the creature it copies, no more
    if (copyX !== undefined) return copyX;
    // CR 104.3b, 119.4, 704.5a: never an X whose life ("As an additional cost to cast this spell, pay X life", "you lose X life") takes the bot's last
    // life; when X costs life, the X the bot survives that does most, the least of those (Toxic Deluge: just the toughness of what it kills).
    const lifeAt = (x: number): number => xLife(ctx, top, x, false);
    // the damage the same effect deals to each player and the permanent's own enter trigger (Molten Disaster, Exocrine) bound X, but are no price the
    // bot weighs X by: the effect hurts its opponents as much
    while (hi > d.min && !survives(ctx, xLife(ctx, top, hi, true))) hi--;
    const lockAbilities = ctx.view.objects[top]?.stack?.kind === 'spell' ? ctx.view.defs[ctx.view.objects[top]!.defId]?.faces[ctx.view.objects[top]!.stack!.face ?? 0]?.abilities ?? [] : [];
    if (lockOnX(lockAbilities)) return Math.max(d.min, lockX(ctx, hi) ?? d.min); // Chalice of the Void: not a number that stops the bot's own hand
    // "{X}...: target creature gets +X/+0" in the bot's own combat (Kessig Wolf Run): the X that leaves the mana its hand still needs (plays.ts#spareXPump)
    const pumpX = spareXOnStack(ctx, top);
    if (pumpX > 0) hi = Math.max(d.min, Math.min(hi, pumpX));
    const byTargets = xForTargets(ctx, top, d.min, hi);
    if (byTargets !== undefined) return byTargets;
    hi = Math.max(d.min, Math.min(hi, xCountersCap(ctx, top))); // Hex Parasite: no more than the counters there are to remove
    // "-X" paid with loyalty (CR 606.4, 107.3a): the least X that does as much as the largest, so the planeswalker keeps the rest (CR 704.5i)
    const ability = stackAbility(ctx, top);
    if (ability?.kind === 'activated' && ability.cost.loyaltyX === true && hi > d.min) {
      const most = xWorth(ctx, top, programOf(ability), hi);
      if (most > 0) for (let x = d.min; x < hi; x++) if (xWorth(ctx, top, programOf(ability), x) >= most) return x;
    }
    if (lifeAt(hi) <= lifeAt(d.min)) return xLeavingMana(ctx, top, d.min, hi);
    const program = programOf(stackAbility(ctx, top));
    let best = { x: d.min, worth: xWorth(ctx, top, program, d.min) };
    for (let x = d.min + 1; x <= hi; x++) { const worth = xWorth(ctx, top, program, x); if (worth > best.worth) best = { x, worth }; }
    return best.x;
  }
  const swept = sweptNumber(ctx, d);
  if (swept !== undefined) return swept;
  const flips = flipsToRisk(ctx, d);
  if (flips !== undefined) return flips;
  if (/prevent/i.test(d.prompt)) return d.max; // prevention as much as allowed (CR 615.7)
  // a repeatable optional cost of the bot's own spell paid only in mana (multikicker CR 702.33c, squad CR 702.157a, replicate CR 702.56a; Everflowing
  // Chalice, Joraga Warcaller): each payment adds a counter, a token or a copy, so as many as the mana pays (the engine's max); after a cancelled attempt, none
  if (/^How many times do you pay the [a-z ]+ cost (?:\{[^}]+\})+ for .+\?$/.test(d.prompt) && (d.rules ?? []).some((r) => ['CR 702.33c', 'CR 702.157a', 'CR 702.56a'].includes(r))) {
    if (ctx.cancels !== 0) return d.min;
    return multikickerWithX(ctx, d) ?? kicksBesideX(ctx, d) ?? d.max;
  }
  // "Join forces -- starting with you, each player may pay any amount of mana" (CR 207.2c, 608.2d) on the bot's own spell: all it can, but no more cards
  // drawn than the library can spare (CR 121.4); an opponent's is left to its caster
  if (/: pay .+ how many times\? \(up to \d+\)$|: how much (?:energy|life) do you pay\? \(0 to \d+\)/.test(d.prompt)) { // energy or life is asked as an amount (effects/handlers/pay.ts)
    const top = stackTop(ctx);
    if (top === null || controller(ctx, top) !== ctx.me) return d.min;
    const steps = programOf(stackAbility(ctx, top))?.steps ?? [];
    if (!steps.some((st) => st.op === 'pay' && (st as { anyAmount?: boolean }).anyAmount === true)) return d.min;
    const draws = steps.some((st) => st.op === 'draw');
    // CR 107.14, 120.3, 704.5g: energy paid for "that much damage" to a target creature or planeswalker (Harnessed Lightning, Galvanic Discharge) is only what kills it; the rest is kept
    const pay = steps.find((st) => anyEnergy(st));
    const hit = pay === undefined ? undefined : steps.find((st) => st.op === 'damage' && typeof st.amount === 'object' && st.amount.q === 'resultCount' && st.amount.step === (pay as { as?: string }).as && st.to.ref === 'target');
    if (hit !== undefined && hit.op === 'damage' && hit.to.ref === 'target') {
      const [t] = chosenTargets(ctx, top, hit.to.id);
      const o = t?.kind === 'object' ? ctx.view.objects[t.id] : undefined;
      if (t?.kind === 'object' && o?.zone === 'battlefield' && isType(ctx, t.id, 'Creature')) return controller(ctx, t.id) === ctx.me ? d.min : Math.max(d.min, Math.min(d.max, lethalDamage(ctx, t.id)));
      // CR 120.3c, 704.5i: on a planeswalker (Galvanic Discharge) its loyalty is enough
      if (t?.kind === 'object' && o?.zone === 'battlefield' && isType(ctx, t.id, 'Planeswalker')) return controller(ctx, t.id) === ctx.me ? d.min : Math.max(d.min, Math.min(d.max, o.counters['loyalty'] ?? 0));
    }
    let n = d.max;
    while (draws && n > d.min && !safeToDraw(ctx, n)) n--;
    return n;
  }
  // "draw up to N cards" (CR 121.1, 608.2d; Truce): as many as the library can spare, unless the life it would gain instead is what keeps the bot alive
  if (/: draw how many cards\? \(up to \d+\)$/.test(d.prompt)) {
    const top = stackTop(ctx);
    const gains = top !== null && /"op":"gainLife"/.test(JSON.stringify(programOf(stackAbility(ctx, top))?.steps ?? []));
    if (gains && life(ctx, ctx.me) <= 5) return d.min;
    let n = d.max;
    while (n > d.min && !safeToDraw(ctx, n)) n--;
    return n;
  }
  // CR 614.12a, 119.4: "as this enters, pay any amount of life" sizes the bot's own permanent (Minion of the Wastes, Phyrexian Processor): a third of
  // its life, never so much that it is left near death
  if (/^As .+ enters, pay any amount of life/.test(d.prompt)) return Math.max(d.min, Math.min(d.max, Math.floor(life(ctx, ctx.me) / 3)));
  // CR 608.2d (Choice of Damnations): the number chosen is either life lost or the permanents kept: as many as it has, up to half its life
  const top = stackTop(ctx);
  if (/: choose a number(?: \(|$)/.test(d.prompt) && top !== null && controller(ctx, top) !== ctx.me) {
    const text = oracleOf(ctx, top);
    if (/lose that much life/i.test(text) && /sacrifices? all but that many permanents/i.test(text)) {
      return Math.max(d.min, Math.min(d.max, battlefield(ctx, ctx.me).length, Math.floor(life(ctx, ctx.me) / 2)));
    }
  }
  return d.min;
}

/**
 * CR 702.33c, 107.3a, 601.2b (Comet Storm: "deals X damage to each of one target and another target for each time this spell was kicked"): multikicker on
 * a spell with {X} in its mana cost is asked before X, so every kick paid is mana X can't have; the most kicks the engine allows can leave X = 0. With B
 * mana left over the spell's other costs and each kick costing c, k kicks do about (k + 1) * (B - k * c): the k that does most, X at least 1. A spell that
 * deals damage gets no more kicks than there are opponents and their creatures, planeswalkers and battles beyond the first target. Undefined for a spell
 * without X (each kick then adds its own counter or token: as many as the mana pays).
 */
function multikickerWithX(ctx: Ctx, d: ChooseNumberDecision): number | undefined {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return undefined;
  const cost = ctx.chars(top)?.manaCost ?? [];
  if (!cost.some((m) => m.kind === 'variable')) return undefined;
  const units = (ms: readonly { kind: string; amount?: number }[]): number => ms.reduce((n, m) => n + (m.kind === 'generic' ? (m.amount ?? 0) : m.kind === 'variable' ? 0 : 1), 0);
  const kick = Math.max(1, [...d.prompt.matchAll(/\{([^}]+)\}/g)].reduce((n, m) => n + (/^\d+$/.test(m[1]!) ? Number(m[1]) : 1), 0));
  const budget = availableMana(ctx, ctx.me) - units(cost) - costChange(ctx, top);
  let most = d.max;
  if (/\bdamage\b/i.test(oracleOf(ctx, top))) {
    const foes = ctx.view.players.filter((p) => p.id !== ctx.me && !p.hasLost);
    const targets = foes.length + foes.reduce((n, p) => n + battlefield(ctx, p.id).filter((id) => isType(ctx, id, 'Creature') || isType(ctx, id, 'Planeswalker') || isType(ctx, id, 'Battle')).length, 0);
    most = Math.min(most, targets - 1);
  }
  let best = { k: d.min, worth: (d.min + 1) * (budget - d.min * kick) };
  for (let k = d.min + 1; k <= most; k++) {
    const x = budget - k * kick;
    if (x < 1) break;
    if ((k + 1) * x > best.worth) best = { k, worth: (k + 1) * x };
  }
  return Math.max(d.min, Math.min(d.max, best.k));
}

/**
 * CR 608.2d (Void: "Choose a number. Destroy all artifacts and creatures with mana value equal to that number"): on the bot's own spell or ability, the
 * number whose destroy or exile of each matching permanent takes the most from its opponents less what it costs the bot; none that gains: undefined.
 */
function sweptNumber(ctx: Ctx, d: ChooseNumberDecision): number | undefined {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me || !/: choose a number$/.test(d.prompt)) return undefined;
  const steps = programOf(stackAbility(ctx, top))?.steps ?? [];
  const sweeps = steps.flatMap((st) => {
    if (st.op !== 'destroy' && !(st.op === 'move' && st.to.zone === 'exile')) return [];
    const what = (st as { what?: { ref?: string; filter?: ObjectFilter } }).what;
    const mv = what?.ref === 'each' ? (what.filter?.manaValue as { op?: string; value?: { q?: string } } | undefined) : undefined;
    return mv?.op === '==' && mv.value?.q === 'chosenNumber' ? [{ ...what!.filter!, manaValue: undefined }] : [];
  });
  if (sweeps.length === 0) return undefined;
  const worth = new Map<number, number>();
  for (const id of ctx.view.zones.battlefield) {
    const mv = ctx.chars(id)?.manaValue;
    if (mv === undefined || mv < d.min || mv > d.max || !sweeps.some((f) => matches(ctx, id, f as ObjectFilter))) continue;
    worth.set(mv, (worth.get(mv) ?? 0) + (controller(ctx, id) === ctx.me ? -1 : 1) * Math.max(1, value(ctx, id)));
  }
  const [n, w] = [...worth].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] ?? [undefined, 0];
  return w > 0 ? n : undefined;
}

/**
 * Life the bot's own spell or ability on top of the stack takes from it for an X (CR 107.3a): the "pay N life" parts of its additional costs (CR 601.2f)
 * or of the ability's cost, which are paid after X is announced (CR 601.2b, 601.2h), and the life its effect makes the bot lose.
 */
function xLife(ctx: Ctx, top: ObjectId, x: number, symmetric: boolean): number {
  const ab = stackAbility(ctx, top);
  const o = ctx.view.objects[top];
  let n = 0;
  if (o?.stack?.kind === 'spell') {
    n += additionalLife(ctx, top, x);
    // the mana the spell costs at this X, and what the sources paying it take (CR 601.2g, 605)
    const mana = ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.manaCost ?? [];
    n += painPlan(ctx, mana.filter((m) => m.kind !== 'variable'), mana.filter((m) => m.kind === 'variable').length * x).life;
    // CR 107.3m: a permanent spell's "when ~ enters, it deals X damage to each player" (Exocrine) uses the X it was cast with
    for (const a of symmetric ? ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.abilities ?? [] : []) {
      if (a.kind === 'triggered' && a.trigger.on.some((t) => t.ev === 'zoneChange' && (t as { subject?: { self?: boolean } }).subject?.self === true && (t as { to?: string }).to === 'battlefield')) n += effectLife(ctx, a.effect, x);
    }
  } else if (ab?.kind === 'activated') n += costLife(ctx, { ...(ab.cost.other ? { other: ab.cost.other } : {}) }, x);
  return n + effectLife(ctx, programOf(ab), x, (id) => chosenTargets(ctx, top, id), symmetric);
}

/** The "pay N life" parts of the additional costs of the bot's spell on the stack, at this X (CR 601.2f, 118.3). */
function additionalLife(ctx: Ctx, top: ObjectId, x: number): number {
  const o = ctx.view.objects[top];
  if (o?.stack?.kind !== 'spell') return 0;
  let n = 0;
  for (const st of ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.abilities ?? []) {
    if (st.kind !== 'static') continue;
    for (const e of st.effects) if (e.s === 'additionalCost') n += (e.cost.other ?? []).reduce((m, p) => m + (p.kind === 'payLife' ? qty(p.amount, x) : 0), 0);
  }
  return n;
}

/** The life the additional costs of the spell the bot is casting still take, at the X it announced (paid after the mana, CR 601.2h). */
/** The source of the bot's activated ability on top of the stack, whose cost is being paid (CR 602.2a-b). */
function activatingSource(ctx: Ctx): ObjectId | undefined {
  const top = stackTop(ctx);
  const info = top === null ? undefined : ctx.view.objects[top]?.stack;
  return info?.kind === 'activated' && controller(ctx, top!) === ctx.me ? info.sourceId : undefined;
}

function castLifeCost(ctx: Ctx): number {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return 0;
  return additionalLife(ctx, top, ctx.view.objects[top]?.stack?.x ?? 0);
}

/** What an X does for the bot (CR 107.3a): its targets' worth, cards, tokens, damage to the opponents and creatures a sweep kills (as `modeScores`). */
function xWorth(ctx: Ctx, top: ObjectId, program: ReturnType<typeof programOf>, x: number): number {
  const s = summarize(program, x);
  let score = 0;
  for (const u of s.uses) score += bestPick(ctx, u, top)?.score ?? 0;
  score += s.draws * 3 + s.tokens * 2 + s.lifeGain * 0.3 + s.oppDamage * 0.6;
  score += massNet(ctx, s);
  return score;
}

/**
 * CR 601.2c, 107.3a: a target whose filter compares its mana value, power or toughness with X ("target creature with mana value X") exists only for some values of X, and a
 * value with no legal target is refused. The X (from `lo` to `hi`) whose best targets are worth most, the larger one on a tie; undefined when no
 * target of the spell depends on X, or no value has one.
 */
/**
 * CR 107.3a, 601.2b: the X of the bot's own spell when a smaller X does as much as the largest (Fireball at a 4/4 with eight lands) and the mana it
 * keeps casts another nonland card of its hand this turn (Grizzly Bears): the least such X. Otherwise the largest X it can pay.
 */
/**
 * A creature spell that may enter as a copy of a creature "with mana value less than or equal to the amount of mana spent to cast" it (Mockingbird,
 * CR 707.9, 107.3a): the least X that reaches the most valuable creature it could copy at the largest X; with none to copy, the least X.
 */
function xForEnterCopy(ctx: Ctx, top: ObjectId, lo: number, hi: number): number | undefined {
  const o = ctx.view.objects[top];
  if (o?.stack?.kind !== 'spell') return undefined;
  const face = ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0];
  const statics = (face?.abilities ?? []).filter((a) => a.kind === 'static');
  if (!statics.some((a) => /"copy":\{"of":\{[^]*"q":"manaSpent"/.test(JSON.stringify(a)))) return undefined;
  const cost = face?.manaCost ?? [];
  const xs = cost.filter((m) => m.kind === 'variable').length;
  if (xs === 0) return undefined;
  const fixed = cost.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : m.kind === 'variable' ? 0 : 1), 0);
  const mv = (id: ObjectId): number => ctx.chars(id)?.manaValue ?? Infinity;
  const best = ctx.view.zones.battlefield.filter((id) => id !== top && isType(ctx, id, 'Creature') && mv(id) <= fixed + hi * xs)
    .sort((a, b) => value(ctx, b) - value(ctx, a))[0];
  if (best === undefined) return lo;
  return Math.max(lo, Math.min(hi, Math.ceil(Math.max(0, mv(best) - fixed) / xs)));
}

/** The spare X (plays.ts#spareXPump) of the bot's own activated ability on top of the stack, announced before its costs are paid (CR 601.2b, 602.2b); 0 for any other. */
function spareXOnStack(ctx: Ctx, top: ObjectId): number {
  const info = ctx.view.objects[top]?.stack;
  const ability = stackAbility(ctx, top);
  if (info?.kind !== 'activated' || ability?.kind !== 'activated' || info.sourceId === undefined) return 0;
  return spareXPump(ctx, info.sourceId, ability, 'myCombat');
}

function xLeavingMana(ctx: Ctx, top: ObjectId, lo: number, hi: number): number {
  const o = ctx.view.objects[top];
  if (o?.stack?.kind !== 'spell' || hi <= lo) return hi;
  const cost = ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.manaCost ?? [];
  const xs = cost.filter((m) => m.kind === 'variable').length;
  if (xs === 0) return hi;
  const fixed = cost.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : m.kind === 'variable' ? 0 : 1), 0);
  const spare = Math.max(0, availableMana(ctx, ctx.me) - fixed - hi * xs);
  // a card it can cast once the X spell has resolved: its colors made by the bot's permanents, and an instant or flash card outside its own main phase
  const made = new Set(battlefield(ctx, ctx.me).flatMap((id) => { const c = ctx.chars(id); return c ? colorsMade(c) : []; }));
  const main = ctx.view.turn.activePlayer === ctx.me && /^main/.test(ctx.view.turn.step) && ctx.view.zones.stack.length === 1;
  const others = hand(ctx, ctx.me).flatMap((id) => {
    const c = ctx.chars(id);
    if (id === top || !c || c.types.includes('Land')) return [];
    if (!main && !c.types.includes('Instant') && !c.abilities.some((a) => a.def.kind === 'keyword' && a.def.keyword === 'flash')) return [];
    if (!(c.manaCost ?? []).every((m) => m.kind !== 'colored' || made.has(m.color))) return [];
    return [c.manaValue];
  });
  const program = programOf(stackAbility(ctx, top));
  const most = xWorth(ctx, top, program, hi);
  if (most <= 0) return hi;
  for (let x = lo; x < hi; x++) {
    if (!others.some((mv) => mv > spare && mv <= spare + (hi - x) * xs)) continue;
    if (xWorth(ctx, top, program, x) >= most) return x;
  }
  return hi;
}

/**
 * CR 107.3a, 122.1, 608.2d: "remove up to X counters from target permanent" (Hex Parasite) takes no more counters than the permanent has, so an X above
 * the most counters any permanent on the battlefield has (of the step's kind, or of all kinds) buys nothing and only spends mana or life. Infinity when
 * the ability's X does anything else.
 */
function xCountersCap(ctx: Ctx, top: ObjectId): number {
  const steps = programOf(stackAbility(ctx, top))?.steps ?? [];
  const usesX = steps.filter((st) => JSON.stringify(st).includes('"q":"X"'));
  if (usesX.length === 0) return Infinity;
  if (!usesX.every((st) => st.op === 'removeCounters' && st.upTo === true && typeof st.count === 'object' && (st.count as { q?: string }).q === 'X' && (st.from as { ref?: string }).ref === 'target')) return Infinity;
  const kinds = new Set(usesX.map((st) => (st.op === 'removeCounters' ? st.kind : 'any')));
  let most = 0;
  for (const id of ctx.view.zones.battlefield) {
    const c = ctx.view.objects[id]?.counters ?? {};
    const n = Object.entries(c).reduce((a, [k, v]) => a + (kinds.has('any') || kinds.has(k as never) ? (v ?? 0) : 0), 0);
    most = Math.max(most, n);
  }
  return most;
}

function xForTargets(ctx: Ctx, top: ObjectId, lo: number, hi: number): number | undefined {
  // the mana value, power or toughness compared with X ("target creature with power X", Ent-Draught Basin)
  const STATS = ['manaValue', 'power', 'toughness'] as const;
  const byX = (f: NonNullable<TargetSpec['filter']>): (typeof STATS)[number][] => STATS.filter((k) => typeof f[k]?.value === 'object' && (f[k]!.value as { q?: string }).q === 'X');
  const uses = stackSummary(ctx, top).uses.filter((u) => u.spec.filter !== undefined && byX(u.spec.filter).length > 0);
  if (uses.length === 0) return undefined;
  let best: { x: number; score: number } | undefined;
  for (let x = hi; x >= lo; x--) {
    let score = 0;
    let ok = true;
    for (const u of uses) {
      const filter = { ...u.spec.filter! };
      for (const k of byX(u.spec.filter!)) filter[k] = { op: u.spec.filter![k]!.op, value: x };
      const pick = bestPick(ctx, { ...u, spec: { ...u.spec, filter } }, top);
      if (pick === null) { ok = false; break; }
      score += pick.score;
    }
    if (ok && (best === undefined || score > best.score)) best = { x, score };
  }
  return best?.x;
}

/**
 * A color chosen to hurt (CR 105.1): protection from it (CR 702.16), damage from sources of it prevented, "return / destroy / exile all ... of the chosen
 * color", "discards all cards of that color", "creatures of the chosen color can't attack". The bot names the color of the opponents' permanents, less its
 * own when the effect reaches everyone's ("all ..."). Any other color choice (mana, "creatures of the chosen color get +1/+1") is the color the bot needs
 * most: colored symbols in hand first, then its permanents' colors (CR 106.1b).
 */
function chooseColor(ctx: Ctx, d: ChooseColorDecision): ManaType {
  const text = colorSourceText(ctx, d.prompt);
  // "protection from the color of your choice" in answer to an opponent's spell aimed at the bot's permanent: that spell's color (CR 702.16b, 608.2b)
  if (/protection from (the color of your choice|the chosen color)/i.test(text)) {
    const threat = threatColor(ctx, d.options);
    if (threat !== undefined) return threat;
    // on the bot's own turn before attacks: the color that leaves the opponent no blocker for a lethal attack (rescue.ts#pushThrough)
    const push = pushColor(ctx);
    if (push !== undefined && (d.options as readonly string[]).includes(push)) return push as ManaType;
    // in combat: the color of the creatures its creature fights or that could block it (CR 702.16e, 702.16f)
    const fightColor = combatShieldColor(ctx);
    if (fightColor !== undefined && (d.options as readonly string[]).includes(fightColor)) return fightColor as ManaType;
  }
  if (HOSTILE_COLOR.test(text)) {
    const all = /\b(return|destroy|exile|tap) all\b/i.test(text);
    const worth = (c: string): number => ctx.opps.reduce((n, p) => n + colorWorth(ctx, p, c), 0) - (all ? colorWorth(ctx, ctx.me, c) : 0);
    const own = ownColorCounts(ctx);
    // protection or prevention while an opponent's spell or ability is on the stack: its color first (CR 702.16b, 105.2)
    const threat = threatColors(ctx);
    const first = (c: string): number => (threat.includes(c) ? 1 : 0);
    // ties (nothing of the opponents' is known): the color the bot uses least
    return [...d.options].sort((a, b) => first(b) - first(a) || worth(b) - worth(a) || (own.get(a) ?? 0) - (own.get(b) ?? 0))[0]!;
  }
  const count = ownColorCounts(ctx);
  return [...d.options].sort((a, b) => (count.get(b) ?? 0) - (count.get(a) ?? 0))[0]!;
}

/** The color of the latest opponent's spell or ability on the stack that targets one of the bot's permanents, among the options. */
function threatColor(ctx: Ctx, options: readonly ManaType[]): ManaType | undefined {
  for (const sid of [...ctx.view.zones.stack].reverse()) {
    if (controller(ctx, sid) === ctx.me) continue;
    const aims = (ctx.view.objects[sid]?.stack?.targets ?? []).some((ts) => ts.some((x) => x.kind === 'object' && controller(ctx, x.id) === ctx.me));
    if (!aims) continue;
    const c = (ctx.chars(sid)?.colors ?? []).find((x) => (options as readonly string[]).includes(x));
    if (c !== undefined) return c as ManaType;
  }
  return undefined;
}

const CHOSEN = '(the chosen color|that color|the color of your choice)';
const HOSTILE_COLOR = new RegExp([
  `protection from ${CHOSEN}`,
  `prevent [^.]*\\b${CHOSEN}`,
  `\\b${CHOSEN}[^.]*\\bprevent`,
  `\\b(return|destroy|exile|tap) all [^.]*\\b${CHOSEN}`,
  `\\b(discards?|sacrifices?) [^.]*\\b${CHOSEN}`,
  `\\bdamage to each [^.]*\\b${CHOSEN}`,
  `\\bof ${CHOSEN}[^.]*\\b(can't|would deal damage to you|deals damage to you)`,
  `\\bcan't cast spells of ${CHOSEN}`,
].join('|'), 'i');

/** The Oracle text of the card a color prompt names ("<name>: choose a color", "As <name> enters, choose a color.", "As <name> becomes attached ..."). */
function colorSourceText(ctx: Ctx, prompt: string): string {
  const name = /^As (.+?) (?:enters|becomes attached)\b/.exec(prompt)?.[1] ?? /^(.+?): /.exec(prompt)?.[1];
  if (name === undefined) return '';
  const def = Object.values(ctx.view.defs).find((x) => x?.name === name);
  // each line without its cost ("Discard a card: ~ becomes the color of your choice")
  return def ? def.faces.map((f) => f.oracleText ?? '').join('\n').split('\n').map((l) => l.replace(/^[^:"]*:\s/, '')).join('\n') : '';
}

const LAND_COLORS: Readonly<Record<string, string>> = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' };

/** What a player's permanents of color `c` are worth: their value; a land by its basic land types (the color of mana it makes), 1 each. */
function colorWorth(ctx: Ctx, p: PlayerId, c: string): number {
  let n = 0;
  for (const id of battlefield(ctx, p)) {
    const ch = ctx.chars(id);
    if (!ch) continue;
    if (ch.types.includes('Land')) { if (ch.subtypes.some((t) => LAND_COLORS[t] === c)) n += 1; continue; }
    if ((ch.colors as readonly string[]).includes(c)) n += Math.max(1, value(ctx, id));
  }
  return n;
}

function ownColorCounts(ctx: Ctx): Map<string, number> {
  const count = new Map<string, number>();
  for (const id of hand(ctx, ctx.me)) {
    for (const s of ctx.chars(id)?.manaCost ?? []) {
      const cols = s.kind === 'colored' ? [s.color] : s.kind === 'hybrid' ? s.colors : [];
      for (const c of cols) count.set(c, (count.get(c) ?? 0) + 2);
    }
  }
  for (const id of battlefield(ctx, ctx.me)) for (const c of ctx.chars(id)?.colors ?? []) count.set(c, (count.get(c) ?? 0) + 1);
  return count;
}

/** CR 201.3 (core/validate.ts): a card with these types fits the kind of card name asked for; edh-e-8: 'artifact' and 'nonartifactNonland' too. */
function cardKindFits(types: readonly string[], kind: NonNullable<ChooseNameDecision['cardKind']>, supertypes: readonly string[] = []): boolean {
  // edh-e-126 (CR 201.3, 205.4): a noncreature, nonland card; a nonbasic land card; any card but a basic land card
  if (kind === 'noncreatureNonland') return !types.includes('Creature') && !types.includes('Land');
  if (kind === 'nonbasicLand') return types.includes('Land') && !supertypes.includes('Basic');
  if (kind === 'notBasicLandName') return !(types.includes('Land') && supertypes.includes('Basic'));
  if (kind === 'creature') return types.includes('Creature');
  if (kind === 'artifact') return types.includes('Artifact');
  if (kind === 'nonartifactNonland') return !types.includes('Artifact') && !types.includes('Land');
  return types.includes('Land') === (kind === 'land');
}

/** CR 607.2d, 608.2d: name what the opponent has shown most of; a creature type the bot itself has most of. */
function chooseName(ctx: Ctx, d: ChooseNameDecision): string {
  // the type the effect spares or returns for the bot, the name its own library is likely to reveal (readings.ts)
  const read = creatureTypeFor(ctx, d) ?? ownTopName(ctx, d) ?? stopperName(ctx, d);
  if (read !== undefined) return read;
  const seen = handNameFor(ctx, d);
  if (seen !== undefined) return seen;
  const tally = new Map<string, number>();
  const add = (name: string | undefined, w = 1): void => { if (name && (!d.options || d.options.includes(name))) tally.set(name, (tally.get(name) ?? 0) + w); };
  const visible = Object.values(ctx.view.objects).filter((o) => ctx.chars(o.id));
  const text = colorSourceText(ctx, d.prompt);
  // "Activated abilities of sources with the chosen name can't be activated unless they're mana abilities" (Pithing Needle): only a card with an
  // activated ability the restriction stops is worth naming (a Mountain's is a mana ability)
  const stopsActivations = /\bactivated abilities of [^.]*\bthe chosen name\b[^.]*\bcan't be activated/i.test(text);
  const stopsMana = stopsActivations && !/unless they're mana abilities/i.test(text);
  const activates = (c: NonNullable<ReturnType<Ctx['chars']>>): boolean => c.abilities.some((a) => a.def.kind === 'activated' && (stopsMana || a.def.isMana !== true));
  // a creature type whose creatures the source shrinks or removes (Engineered Plague): the opponents' creatures, less the bot's own
  const hostileType = d.what === 'creatureType' && HOSTILE_TYPE.test(text);
  // where a creature type stands on the bot's type lines: a race comes before a class ("Goblin Berserker", "Elf Druid"), and the race is what tribal cards reward
  const place = new Map<string, number>();
  const spareOwn = /\bof the chosen (creature )?type your opponents control\b/i.test(text);
  for (const o of visible) {
    const c = ctx.chars(o.id)!;
    const theirs = o.owner !== ctx.me;
    // std-rx28 (CR 201.3): a land or nonland card name only, when the decision says which
    // edh-next-146 (CR 201.3): a creature card name only (Psychic Paper)
    const kindOk = d.cardKind === undefined || cardKindFits(c.types, d.cardKind, (c as { supertypes?: readonly string[] }).supertypes ?? []);
    if (d.what === 'cardName' && theirs && o.kind === 'card' && kindOk && (!stopsActivations || activates(c))) for (const name of c.names.length > 0 ? c.names : [c.name]) add(name, value(ctx, o.id)); // CR 201.4b, 709.4a: one name of a split card or Room
    if (hostileType) {
      if (o.zone === 'battlefield' && c.types.includes('Creature') && (theirs || !spareOwn)) for (const t of c.subtypes) add(t, (theirs ? 1 : -1) * Math.max(1, value(ctx, o.id)));
      continue;
    }
    if (d.what === 'creatureType' && !theirs && c.types.includes('Creature')) c.subtypes.forEach((t, i) => { add(t); place.set(t, Math.min(place.get(t) ?? i, i)); });
    if (d.what === 'cardType' && theirs) for (const t of c.types) add(t);
    if (d.what === 'landType' && theirs) for (const t of c.subtypes) if (c.types.includes('Land')) add(t);
    if (d.what === 'planeswalkerType' && !theirs) for (const t of c.subtypes) if (c.types.includes('Planeswalker')) add(t); // edh-d-94: the planeswalker types of its own planeswalkers (Deification)
  }
  // two of its types on as many creatures (every Elf of Llanowar Elves and Elvish Archdruid is a Druid too): the one its own cards' text names ("Other Elf
  // creatures you control get +1/+1", "for each Elf you control") is the one its lords and counts reward; else the one earlier on the type lines
  if (d.what === 'creatureType' && !hostileType && tally.size > 1) {
    const ownText = visible.filter((o) => o.owner === ctx.me).map((o) => (ctx.view.defs[o.defId]?.faces ?? []).map((f) => f.oracleText ?? '').join('\n'));
    for (const [t, n] of tally) {
      const named = new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(s|es)?\\b`);
      const mentions = ownText.filter((x) => named.test(x)).length;
      if (mentions > 0) tally.set(t, n + Math.min(0.9, mentions * 0.1));
    }
  }
  const top = [...tally].filter((e) => !hostileType || e[1] > 0).sort((a, b) => b[1] - a[1] || (place.get(a[0]) ?? 0) - (place.get(b[0]) ?? 0) || a[0].localeCompare(b[0]))[0]?.[0];
  if (top) return top;
  if (hostileType) {
    // no creature of the opponents' to hit: a type none of the bot's own creatures has
    const own = new Set(creatures(ctx, ctx.me).flatMap((id) => ctx.chars(id)?.subtypes ?? []));
    const spare = (d.options ?? []).find((t) => !own.has(t));
    if (spare !== undefined) return spare;
  }
  if (d.options && d.options.length > 0) return d.options[0]!;
  // a card name of the bot's own cards is never the guess ("Spells with the chosen name can't be cast" would stop the bot itself)
  const owned = new Set(Object.values(ctx.view.objects).filter((o) => o.owner === ctx.me).map((o) => o.defId));
  const nameable = Object.entries(ctx.view.defs).find(([id, x]) => !x.isToken && !owned.has(id) && (d.cardKind === undefined || x.faces.some((f) => cardKindFits(f.types, d.cardKind!, (f as { supertypes?: readonly string[] }).supertypes ?? []))))?.[1];
  const fallback = { cardName: nameable?.faces.find((f) => d.cardKind === undefined || cardKindFits(f.types, d.cardKind, (f as { supertypes?: readonly string[] }).supertypes ?? []))?.name ?? nameable?.name.split(' // ')[0] ?? (d.cardKind === undefined || d.cardKind === 'land' ? undefined : KIND_FALLBACK[d.cardKind]), creatureType: 'Human', cardType: 'Creature', landType: 'Forest', planeswalkerType: 'Jace' }[d.what];
  return fallback ?? 'Forest';
}

/**
 * "Target player reveals their hand and discards all cards with that name" (Cabal Therapy; CR 201.3, 701.9a): the bot's own resolving object discards by
 * the chosen name from a hand, so the name is one of the cards it has seen in an opponent's hand (a card on the battlefield or in a graveyard would be
 * discarded by no one), the name whose copies there are worth most. Undefined when it has seen none there, or the object discards no card by name.
 */
function handNameFor(ctx: Ctx, d: ChooseNameDecision): string | undefined {
  if (d.what !== 'cardName') return undefined;
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return undefined;
  const byName = (ss: readonly EffectStep[]): boolean => ss.some((st) => {
    if (st.op === 'discard' && (st as { filter?: { chosen?: { quality?: string } } }).filter?.chosen?.quality === 'cardName') return true;
    const o = st as unknown as Record<string, unknown>;
    return ['then', 'else', 'do', 'otherwise'].some((k) => Array.isArray(o[k]) && byName(o[k] as EffectStep[]));
  });
  if (!byName(programOf(stackAbility(ctx, top))?.steps ?? [])) return undefined;
  const tally = new Map<string, number>();
  for (const o of Object.values(ctx.view.objects)) {
    if (o.zone !== 'hand' || o.owner === ctx.me || o.kind !== 'card') continue;
    const c = ctx.chars(o.id);
    if (!c || (d.cardKind !== undefined && !cardKindFits(c.types, d.cardKind, (c as { supertypes?: readonly string[] }).supertypes ?? []))) continue;
    for (const name of c.names.length > 0 ? c.names : [c.name]) if (!d.options || d.options.includes(name)) tally.set(name, (tally.get(name) ?? 0) + Math.max(0.5, value(ctx, o.id)));
  }
  return [...tally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
}

/**
 * CR 201.3: a real card name of each kind, for a game in which no card of that kind is known to the bot. Each one is of its kind whatever the game holds
 * (a card name always names the same card), so the engine never refuses it.
 */
const HOSTILE_TYPE = /\b(creatures?|permanents?) of the chosen (creature )?type\b[^.]*\bget -\d|\b(destroy|exile) (all|each) [^.]*\bof the chosen (creature )?type\b|\bof the chosen (creature )?type\b[^.]*\bcan't (block|attack)\b/i;

const KIND_FALLBACK: Record<Exclude<NonNullable<ChooseNameDecision['cardKind']>, 'land'>, string> = {
  nonland: 'Lightning Bolt', noncreatureNonland: 'Lightning Bolt', nonartifactNonland: 'Lightning Bolt', notBasicLandName: 'Lightning Bolt',
  creature: 'Grizzly Bears', artifact: 'Sol Ring', nonbasicLand: 'Command Tower',
};

/**
 * CR 601.2g-h: with a pain land among the sources (Karplusan Forest), the automatic payment keeps it for its colors and spends a basic land the bot's other
 * card needs, so that card later costs damage. When a payment without the sources to keep (`avoid`) costs no life, the bot names those sources itself
 * (Grizzly Bears with Forest and Karplusan Forest's {C}, the Mountain kept for Lightning Bolt). Null otherwise: the automatic payment as before.
 */
/**
 * A payment of a cast's cost with every Phyrexian symbol paid with 2 life (CR 107.4f) and the rest with painless mana, when the mana left after it pays a
 * card in the bot's hand that the mana left after the usual payment (Phyrexian symbols with mana) does not, and the extra life leaves the bot out of
 * reach of the opponent's creatures and shown burn (`affordsLife`, `burnReach`). Only a card it may cast now: in its own main phase
 * any card, otherwise an instant. Null otherwise.
 */
function phyrexianForLater(ctx: Ctx, d: PayCostDecision, lifeLeft: number): Extract<DecisionAnswer, { kind: 'payCost' }> | null {
  if ((ctx.view.players.find((p) => p.id === ctx.me)?.manaPool ?? []).length > 0) return null;
  const symbols = costSymbols(d);
  const phyrexian = symbols.flatMap((m, i) => (m.kind === 'phyrexian' || m.kind === 'hybridPhyrexian' ? [i] : []));
  if (phyrexian.length === 0) return null;
  const usual = painPlan(ctx, symbols);
  const extra = 2 * phyrexian.length - usual.lifeForPhyrexian.length * 2;
  if (!usual.complete || extra <= 0) return null;
  const rest = painPlan(ctx, symbols.filter((_, i) => !phyrexian.includes(i)), 0, new Set(sourcesToKeep(ctx, d.manaSources)));
  if (!rest.complete || rest.life > 0) return null;
  if (!affordsLife(ctx, life(ctx, ctx.me) - lifeLeft + extra, 0) || lifeLeft - extra <= burnReach(ctx)) return null;
  const main = ctx.view.turn.activePlayer === ctx.me && (ctx.view.turn.step === 'main1' || ctx.view.turn.step === 'main2') && ctx.view.zones.stack.length <= 1;
  const after = (acts: readonly { objectId: string }[]) => manaUnits(ctx, new Set(acts.map((x) => x.objectId)));
  const withMana = after(usual.activations);
  const withLife = after(rest.activations);
  const later = hand(ctx, ctx.me).some((h) => {
    const c = ctx.chars(h);
    if (!c || c.types.includes('Land') || !c.manaCost || c.manaCost.length === 0) return false;
    if (!main && !c.types.includes('Instant')) return false;
    const cost = c.manaCost.filter((m) => m.kind !== 'variable');
    return payable(withLife, cost) && !payable(withMana, cost);
  });
  if (!later) return null;
  return { kind: 'payCost', auto: false, activations: rest.activations, lifeForPhyrexian: phyrexian };
}

function painlessAround(ctx: Ctx, d: PayCostDecision, avoid: readonly ObjectId[]): ReturnType<typeof painPlan>['activations'] | null {
  if ((ctx.view.players.find((p) => p.id === ctx.me)?.manaPool ?? []).length > 0) return null;
  const painless = painlessTypes(ctx);
  if (!d.manaSources.some((s) => s.produces.some((t) => painless.get(s.objectId)?.has(t) === false))) return null; // no source that can hurt
  const plan = painPlan(ctx, costSymbols(d), 0, new Set(avoid));
  if (!plan.complete || plan.life > 0 || plan.lifeForPhyrexian.length > 0 || plan.activations.length === 0) return null;
  return plan.activations.some((a) => avoid.includes(a.objectId)) ? null : plan.activations;
}

