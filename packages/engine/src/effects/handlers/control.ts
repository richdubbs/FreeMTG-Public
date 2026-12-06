/**
 * Op handlers: control flow, choices and manual steps (design 8.7). Owner: WP10. The aggregator (handlers/index.ts) spreads this table into OP_HANDLERS; the
 * capability `op:<op>` appears only when the op has a handler here AND a renderer (design 5.2).
 * Ops: if may pay forEach repeat let chooseObjects chooseValue manual. `pay` lives in handlers/pay.ts, the two choices in handlers/choose.ts.
 *
 * None of these changes the game by itself: they decide which other steps run, in which order and for whom (CR 608.2c-f), and the steps they run act
 * through the proposal pipeline.
 */
import { canPayLife } from '../../rules/life';
import { beholdCandidates } from './behold';
import type { EffectStep, ObjRef, PlayerRef } from '../../types/ability';
import type { ObjectId, PlayerId } from '../../types/ids';
import type { ObjHandle, ZoneKind } from '../../types/state';
import { findObjects } from '../../rules/filter';
import { auraCanEnchantPlayer, enchantRestriction } from '../../rules/attachment';
import { charsOfObject } from '../../rules/characteristics';
import { cantHappen, villainousChoiceTimes } from '../../statics/hooks';
import type { ExecCtx, OpHandlers, StepHandler, StepResult } from '../api';
import { evalCond, evalQty } from '../eval';
import { currentObjs, filterCtxOf, linkValue, readInfo, resolveObjs, resolvePlayers, resolveRecipients } from '../refs';
import { seatNeighbor, seatsInTurnOrder } from '../../statics/seats';
import { askManual, notesOf, shownTo } from '../manual';
import { runSteps, spend } from '../run';
import { abilityWords, bindingOf, chooseObjectsHandler, chooseValueHandler } from './choose';
import { canSee } from '../../core/view';
import { payHandler } from './pay';
import { dealPresetShares } from './lifedamage';
import { bindUnrun } from './unrun';
import { ACTION_MACROS } from '../../keywords/actions';
import { canCollectEvidence, evidenceAmount } from './evidence';
import { canForage } from './forage';
import { mayLeadsWith, sentencesOf, verbScore, withName } from '../wording';

type Step<K extends EffectStep['op']> = Extract<EffectStep, { op: K }>;

const NOTHING: StepResult = { performed: false, count: 0 };

/** Players in APNAP order (CR 101.4); players the order does not know (they have left the game) keep their place at the end. */
function inApnap(cx: ExecCtx, ps: PlayerId[]): PlayerId[] {
  const order = cx.g.apnap();
  const rank = (p: PlayerId): number => { const i = order.indexOf(p); return i < 0 ? order.length : i; };
  return [...ps].sort((a, b) => rank(a) - rank(b));
}

function restoreIterating(cx: ExecCtx, before: ExecCtx['iterating']): void {
  if (before === undefined) delete cx.iterating;
  else cx.iterating = before;
}

// ---- if --------------------------------------------------------------------------------------------------------------------------------------------------------

/** CR 608.2c: "If [condition], [then]; otherwise [else]" (also the form of a self-replacement "instead", CR 614.15). Returns what the branch did. */
const ifHandler: StepHandler<Step<'if'>> = (cx, st) => {
  if (evalCond(cx, st.cond)) return runSteps(cx, st.then);
  // edh-zones-22 (CR 608.2c; Birthing Ritual): "If you do, you may put a creature card ... from among those cards onto the battlefield. Put the rest on the bottom ...": a branch not taken has its
  // own options (a `may` of one player) bind nothing, as a declined option does (declinedNames), so the instruction after the `if` that excludes "the chosen cards" excludes none
  // edh-next-138 (CR 608.2c; Baral and Kari Zev, "If you don't, create First Mate Ragavan ... It gains haste until end of turn."): "If you don't" too: the branch not taken made nothing, so what it would have named is nothing
  if (st.else === undefined) bindUnrun(cx, st.then, st.cond.cond === 'did');
  if (st.else === undefined) (cx.skippedIfs ??= new Set()).add(st); // ("If you do" / "If you don't"; any other condition keeps FAST5 T78's reading, model/lint-flow.ts)
  return runSteps(cx, st.else ?? []);
};

// ---- may -------------------------------------------------------------------------------------------------------------------------------------------------------

/**
 * The players who act in a step of the `may` of `player`: the step's own `who`, read as it will be read when the step runs (with `{ref:'iterating'}` = the
 * may player when the `may` is plural). "You may have target opponent discard a card" is acted by the opponent, not by the player who may.
 */
function actorsOf(cx: ExecCtx, who: PlayerRef, player: PlayerId, plural: boolean): PlayerId[] {
  if (!plural) return resolvePlayers(cx, who);
  const before = cx.iterating;
  cx.iterating = player;
  try {
    return resolvePlayers(cx, who);
  } finally {
    restoreIterating(cx, before);
  }
}

/**
 * CR 608.2d: a player can't choose to do something impossible. When the first thing `may` would do can't be done at all (nothing to sacrifice, the object is
 * gone, no card to discard) the player is not asked and does not do it (CR 118.12 Standstill example; 608.2d example: "A player who controls no
 * creatures can't choose the sacrifice option"). "Discard your hand" is never impossible (AF1: an empty hand can be discarded). A numeric count must be
 * met in full (CR 118.3: one who controls one Food can't choose to sacrifice two; CR 701.17b: nor mill two cards from a one-card library). Only shapes
 * whose impossibility is plain are judged; for anything else the player is asked. A discard, a mill or a sacrifice is judged for the players who would do it (the step's `who`): it is impossible only if it is impossible for every one of them.
 */
/**
 * edh-d-97 (CR 406.2, 608.2d; Herigast, Erupting Nullkite ruling 2024-06-07: "You may choose to exile your hand even if you have no cards in hand. If you do, you'll still draw three
 * cards"): the one instruction "exile your hand" (every card of the controller's own hand): it can always be chosen and is done once chosen, an empty hand included.
 */
const WHOLE_HAND_EXILE = '{"op":"move","what":{"ref":"each","filter":{"zone":"hand","owner":"you","isCard":true}},"to":{"zone":"exile"}}';
const isWholeHandExile = (steps: readonly EffectStep[] | undefined): boolean => steps !== undefined && steps.length === 1 && JSON.stringify(steps[0]) === WHOLE_HAND_EXILE;

function cannotStart(cx: ExecCtx, steps: EffectStep[], player: PlayerId, plural: boolean): boolean {
  const first = steps[0];
  if (!first) return false;
  if (!plural && isWholeHandExile(steps)) return false; // edh-d-97: an empty hand can be exiled (above)
  if (evidenceImpossible(cx, steps, player, plural)) return true;
  switch (first.op) {
    case 'move': case 'destroy': case 'sacrifice': case 'attach': case 'phaseOut': case 'changeFace': case 'removeFromCombat':
      // FAST5 T65 (CR 608.2d, 701.24a): "you may shuffle your hand and graveyard into your library, then draw N cards": the cards of whole zones moved first, and the
      // library shuffled after them, which can always be done (an empty hand and graveyard are shuffled in as nothing), so it is never impossible to choose
      if (first.op === 'move' && first.what.ref === 'each' && steps.some((x) => x.op === 'shuffle')) return false;
      // edh-c-89 (CR 608.2d, 404.1; Grip of Amnesia, Scryfall ruling 2004-10-04: "You can choose to exile all cards from your graveyard even if it has no cards in it"): the whole graveyard of
      // the player an object's controller is ("unless its controller exiles all cards from their graveyard") is never impossible to choose; only that shape, other graveyard moves are judged as before
      if (first.op === 'move' && first.what.ref === 'each' && 'filter' in first.what && first.what.filter.zone === 'graveyard' && (first.what.filter.owner as { ref?: string } | undefined)?.ref === 'controllerOf' && first.to.zone === 'exile'
        && Object.keys(first.what.filter).sort().join() === 'owner,zone') return false;
      return currentObjs(cx, resolveObjs(cx, first.what)).length === 0;
    // CR 701.26a-b: only an untapped permanent can be tapped, only a tapped one untapped. "You may tap it. If you do, ..." with it already tapped: not done.
    // CR 609.3: "you may untap that creature and remove it from combat" (provoke, Nivea, Bringer of the Red Dawn): the untap does nothing to an untapped creature
    // but the rest of the instruction still happens, so it can be chosen; only a lone tap or untap is judged here.
    case 'tap': case 'untap': {
      if (steps.length > 1) return false;
      const wanted = first.op === 'untap';
      return !currentObjs(cx, resolveObjs(cx, first.what)).some((h) => { const o = cx.g.s.objects[h.id]; return o?.zone === 'battlefield' && o.tapped === wanted; });
    }
    case 'chooseObjects': {
      // FAST5 T78 (CR 608.2d, 118.3): "you may remove a +1/+1 counter from each of two creatures you control" needs two of them; a smaller group can't be chosen from
      const have = currentObjs(cx, resolveObjs(cx, first.from)).length;
      return have === 0 || (typeof first.min === 'number' && first.min > 1 && typeof first.max === 'number' && first.min === first.max && have < first.min);
    }
    case 'sacrificeChoice': {
      // T3 review: "you may sacrifice two Foods" needs two of them (CR 118.12: the action is a cost paid on resolution; CR 118.3: a cost is paid fully or not
      // at all). A count that is not a plain number is judged by "at least one", as before.
      const need = typeof first.count === 'number' ? Math.max(first.count, 1) : 1;
      const found = findObjects(cx.g.s, first.filter, filterCtxOf(cx));
      return !actorsOf(cx, first.who, player, plural).some((p) => found.filter((o) => o.controller === p).length >= need);
    }
    case 'discard': {
      // T3 review: "you may discard two cards" needs two cards in hand (CR 118.3, 118.12).
      // AF1: "you may discard your hand" can be chosen with an empty hand, and then "if you do" is true: the official ruling on Narset, Jeskai Waymaster
      // (WotC, 2025-04-04): "You may choose to discard your hand even if your hand contains zero cards." (CR 701.9a, 608.2c, 608.2d)
      if (first.count === 'hand' && first.filter === undefined) return false;
      const need = typeof first.count === 'number' ? Math.max(first.count, 1) : 1;
      return actorsOf(cx, first.who, player, plural).every((p) => (cx.g.s.zones.hand[p] ?? []).length < need);
    }
    // trek-15 (CR 608.2d, 121.3, 121.3a; Tell Me What You See): "target opponent may have you draw a card" can't be chosen when the drawing player can't draw under a rule ("can't
    // draw more than one card each turn" after one draw); an empty library is not that (the draw is made, CR 121.3), so only a restriction makes it impossible
    case 'draw': {
      const drawers = resolvePlayers(cx, first.who);
      return drawers.length > 0 && drawers.every((p) => cantHappen(cx.g.s, { action: 'draw', subject: p }) !== null);
    }
    case 'mill': {
      // CR 701.17b: a player given the choice to mill N cards can't choose to with fewer than N cards in library
      if (typeof first.count !== 'number') return false;
      const need = first.count;
      return actorsOf(cx, first.who, player, plural).every((p) => (cx.g.s.zones.library[p] ?? []).length < need);
    }
    case 'putCounters':
      // CR 122.1, 608.2d: "you may put an additional counter of that kind": no kind was chosen (the permanent has no counters), so there is nothing to put
      return first.kindOfChoice !== undefined && (cx.choices?.get(first.kindOfChoice)?.values ?? []).length === 0;
    case 'removeCounters': {
      // T3 (push wave): "you may remove a +1/+1 counter from ~. If you do, ..." can't be chosen without such a counter (CR 608.2d)
      if (typeof first.count !== 'number') return false;
      const r = resolveRecipients(cx, first.from);
      if (r.players.length > 0) return false;
      const n = first.count;
      // edhn63 (Overseer of Vault 76 ruling 2024-03-08): "you may remove three quest counters from among permanents you control" needs three in all, from any of them; "up to" is always possible
      if (first.among === true) {
        if (first.upTo === true) return false;
        const total = currentObjs(cx, r.objects).reduce((acc, h) => { const c = cx.g.s.objects[h.id]!.counters; return acc + (first.kind === 'any' ? Object.values(c).reduce((a, b) => a + b, 0) : c[first.kind] ?? 0); }, 0);
        return total < n;
      }
      return !currentObjs(cx, r.objects).some((h) => {
        const c = cx.g.s.objects[h.id]!.counters;
        return (first.kind === 'any' ? Object.values(c).reduce((a, b) => a + b, 0) : c[first.kind] ?? 0) >= n;
      });
    }
    case 'action': {
      // FAST5X E11 (CR 701.4a, 608.2d): "you may behold an Elf. If you do, ..." can't be chosen with no Elf in hand or on the battlefield under your control
      // FAST5X E28 (CR 701.61a, 608.2d): "you may forage" can't be chosen with neither three cards in the graveyard to exile nor a Food to sacrifice
      if (first.action === 'forage') return actorsOf(cx, first.who, player, plural).every((p) => !canForage(cx.g.s, p));
      if (first.action === 'behold') return first.arg !== undefined && actorsOf(cx, first.who, player, plural).every((p) => beholdCandidates(cx.g.s, p, first.arg!).length === 0);
      // FAST5X E12, CR 701.60d: a suspected permanent can't become suspected again ("you may suspect it" with it already suspected: not done)
      if (first.action === 'suspect' && first.subject !== undefined) {
        return !currentObjs(cx, resolveObjs(cx, first.subject as ObjRef)).some((h) => { const o = cx.g.s.objects[h.id]; return o?.zone === 'battlefield' && o.suspected === undefined; });
      }
      // FAST5X E9, CR 701.68b: a player who can't put N -1/-1 counters on a creature they control can't choose to blight: judged by the first step of the
      // macro's expansion (choose a creature you control). Other keyword actions keep asking.
      if (first.action !== 'blight') return false;
      const expand = ACTION_MACROS.blight?.expand;
      if (expand === undefined) return false;
      const { guard: _guard, ...bare } = first;
      return cannotStart(cx, expand(bare), player, plural);
    }
    default:
      return false;
  }
}

/**
 * FAST5X E12, CR 701.59b, 608.2d: "you may [exile it and] collect evidence N" can't be chosen when the player can't exile cards with total mana value N or more
 * from their graveyard. The cards an earlier unguarded step of the same choice moves out of the graveyard ("exile it") are not counted: they are gone first.
 */
function evidenceImpossible(cx: ExecCtx, steps: EffectStep[], player: PlayerId, plural: boolean): boolean {
  if (!steps.some((st) => st.op === 'action' && st.action === 'collectEvidence')) return false;
  const gone = new Set<string>();
  for (const st of steps) {
    if (st.guard) return false;
    if (st.op === 'move' && st.to.zone !== 'graveyard') {
      if (st.what.ref === 'bound' && !cx.bindings.has(st.what.name)) return false; // named by an earlier step of this choice: not known before it runs
      for (const h of currentObjs(cx, resolveObjs(cx, st.what))) if (h.zone === 'graveyard') gone.add(h.id);
      continue;
    }
    if (st.op === 'action' && st.action === 'collectEvidence') {
      const n = evidenceAmount(cx, st);
      if (n === undefined) return false;
      return actorsOf(cx, st.who, player, plural).every((p) => !canCollectEvidence(cx.g.s, p, n, gone));
    }
    return false;
  }
  return false;
}

/**
 * PAY1: the optional action in words, for a `may` step without its own sentence (Fatestitcher's "You may tap or untap another target permanent" asks
 * "do you tap Grizzly Bears?", then "do you untap Grizzly Bears?" instead of the generic question). Only a single tap or untap of objects that can be
 * named is described; anything else keeps the generic wording.
 */
function optionalAction(cx: ExecCtx, st: Step<'may'>, asked: readonly PlayerId[]): string | undefined {
  if (st.do.length !== 1) return undefined;
  const d = st.do[0]!;
  if (d.op === 'createToken') return optionalTokens(cx, st, d);
  if (d.op === 'shuffle' && !d.guard && d.ifSearched !== true && d.reorderGraveyard === undefined && asked.length === 1) { // CR 701.24a: "You may shuffle." (Ponder) names the shuffle
    const whose = resolvePlayers(cx, d.who);
    if (whose.length !== 1) return undefined;
    return whose[0] === asked[0] ? 'shuffle your library' : `shuffle ${cx.g.player(whose[0]!).name}'s library`; // the log line reads "their" (mayHandler)
  }
  // CR 701.44a: explore's "may put that card into your graveyard": the revealed card is named (it is public, CR 701.20a)
  if (d.op === 'move' && !d.guard && d.to.zone === 'graveyard' && d.what.ref === 'bound' && d.what.name === '_explored' && asked.length === 1) {
    const hs = currentObjs(cx, resolveObjs(cx, d.what));
    if (hs.length !== 1 || cx.g.s.objects[hs[0]!.id]?.owner !== asked[0]) return undefined;
    return `put ${cx.g.nameOf(hs[0]!.id)} into your graveyard`; // the log line reads "their" (mayHandler)
  }
  if ((d.op !== 'tap' && d.op !== 'untap') || d.guard) return undefined;
  const hs = currentObjs(cx, resolveObjs(cx, d.what));
  if (hs.length === 0 || hs.length > 3) return undefined;
  return `${d.op} ${hs.map((h) => cx.g.nameOf(h.id)).join(' and ')}`;
}

const COLOR_WORDS: Readonly<Record<string, string>> = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };

/** "a, b and c" */
const andList = (xs: readonly string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)!}`);
/** The token fields the words below describe in full; a token with any other field (abilities, supertypes, a chosen colour) keeps the generic prompt. */
const DESCRIBED_TOKEN_FIELDS: ReadonlySet<string> = new Set(['colors', 'types', 'subtypes', 'power', 'toughness', 'keywords']);

/**
 * "create 3 1/1 red Elemental creature tokens with haste" / "create a Treasure token" for an optional token creation (Tempt with Vengeance), or undefined. Only
 * when the player asked is the one who creates the tokens (`iterating` for a group, `you` for the controller's own choice), the count is a fixed number or X
 * (the same for every player asked), and every field of the token is described.
 */
function optionalTokens(cx: ExecCtx, st: Step<'may'>, d: Extract<EffectStep, { op: 'createToken' }>): string | undefined {
  const asker = st.who.ref === 'you' ? 'you' : 'iterating';
  if (d.who.ref !== asker || d.tapped || d.attacking || d.blocking || d.attachTo || d.attachedToPlayer || d.counters || d.exceptReplaced) return undefined;
  if (typeof d.count !== 'number' && d.count.q !== 'X') return undefined;
  let n: number | undefined;
  try { n = evalQty(cx, d.count); } catch { return undefined; }
  if (n === undefined || n < 1) return undefined;
  const t = d.token as Record<string, unknown>;
  const article = (word: string): string => (/^[aeiou]/i.test(word) ? 'an' : 'a');
  const noun = n === 1 ? 'token' : 'tokens';
  if (typeof t['predefined'] === 'string') return Object.keys(t).length === 1 ? `create ${n === 1 ? article(t['predefined']) : n} ${t['predefined']} ${noun}` : undefined;
  if (typeof t['power'] !== 'number' || typeof t['toughness'] !== 'number' || !Array.isArray(t['colors']) || Object.keys(t).some((k) => !DESCRIBED_TOKEN_FIELDS.has(k))) return undefined;
  const str = (k: string): string[] => (Array.isArray(t[k]) ? (t[k] as unknown[]).filter((x): x is string => typeof x === 'string') : []);
  const colors = str('colors').map((c) => COLOR_WORDS[c] ?? c);
  const words = [`${t['power']}/${t['toughness']}`, colors.length > 0 ? andList(colors) : 'colorless', ...str('subtypes'), ...str('types').map((x) => x.toLowerCase())];
  const kws = str('keywords').map((k) => k.toLowerCase());
  return `create ${n === 1 ? 'a' : n} ${words.join(' ')} ${noun}${kws.length > 0 ? ` with ${andList(kws)}` : ''}`;
}

/**
 * The sentence of the ability's text a `may` step without its own `span` comes from (CR 608.2d: the player chooses whether to take the optional action, and so is told
 * which action it is): the sentences of the text that say "may", the one whose verbs best match the step's instructions; from the clause that says "may" on (a leading
 * "When ~ enters," or "If you do," is not part of the option). Undefined when the text has no such sentence.
 */
/** The "may" steps of a program, in the order of its text. */
function maySteps(v: unknown, out: unknown[] = []): unknown[] {
  if (Array.isArray(v)) for (const x of v) maySteps(x, out);
  else if (typeof v === 'object' && v !== null) {
    if ((v as { op?: unknown }).op === 'may') out.push(v);
    for (const x of Object.values(v)) maySteps(x, out);
  }
  return out;
}

const DESTINATION_WORDS: Readonly<Record<string, RegExp>> = {
  battlefield: /\b(?:to|onto) the battlefield\b/i,
  hand: /\b(?:to|into) (?:your|their|its owner's|their owners'|that player's) hands?\b/i,
  graveyard: /\b(?:to|into) (?:your|their|its owner's|their owners'|that player's) graveyards?\b/i,
  library: /\b(?:on top of|on the bottom of|into) (?:your|their|its owner's|their owners'|that player's) library\b/i,
};
/** Does the sentence name the zone the option's one move puts its card into? */
function namesDestination(sentence: string, steps: readonly EffectStep[]): boolean {
  const mv = steps.length === 1 && steps[0]!.op === 'move' ? (steps[0] as { to?: { zone?: unknown } }) : undefined;
  const re = typeof mv?.to?.zone === 'string' ? DESTINATION_WORDS[mv.to.zone] : undefined;
  return re !== undefined && re.test(sentence);
}

function maySentence(cx: ExecCtx, st: Step<'may'>): string | undefined {
  return mayClause(cx, st)?.phrase;
}

/**
 * The "may" sentence of `maySentence` with the sentence right after it when that one says what happens if the player doesn't ("If you don't, create a 1/1
 * colorless Servo artifact creature token.", fabricate, CR 702.123a, 608.2d): the question then names both outcomes. A count of one reads as one ("put a +1/+1
 * counter", "create a 1/1 ... token") where a keyword's reminder was filled with the number 1.
 */
function mayClause(cx: ExecCtx, st: Step<'may'>): { phrase: string; ifNot?: string } | undefined {
  const notes = notesOf(cx);
  const text = notes.origins.get(st) ?? notes.text;
  const sentences = sentencesOf(text).filter((x) => /\bmay\b/i.test(x));
  if (sentences.length === 0) return undefined;
  const steps = [...st.do, ...(st.otherwise ?? [])];
  const scores = sentences.map((x) => verbScore(x, steps));
  const top = Math.max(...scores);
  const tied = sentences.filter((_, i) => scores[i] === top);
  // CR 608.2d: two options that move the same card to different zones ("... to your hand. If C, you may return that card to the battlefield instead."): the sentence that names
  // where this option puts it
  const zoned = tied.length > 1 ? tied.filter((x) => namesDestination(x, st.do)) : [];
  // two sentences that each say both verbs ("you may reveal the top N cards ... You may cast spells ... from among the revealed cards"): the one whose "may" is
  // followed by this option's first verb
  const led = tied.length > 1 && zoned.length !== 1 ? tied.filter((x) => mayLeadsWith(x, st.do[0])) : [];
  let best = zoned.length === 1 ? zoned[0]! : led.length === 1 ? led[0]! : tied[0]!;
  if (tied.length > 1 && zoned.length !== 1 && led.length !== 1) {
    // the verbs don't tell the sentences apart: the n-th "may" step of the ability is its n-th "may" sentence, when the counts agree
    const mays = maySteps(cx.program);
    const n = mays.indexOf(st);
    if (mays.length !== sentences.length || n < 0) return undefined;
    best = sentences[n]!;
  }
  // a chapter number list or an ability word before the dash is not part of the sentence ("I, II -- You may discard a card.", CR 714.2b, 207.2c)
  const label = /^.*?\s(?:--|—)\s(?=.*\bmay\b)/i.exec(best);
  if (label !== null && !/\bmay\b/i.test(label[0])) best = best.slice(label[0].length);
  const at = best.search(/\bmay\b/i);
  const comma = best.lastIndexOf(', ', at);
  const clause = comma >= 0 ? best.slice(comma + 2) : best;
  const words = oneAsOne(withName(clause.charAt(0).toLowerCase() + clause.slice(1), notes.sourceName));
  // a keyword's "the top N cards of your library, where N is its ripple number" (CR 702.60a) names the number this ability reveals
  const count = (st.do[0] as { what?: { count?: unknown } } | undefined)?.what?.count;
  const phrase = typeof count === 'number' ? words.replace(/\bthe top N cards of your library, where N is its \w+ number\b/, `the top ${count} cards of your library`) : words;
  const all = sentencesOf(text);
  const next = all[all.indexOf(best) + 1];
  const ifNot = next !== undefined && all.includes(best) && /^If (?:you|they|that player) don't\b/i.test(next) ? oneAsOne(withName(next, notes.sourceName)) : undefined;
  return { phrase: /[.!?]$/.test(phrase) ? phrase : `${phrase}.`, ...(ifNot === undefined ? {} : { ifNot: /[.!?]$/.test(ifNot) ? ifNot : `${ifNot}.` }) };
}

/** "put 1 +1/+1 counters" -> "put a +1/+1 counter", "create 1 1/1 colorless Servo artifact creature tokens" -> "create a 1/1 colorless Servo artifact creature token". */
const oneAsOne = (x: string): string => x.replace(/\b(put|create) 1 ([^.,;]*?\b(?:counter|token))s\b/g, '$1 a $2');

/**
 * The option of a "may" sentence for the log: "search their library ..." of "its controller may search their library ...". The log tells of the player
 * in the third person: "you may exile one of them from your graveyard" is logged as "exile one of them from their graveyard".
 */
const optionWords = (what: string): string => what.replace(/^.*?\bmay (?=\w)/i, '').replace(/\.$/, '').replace(/\byour\b/g, 'their').replace(/\byou (control|own)\b/g, 'they $1');

/**
 * The objects the option acts on, as the asked player may see them (" (it: Island)" for the card Delver of Secrets looked at; a card the player may not see stays
 * "a card", CR 400.2): what "it" or "that card" of the sentence is. Empty when the first instruction names no object or more than three.
 */
function optionObjects(cx: ExecCtx, st: Step<'may'>, p: PlayerId, question = ''): string {
  const first = st.do[0];
  const loose = first as { op?: string; what?: unknown; with?: unknown } | undefined;
  // soulbond's "you may pair that creature with ~" (CR 702.95a): "that creature" is the one paired with the source, not the source itself
  const pairsWithSelf = loose?.op === 'pair' && (loose.what as { ref?: string } | undefined)?.ref === 'self';
  // "move a +1/+1 counter from ~ onto that creature" (graft, CR 702.58a; The Ozolith): the object the counters go onto, when they come from the source
  const movesFromSelf = first?.op === 'moveCounters' && (first.from as { ref?: string }).ref === 'self';
  let what = pairsWithSelf ? loose.with : movesFromSelf ? first.to : loose?.what;
  if (what === undefined || typeof what !== 'object' || what === null || !('ref' in what)) return '';
  let hs: ObjHandle[];
  try { hs = currentObjs(cx, resolveObjs(cx, what as ObjRef)); } catch { return ''; }
  // "you may attach <this Equipment> to it" (Cori-Steel Cutter): the source is named already, "it" is the object it would be attached to
  if (first?.op === 'attach' && first.to !== null && 'ref' in first.to && hs.length === 1 && hs[0]!.id === cx.source.id) {
    what = first.to;
    try { hs = currentObjs(cx, resolveObjs(cx, first.to as ObjRef)); } catch { return ''; }
  }
  if (hs.length === 0 || hs.length > 3) return '';
  const names = hs.map((h) => shownTo(cx, h.id, p));
  // the question already names them ("you may transform Search for Azcanta."): nothing to add
  if (names.every((n) => question.includes(n))) return '';
  return ` (${movesFromSelf ? 'onto' : hs.length === 1 ? 'it' : 'they'}: ${names.join(', ')})`;
}

/**
 * The endure question (CR 701.63a: the permanent's controller creates an N/N white Spirit creature token unless they put N +1/+1 counters on it) with N's value as the
 * ability resolves: a `may` that puts +1/+1 counters, and otherwise creates a white Spirit token of the same size.
 */
function endureQuestion(cx: ExecCtx, st: Step<'may'>): string | undefined {
  const put = st.do.length === 1 && st.do[0]!.op === 'putCounters' ? st.do[0]! : undefined;
  const make = st.otherwise?.length === 1 && st.otherwise[0]!.op === 'createToken' ? st.otherwise[0]! : undefined;
  if (put?.op !== 'putCounters' || make?.op !== 'createToken' || put.kind !== '+1/+1' || !('subtypes' in make.token) || make.token.subtypes?.join() !== 'Spirit') return undefined;
  if (JSON.stringify(make.token.power) !== JSON.stringify(put.count)) return undefined;
  const n = evalQty(cx, put.count as Parameters<typeof evalQty>[1]);
  if (n === undefined || !Number.isFinite(n)) return undefined;
  const hs = currentObjs(cx, resolveObjs(cx, put.on as ObjRef));
  const on = hs.length === 1 ? cx.g.nameOf(hs[0]!.id) : 'it';
  return `put ${n === 1 ? 'a' : n} +1/+1 counter${n === 1 ? '' : 's'} on ${on} rather than create a ${n}/${n} white Spirit creature token.`;
}

/**
 * The two options of a villainous choice in the card's words (CR 701.55a): the text after the dash, cut at its last ", or". Undefined when the text can't be cut so.
 */
function villainousOptions(text: string, name: string): [string, string] | undefined {
  // the sentence that holds the choice, from its last dash on ("... faces a villainous choice — A, or B."), cut at the first ", or" after the dash: the second option
  // may list its own "X, Y, or Z"
  const sentence = sentencesOf(withName(text, name)).find((x) => /\s(?:—|--)\s/.test(x) && /, or /.test(x.split(/\s(?:—|--)\s/).pop()!));
  if (sentence === undefined) return undefined;
  const body = sentence.split(/\s(?:—|--)\s/).pop()!;
  const at = body.indexOf(', or ');
  const cap = (x: string): string => { const t = x.trim().replace(/\.$/, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
  const [a, b] = [cap(body.slice(0, at)), cap(body.slice(at + 5))];
  return a && b ? [a, b] : undefined;
}

/**
 * r3-dig (CR 608.2c, 608.2b, design 3.1 rule 6): the names the optional instructions of one player's `may` bind themselves (the `as` of each of its own steps, and the
 * cards a `revealUntil` revealed), which a later sentence may name: "You may exile the top card of your library. You may play that card this turn." When the option was
 * not taken they name nothing, so a later instruction that reads them does nothing (an instruction that refers to something that doesn't exist does nothing). Only a
 * `may` of one player with no `otherwise` (model/lint-flow.ts lets the steps after it read exactly these names); a name already bound is kept.
 */
export function declinedNames(st: Step<'may'>): string[] {
  if (st.otherwise !== undefined || st.who.ref === 'each') return [];
  const out: string[] = [];
  for (const d of st.do) {
    if (d.op !== 'forEach' && typeof d.as === 'string') out.push(d.as);
    if (d.op === 'revealUntil' && typeof d.revealed === 'string') out.push(d.revealed);
    if (d.op === 'exileUntil' && typeof d.exiled === 'string') out.push(d.exiled); // trek-7: every card exiled
  }
  return out;
}

/**
 * edh-players-11 (CR 608.2c, 608.2d, 101.4): a `may` of a group of players (`each`, `voters`) with an `as` name binds the players who did it under that name, in the
 * order they were asked (APNAP), for "each player who drew a card this way" / "each opponent who does" / "If a player does, ... that player" after it. Nobody when
 * none did or the step did not run (effects/run.ts#recordSkipped). A single player's `may` binds nothing under its `as` (declinedNames binds the names inside).
 */
function bindDoers(cx: ExecCtx, st: Step<'may'>, doers: readonly PlayerId[]): void {
  if (st.as === undefined || (st.who.ref !== 'each' && st.who.ref !== 'voters')) return;
  cx.bindings.set(st.as, { objects: [], players: [...doers], snapshots: {} });
}

function bindDeclined(cx: ExecCtx, st: Step<'may'>): void {
  for (const n of declinedNames(st)) if (!cx.bindings.has(n)) cx.bindings.set(n, { objects: [], players: [], snapshots: {} });
}

/**
 * CR 608.2d, 608.2c: a single player's `may` repeated "for each" player of an enclosing `forEach` ("for each opponent other than defending player, you may create a
 * token ... attacking that player", myriad, CR 702.116a): the player this pass is for, named after the source (", for Carol") so the questions differ. Empty when
 * there is no such player or the player asked is that player.
 */
function forPlayer(cx: ExecCtx, st: Step<'may'>): string {
  const it = cx.iterating;
  if (typeof it !== 'string' || st.who.ref === 'each' || st.who.ref === 'voters' || st.who.ref === 'otherOf' || st.who.ref === 'iterating') return '';
  const p = cx.g.s.players.find((x) => x.id === it);
  if (p === undefined || resolvePlayers(cx, st.who).includes(it)) return '';
  return `, for ${p.name}`;
}

/** An option worded for another player ("Its controller may search their library ...") as the question to that player: "you may search your library ...". */
function toAskedPlayer(text: string): string {
  const m = /^(its controller|its owner|that player|that creature's controller|that permanent's controller) may /i.exec(text);
  if (!m) return text;
  return 'you may ' + text.slice(m[0].length).replace(/\btheir\b/g, 'your').replace(/\bthey control\b/g, 'you control');
}

/**
 * CR 608.2d, 603.5: "[who] may [do]; if they don't, [otherwise]". `performed` is whether the player chose to (CR 118.12) and the optional action was carried out
 * (merge wave 8, audit D2: its instructions did something, CR 603.12, 608.2c), so `did` reads that. With
 * several players (CR 608.2e) every player chooses first, in APNAP order, and then the actions are taken, each with `{ref:'iterating'}` = that player.
 * "Plural" is decided by the shape of `who` (`each`), not by how many players it finds: "each opponent may" in a two-player game still acts for that one
 * opponent through `{ref:'iterating'}`. A singular `who` keeps the `iterating` of an enclosing `forEach`.
 */
const mayHandler: StepHandler<Step<'may'>> = (cx, st) => {
  const g = cx.g;
  const source = notesOf(cx).sourceName + forPlayer(cx, st);
  const players = inApnap(cx, resolvePlayers(cx, st.who));
  if (players.length === 0) { bindDeclined(cx, st); bindDoers(cx, st, []); return NOTHING; }
  if (st.anyOne === true) return anyOneMay(cx, st, players);
  // M12 gaps: "[you and] each opponent who voted for ..." (`voters`) is a group like "each opponent", whoever it turns out to be
  const plural = st.who.ref === 'each' || st.who.ref === 'voters' || st.who.ref === 'otherOf' /* edh-players-12: "each of that player's opponents" */ || players.length > 1;
  const action = st.span ? undefined : optionalAction(cx, st, plural ? [] : players);
  const endure = endureQuestion(cx, st);
  const clause = st.span || action || endure ? undefined : mayClause(cx, st);
  const sentence = clause?.phrase;
  const what = endure ?? (st.span ? withName(st.span, source) : undefined) ?? (action === undefined ? undefined : action.replace(/\byour (library|graveyard)$/, 'their $1')) ?? sentence ?? 'the optional part of the effect';
  const yes = new Map<PlayerId, boolean>();
  for (const p of players) {
    // edh-players-11 (CR 608.2d, 101.4): what the option names with `{ref:'iterating'}` ("a creature they control") is judged for the player asked, as it is when the option runs
    const asking = cx.iterating;
    if (plural) cx.iterating = p;
    const impossible = st.villainous !== true && cannotStart(cx, st.do, p, plural);
    if (plural) restoreIterating(cx, asking);
    if (impossible) {
      // "may tap or untap": the first half that can't be done is no failure to report, the player is asked about the other half (`otherwise` is its `may`)
      const orElse = st.otherwise?.length === 1 && st.otherwise[0]!.op === 'may';
      if (!orElse) g.log(`${g.player(p).name} can't do it, so doesn't: ${optionWords(what)} (${source}).`, { rules: ['CR 608.2d'], level: 'info' });
      yes.set(p, false);
      continue;
    }
    if (st.villainous === true) continue; // asked just before its options are carried out, one player at a time (below)
    // "Its controller may search their library" asked of that player, who does not control the source: "you may search your library" (CR 608.2d)
    const said = (st.span || sentence) && !plural && p !== cx.controller ? toAskedPlayer(what) : what;
    const prompt = (endure ? `${source}: ${endure.replace(/\.$/, '')}?` : st.span || sentence ? `${source}: ${said}${sentence ? optionObjects(cx, st, p, said) : ''} Do you?` : action ? `${source}: do you ${action}?` : `${source}: do you do the optional part of the effect?`)
      + (clause?.ifNot !== undefined && p === cx.controller ? ` (${clause.ifNot})` : ''); // the asker sees what "No" does; another player gets the ability's words below
    // a player asked about another player's spell or ability also sees its words, so both outcomes are on the question
    // so does its controller when the words go on with what a yes costs ("If you do, this creature assigns no combat damage this turn": Ophidian)
    const followUp = endure === undefined && /\bif you do\b/i.test(notesOf(cx).text ?? '') && !/\bif you do\b/i.test(what);
    const ans = g.choose({ kind: 'yesNo', player: p, prompt: p !== cx.controller || followUp ? prompt + abilityWords(cx, source) : prompt, yesLabel: 'Yes', noLabel: 'No', rules: ['CR 608.2d', 'CR 603.5'] }).yes;
    g.log(`${g.player(p).name} ${ans ? 'chooses to' : 'chooses not to'}: ${optionWords(what)} (${source}).`, { rules: ['CR 608.2d'], level: 'action' });
    yes.set(p, ans);
  }
  const before = cx.iterating;
  let count = 0;
  let lostBy: Map<PlayerId, number> | undefined;
  let removed: Map<string, number> | undefined; // std-rx14 (CR 122.1, 608.2c): the counters the optional action removed ("for each lore counter removed this way")
  let putIn: Map<string, number> | undefined; // trek-6 (CR 122.6, 608.2c): the counters the optional action put ("if you put two or more +1/+1 counters on creatures this way")
  const gathered: ObjHandle[] = []; // edh-top-5 (CR 608.2c): what the run of each player bound under `gather`, together
  const doers: PlayerId[] = []; // edh-players-11 (CR 608.2c): the players of a group who did it, bound under the step's `as` (bindDoers)
  let searched: { owner: PlayerId; zone: ZoneKind }[] | undefined; // edh-zones-8 (CR 701.23a, 608.2c): the zones every player who did it searched ("each player who searched a library this way shuffles")
  // edh-next-135 (CR 701.55c; The Valeyard): a player who faces a villainous choice an additional time faces the whole choice again, one time after the other
  const turns = st.villainous === true ? players.flatMap((p) => Array<PlayerId>(villainousChoiceTimes(g.s, p)).fill(p)) : players;
  for (const p of turns) {
    if (plural) cx.iterating = p;
    // pc-keywords-mana-3 (CR 701.55, ruling: the first player in turn order chooses and their option is carried out before the next player chooses; cite unverified): a
    // villainous choice is a choice between two options, "Yes" the first, "No" the second; an option that can't be carried out may still be chosen
    if (st.villainous === true) {
      const text = st.span ?? notesOf(cx).text;
      const two = villainousOptions(text, source);
      const prompt = two ? `${source}: ${g.player(p).name} faces a villainous choice. Choose one: ${two[0]}, or ${two[1]}.` : `${source}: ${g.player(p).name} faces a villainous choice. ${withName(text, source)} Choose the first or the second option.`;
      const pick = g.choose({ kind: 'yesNo', player: p, prompt, yesLabel: two?.[0] ?? 'First option', noLabel: two?.[1] ?? 'Second option', rules: ['CR 701.55'] }).yes;
      const chosen = two ? `: ${two[pick ? 0 : 1]}` : ` the ${pick ? 'first' : 'second'} option`;
      g.log(`${g.player(p).name} faces a villainous choice and chooses${chosen} (${source}).`, { rules: ['CR 701.55'], level: 'action' });
      yes.set(p, pick);
    }
    const did = yes.get(p) === true;
    // std-rq (CR 608.2d, 122.6): the optional instructions of one other player are that player's ("that player may put a +1/+1 counter on ~": they put it)
    const performer = cx.performer;
    // edh-players-11 (CR 122.6, ruling of Orzhov Advokist 2020-11-10): and so for each player of a group, who puts the counters they chose ("each player may put two +1/+1 counters on a creature they control")
    if (did && p !== cx.controller && st.villainous !== true) cx.performer = p;
    if (st.gather !== undefined) cx.bindings.delete(st.gather); // edh-top-5: what this player's run binds under `gather` is added below
    // "may tap or untap": after "no" to the first half, a second half that can't be done either (untapping an untapped permanent) is not asked and not logged
    const orElse = st.otherwise?.length === 1 && st.otherwise[0]!.op === 'may' ? (st.otherwise[0] as Step<'may'>) : undefined;
    const quiet = !did && orElse !== undefined && orElse.villainous !== true && orElse.otherwise === undefined && cannotStart(cx, orElse.do, p, plural);
    const r = quiet ? NOTHING : runSteps(cx, (did ? st.do : st.otherwise) ?? []);
    if (st.gather !== undefined) for (const h of cx.bindings.get(st.gather)?.objects ?? []) if (!gathered.some((x) => x.id === h.id)) gathered.push(h);
    if (performer === undefined) delete cx.performer;
    else cx.performer = performer;
    // Merge wave 8 (audit D2, CR 603.12, 608.2c): "if you do" / "when you do" ask whether the optional action was carried out, not only chosen: a yes whose
    // instructions did nothing ("discard any number of cards" with none chosen, "sacrifice any number of creatures" with none) is not "you do"
    // (a part resolved by hand counts as done: the engine can't tell what the player did, design 10)
    // edh-players-7 (ruling of Sylvan Library 2022-12-08: "If you choose to draw two cards, then replace one or more of those draws with some other effect, the rest of Sylvan Library's
    // ability still happens"): a "may" whose instructions are only draws is done once the player chose it, whatever replaced the draws
    const onlyDraws = (st.do ?? []).length > 0 && (st.do ?? []).every((x) => x.op === 'draw');
    // edh-d-97 (Herigast ruling 2024-06-07): "you may exile your hand" is done once chosen, an empty hand included (isWholeHandExile)
    const wholeHand = !plural && isWholeHandExile(st.do);
    // trek-16 (CR 608.2d, 601.2c; Cmdr. Troi): "may cast a spell ... If they do": an option that ends with a named cast is done only if a spell was cast, not by the choice of a card that could not be cast
    const lastStep = (st.do ?? [])[(st.do ?? []).length - 1];
    const castUndone = lastStep?.op === 'cast' && lastStep.as !== undefined && cx.results.get(lastStep.as)?.performed !== true;
    // CR 207.2c (rulings of the tempting offer cards, 2013-10-17: "the effect happens again for you a number of times equal to the number of opponents who
    // accepted"): an opponent who accepts a tempting offer counts, whatever their part of the effect did (one with no creature accepting Tempt with Glory too)
    const accepted = did && plural && st.villainous !== true && notesOf(cx).labels?.includes('Tempting offer') === true;
    if (did && !castUndone && (r.performed || r.byHand === true || onlyDraws || wholeHand || accepted)) count++;
    // edh-players-11 (CR 608.2c, ruling of Kwain 2020: "who drew a card this way"): the players who DID it are those whose draw happened; a draw a replacement effect took over, or
    // an empty library, is no draw, however the player chose (the Sylvan Library rule above is for "if you do", not for a card drawn)
    if (did && !castUndone && (r.performed || r.byHand === true || accepted) && !doers.includes(p)) doers.push(p);
    // cloud std-spm (CR 119.3, 608.2c): the life the optional action made players lose, for "If you lost life this way, ..." after it (`{q:'lifeLost', who}`)
    if (did && r.lifeLostBy !== undefined) for (const [q, n] of r.lifeLostBy) (lostBy ??= new Map()).set(q, (lostBy.get(q) ?? 0) + n);
    if (did && r.countersRemoved !== undefined) for (const [k, n] of r.countersRemoved) (removed ??= new Map()).set(k, (removed.get(k) ?? 0) + n);
    if (did && r.countersPut !== undefined) for (const [k, n] of r.countersPut) (putIn ??= new Map()).set(k, (putIn.get(k) ?? 0) + n);
    if (did && r.searched !== undefined) (searched ??= []).push(...r.searched);
  }
  if (plural) restoreIterating(cx, before);
  if (st.gather !== undefined) cx.bindings.set(st.gather, bindingOf(cx, gathered)); // edh-top-5: the group, empty when nobody put any
  if (count === 0) bindDeclined(cx, st);
  bindDoers(cx, st, doers);
  const rem = { ...(searched !== undefined ? { searched } : {}), ...(removed !== undefined ? { countersRemoved: removed } : {}), ...(putIn !== undefined ? { countersPut: putIn } : {}) };
  if (lostBy === undefined) return { performed: count > 0, count, ...rem };
  return { performed: count > 0, count, lifeLost: [...lostBy.values()].reduce((a, b) => a + b, 0), lifeLostBy: lostBy, ...rem };
};

/**
 * std-rq (CR 608.2d, 101.4): "any opponent may sacrifice a creature of their choice. If a player does, ...": the players of the group, one at a time in APNAP order,
 * choose whether to do it; the first who does it ends the choice (no one else is asked). A player who can't start it is skipped. Inside, that player is
 * `{ref:'iterating'}`. `performed` is whether someone did.
 */
function anyOneMay(cx: ExecCtx, st: Step<'may'>, players: readonly PlayerId[]): StepResult {
  const g = cx.g;
  const source = notesOf(cx).sourceName;
  const sentence = st.span ? withName(st.span, source) : maySentence(cx, st);
  const what = sentence ?? 'the optional part of the effect';
  const before = cx.iterating;
  let done = false;
  let doer: PlayerId | undefined;
  for (const p of players) {
    const firstImpossible = cannotStart(cx, st.do, p, true);
    const secondImpossible = st.orDo !== undefined && cannotStart(cx, st.orDo, p, true);
    if (firstImpossible && (st.orDo === undefined || secondImpossible)) {
      g.log(`${g.player(p).name} can't do it, so doesn't: ${optionWords(what)} (${source}).`, { rules: ['CR 608.2d'], level: 'info' });
      continue;
    }
    // edh-j-345 (CR 608.2d, 101.4; Worms of the Earth): with a second option the player takes the first, the second, or neither
    let steps = st.do;
    if (st.orDo !== undefined) {
      const label = (steps: EffectStep[]): string => {
        const f = steps[0];
        if (f?.op === 'sacrificeChoice') return `Sacrifice ${typeof f.count === 'number' ? f.count : 'some'} of your permanents`;
        if (f?.op === 'damage') return `Be dealt ${typeof f.amount === 'number' ? f.amount : 'some'} damage by ${source}`;
        if (f?.op === 'putCounters') return `Get ${typeof f.count === 'number' ? f.count : 'some'} ${f.kind} counter${f.count === 1 ? '' : 's'}`;
        if (f?.op === 'createToken') return `Create ${typeof f.count === 'number' && f.count !== 1 ? f.count : 'a'} ${'predefined' in f.token ? f.token.predefined : ''} token`.replace(/  +/g, ' ');
        return 'Take the option';
      };
      const one = firstImpossible ? 'second' : secondImpossible ? 'first' : undefined; // only one of the two can be done: a plain yes or no
      const pick = one !== undefined ? (g.choose({ kind: 'yesNo', player: p, prompt: `${source}: ${label(one === 'first' ? st.do : st.orDo)}?`, yesLabel: 'Yes', noLabel: 'No', rules: ['CR 608.2d', 'CR 101.4'] }).yes ? one : 'none')
        : g.choose({ kind: 'chooseOption', player: p, prompt: `${source}: choose one of the two options, or neither.`, options: [{ id: 'first', label: label(st.do) }, { id: 'second', label: label(st.orDo) }], min: 0, max: 1, rules: ['CR 608.2d', 'CR 101.4'] }).ids[0] ?? 'none';
      g.log(`${g.player(p).name} ${pick === 'none' ? 'chooses neither option' : `chooses the ${pick} option`}: ${what} (${source}).`, { rules: ['CR 608.2d'], level: 'action' });
      if (pick === 'none') continue;
      if (pick === 'second') steps = st.orDo;
    } else {
      const prompt = (sentence ? `${source}: ${sentence} Do you?` : `${source}: do you do the optional part of the effect?`) + abilityWords(cx, source);
      const ans = g.choose({ kind: 'yesNo', player: p, prompt, yesLabel: 'Yes', noLabel: 'No', rules: ['CR 608.2d', 'CR 101.4'] }).yes;
      g.log(`${g.player(p).name} ${ans ? 'chooses to' : 'chooses not to'}: ${optionWords(what)} (${source}).`, { rules: ['CR 608.2d'], level: 'action' });
      if (!ans) continue;
    }
    cx.iterating = p;
    const r = runSteps(cx, steps);
    restoreIterating(cx, before);
    // edh-c-29 (CR 608.2d, 120.3; ruling of Vexing Devil 2012-05-01, Browbeat, Book Burning): choosing to be dealt the damage is what counts, even when the damage is prevented or
    // redirected: the choice ends there and "if no one does" does not happen
    const damageOnly = steps.length > 0 && steps.every((x) => x.op === 'damage');
    // edh-j-507 (CR 608.2d, 121.1; Research // Development, ruling 2006-05-01): choosing to have the controller draw is what counts, even when that draw is replaced or finds an empty library
    const drawOnly = steps.length > 0 && steps.every((x) => x.op === 'draw' && x.who.ref === 'you');
    if (r.performed || r.byHand === true || damageOnly || drawOnly) { done = true; doer = p; break; }
  }
  if (!done) bindDeclined(cx, st);
  bindDoers(cx, st, done && doer !== undefined ? [doer] : []); // edh-d-97 (CR 608.2c; Sin Prodder): "that player", the one who did it (lower/mentions.ts#anyOneDidOf)
  return { performed: done, count: done ? 1 : 0 };
}

// ---- forEach ---------------------------------------------------------------------------------------------------------------------------------------------

type Item = { player: PlayerId } | { obj: ObjHandle };

const itemKey = (it: Item): string => ('player' in it ? `p:${it.player}` : `o:${it.obj.id}`);

/**
 * CR 608.2f: one at a time. APNAP order first (the players, and the objects by their controller); among the items of one player (the player and objects
 * they control, or several objects they control) the controller of the resolving spell or ability chooses the order. A card the controller may not see is
 * labelled "a card" (CR 400.2).
 */
function orderItems(cx: ExecCtx, objects: ObjHandle[], players: PlayerId[], unordered = false): Item[] {
  const g = cx.g;
  const groups = new Map<PlayerId | null, Item[]>(g.apnap().map((p) => [p, []]));
  groups.set(null, []); // players who have left the game, objects whose controller can't be told
  const groupOf = (p: PlayerId | undefined): Item[] => groups.get(p !== undefined && groups.has(p) ? p : null)!;
  for (const p of players) groupOf(p).push({ player: p });
  for (const h of objects) groupOf(readInfo(cx, h)?.object.controller).push({ obj: h });
  const out: Item[] = [];
  for (const items of groups.values()) {
    // edh-players-17 (CR 608.2f, 701.38d): the same player several times (one iteration per vote of a voter with additional votes) has no order to choose
    if (unordered || items.length < 2 || items.every((it) => itemKey(it) === itemKey(items[0]!))) {
      out.push(...items);
      continue;
    }
    const ids = g.choose({
      kind: 'order', player: cx.controller, prompt: `${notesOf(cx).sourceName}: choose the order in which these are handled, one at a time.`,
      items: items.map((it) => ({ id: itemKey(it), label: 'player' in it ? g.player(it.player).name : shownTo(cx, it.obj.id, cx.controller) })), rules: ['CR 608.2f'],
    }).ids;
    for (const id of ids) out.push(items.find((it) => itemKey(it) === id)!);
  }
  return out;
}

/**
 * edhd63 (CR 101.4, 608.2c; Order of Succession): the players of a group in the order "starting with you and proceeding in the chosen direction": the controller first, then the next
 * player on the chosen side (still in the game) until the group's players are all taken. No chosen side: nobody.
 */
function inDirectionItems(cx: ExecCtx, link: string, players: readonly PlayerId[]): { player: PlayerId }[] {
  const side = linkValue(cx, link)?.values?.[0];
  if (side !== 'left' && side !== 'right') return [];
  const out: PlayerId[] = [];
  for (let p: PlayerId | undefined = cx.controller; p !== undefined && !out.includes(p) && out.length < cx.g.s.players.length; p = seatNeighbor(cx.g.s, p, side)) if (players.includes(p)) out.push(p);
  return out.map((player) => ({ player }));
}

/**
 * edh-h-7 (CR 120.2b, 608.2h, 615.8; Baki's Curse, review): "for each <object of a group>, <one source> deals <an amount read for that object> damage to it" is ONE damage event,
 * not a damage event per object: the body is exactly one plain damage step (source, recipient, amount and nothing else) whose recipient is the object the loop names and whose
 * source does not depend on it. Null for any other loop.
 */
function loneDamageToEach(st: Step<'forEach'>): Step<'damage'> | null {
  const d = st.do.length === 1 ? st.do[0]! : undefined;
  if (d?.op !== 'damage' || st.inDirection !== undefined || st.gather !== undefined || st.guard !== undefined) return null;
  if (Object.keys(d).some((k) => !['op', 'source', 'to', 'amount'].includes(k))) return null;
  const item = JSON.stringify({ ref: 'bound', name: st.as });
  if (JSON.stringify(d.to) !== item || JSON.stringify(d.source).includes(item) || JSON.stringify(d.source).includes('"ref":"iterating"')) return null;
  return d;
}

/**
 * CR 608.2f, 701.10e: "double the number of +1/+1 counters on each creature you control": a body that only puts counters on the object of the turn, as many as
 * a number or that object's own counters of a kind, does the same whatever the order (no turn reads another object), so the order is not asked.
 */
function ownCountersOnly(st: Step<'forEach'>): boolean {
  const d = st.do.length === 1 ? st.do[0]! : undefined;
  if (d?.op !== 'putCounters' || st.gather !== undefined || st.guard !== undefined || Object.keys(d).some((k) => !['op', 'on', 'kind', 'count'].includes(k))) return false;
  const item = JSON.stringify({ ref: 'bound', name: st.as });
  if (JSON.stringify(d.on) !== item) return false;
  const c = d.count as unknown;
  if (typeof c === 'number') return true;
  if (c === null || typeof c !== 'object') return false;
  const q = c as { q?: unknown; on?: unknown; kind?: unknown };
  return q.q === 'counters' && JSON.stringify(q.on) === item && typeof q.kind === 'string' && Object.keys(q).every((k) => ['q', 'on', 'kind'].includes(k));
}

/** CR 608.2f: "for each [object or player], [do]", one at a time; inside, `as` and `{ref:'iterating'}` stand for the current one. Counts the turns that did something. */
const forEachHandler: StepHandler<Step<'forEach'>> = (cx, st) => {
  const { objects, players } = resolveRecipients(cx, st.over);
  const before = cx.iterating;
  const bound = cx.bindings.get(st.as);
  // edh-h-7 (CR 120.2b): damage to each object of a group, each with its own amount: every amount is read first (no order to choose), then all of it is dealt as one event
  const lone = players.length === 0 ? loneDamageToEach(st) : null;
  if (lone !== null) {
    const shares: { to: ObjHandle; amount: number }[] = [];
    for (const h of objects) {
      spend(cx, 1);
      cx.iterating = h;
      cx.bindings.set(st.as, bindingOf(cx, [h]));
      const n = evalQty(cx, lone.amount);
      if (n !== undefined && !Number.isNaN(n)) shares.push({ to: h, amount: Math.max(0, Math.floor(n)) }); // fails to determine: nothing to that one (CR 608.2b)
    }
    restoreIterating(cx, before);
    if (bound) cx.bindings.set(st.as, bound);
    else cx.bindings.delete(st.as);
    const r = dealPresetShares(cx, { ...lone, to: { ref: 'fixed', objects: shares.map((x) => x.to) } as never, amount: 0 }, shares);
    return { performed: r.performed, count: r.performed ? shares.filter((x) => x.amount > 0).length : 0 };
  }
  let items = st.inDirection === undefined ? orderItems(cx, objects, players, ownCountersOnly(st)) : inDirectionItems(cx, st.inDirection, players);
  // edh-j-3 (CR 101.4; Eureka): "Starting with you, each player ...": turn order from the named player (players who left the game are skipped, CR 800.4a)
  if (st.startingWith !== undefined && objects.length === 0) {
    const [first] = resolvePlayers(cx, st.startingWith);
    items = cx.g.turnOrderFrom(first ?? cx.g.s.players[0]!.id).filter((p) => players.includes(p)).map((p) => ({ player: p }));
  }
  let count = 0;
  const gathered: ObjHandle[] = []; // std-rx32: what the body bound under `gather`, every iteration
  const iterResults: StepResult[] = [];
  let searched: { owner: PlayerId; zone: ZoneKind }[] | undefined; // edh-j-385
  for (const it of items) {
    spend(cx, 1); // design 8.8 rule 6: every iteration costs, even with an empty body
    cx.iterating = 'player' in it ? it.player : it.obj;
    cx.bindings.set(st.as, 'player' in it ? { objects: [], players: [it.player], snapshots: {} } : bindingOf(cx, [it.obj]));
    if (st.gather !== undefined) cx.bindings.delete(st.gather);
    // edh-f-16 (CR 608.2f, 118.12; Sword-Point Diplomacy: "For each of those cards, put that card into your hand unless any opponent pays 3 life."): when each of several objects is
    // handled by a payment offered to other players, the log says which object the next offer is about (as an opponent may see it: a hidden card stays "a card")
    const first = st.do[0];
    const other = cx.g.s.players.find((pl) => pl.id !== cx.controller)?.id;
    if (!('player' in it) && items.length > 1 && first?.op === 'pay' && first.who.ref !== 'you' && other !== undefined) {
      cx.g.log(`${notesOf(cx).sourceName}: next, ${shownTo(cx, it.obj.id, other)}.`, { rules: ['CR 608.2f'], level: 'action' });
    }
    if (st.gather !== undefined) cx.results.delete(st.gather);
    // edh-b-64 (CR 608.2f, 118.12a, 400.2; Moonlight Bargain: "For each card, put that card into your graveyard unless you pay 2 life."): when your own payment is offered for each of
    // several cards only you may see (cards you looked at), the log tells you alone which card the next offer is about; the others read what they may see of it
    if (!('player' in it) && items.length > 1 && first?.op === 'pay' && first.who.ref === 'you') {
      const own = shownTo(cx, it.obj.id, cx.controller);
      const pub = other !== undefined ? shownTo(cx, it.obj.id, other) : own;
      if (own !== pub) cx.g.log(`${notesOf(cx).sourceName}: next, ${pub}.`, { rules: ['CR 608.2f', 'CR 400.2'], level: 'action', privateText: { players: [cx.controller], text: `${notesOf(cx).sourceName}: next, ${own}.` } });
    }
    const ran = runSteps(cx, st.do);
    if (ran.performed) count++;
    if (ran.searched !== undefined) (searched ??= []).push(...ran.searched); // edh-j-385 (CR 701.23a, 608.2c): every library the iterations searched, for "each player who searched their library this way shuffles"
    // edh-j-3 (CR 608.2c; Eureka): what the named step did in each iteration is what it did overall ("until no one puts a card": any player did)
    if (st.startingWith !== undefined && st.gather !== undefined) { const r = cx.results.get(st.gather); if (r !== undefined) iterResults.push(r); }
    if (st.gather !== undefined) for (const h of cx.bindings.get(st.gather)?.objects ?? []) if (!gathered.some((x) => x.id === h.id)) gathered.push(h);
  }
  restoreIterating(cx, before);
  if (bound) cx.bindings.set(st.as, bound);
  else cx.bindings.delete(st.as);
  if (st.gather !== undefined) cx.bindings.set(st.gather, bindingOf(cx, gathered)); // std-rx32 (CR 608.2f, 608.2c)
  if (st.startingWith !== undefined && st.gather !== undefined) { cx.results.delete(st.gather); if (iterResults.length > 0) cx.results.set(st.gather, mergedResult(iterResults)); }
  if (st.revealChoices === true) {
    // edh-b-64 (CR 608.2d; Call to the Void, rulings 2022-06-10): "Then those choices are revealed.": every secret choice of this resolution is said to all players, in the order made
    const notes = notesOf(cx);
    const byPlayer = new Map<PlayerId, ObjectId[]>();
    for (const c of notes.secretChoices ?? []) byPlayer.set(c.player, [...(byPlayer.get(c.player) ?? []), ...c.ids]);
    for (const [p, ids] of byPlayer) cx.g.log(`${cx.g.player(p).name} reveals their choice: ${ids.map((id) => cx.g.nameOf(id)).join(', ') || 'nothing'}.`, { rules: ['CR 608.2d'], level: 'action' });
    delete notes.secretChoices;
  }
  return { performed: count > 0, count, ...(searched !== undefined ? { searched } : {}) };
};

// ---- repeat, let, manual ---------------------------------------------------------------------------------------------------------------------------------

/**
 * std-cardcopy-1 (m6 design 7, `OP_FORMS`): the value forms of the control ops these handlers run, as the walker writes them (model/cap-walk.ts): "repeat this
 * process" with no count (`again`).
 */
export const OP_FORMS: readonly string[] = ['op:may.orDo' /* edh-j-345 */, 'op:repeat.again', 'op:repeat.optional', 'op:repeat.by' /* edh-j-734 */, 'op:repeat.until', 'op:repeat.payToRepeat' /* edhe121 */, 'op:forEach.inDirection' /* edhd63: CR 101.4, */, 'op:forEach.startingWith' /* edh-j-3 */, 'op:forEach.revealChoices' /* edh-b-64 (CR 608.2d) */, 'op:look.rebind' /* edh-next-126 (CR 608.2c): effects/handlers/cards-reveal.ts#lookHandler binds `as` again */, 'op:reveal.anyNumber' /* edh-next-135 (CR 603.12): effects/handlers/cards-reveal.ts#revealHandler */];

/** edh-d-101: the `as` names of the steps of a list, nested ones included (a repeat's own copy of the process holds no other loop). */
function namedSteps(list: readonly EffectStep[]): string[] {
  const out: string[] = [];
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (v === null || typeof v !== 'object') return;
    const r = v as Record<string, unknown>;
    if (typeof r['op'] === 'string' && typeof r['as'] === 'string' && !out.includes(r['as'])) out.push(r['as']);
    for (const k of ['do', 'then', 'else', 'otherwise']) if (k in r) walk(r[k]);
  };
  walk(list);
  return out;
}

/** edh-d-101 (CR 608.2c): the results of one named step over several runs of a process, as one: done if any run did it, the counts added, the objects each run reports together. */
function mergedResult(rs: readonly StepResult[]): StepResult {
  const last = rs[rs.length - 1]!;
  const all = <K extends 'before' | 'attempted'>(k: K): StepResult[K] => (rs.some((r) => r[k] !== undefined) ? rs.flatMap((r) => r[k] ?? []) as StepResult[K] : undefined);
  const before = all('before');
  const attempted = all('attempted');
  const { before: _b, attempted: _a, beforeTo: _t, kept: _k, ...rest } = last;
  return { ...rest, performed: rs.some((r) => r.performed), count: rs.reduce((n, r) => n + r.count, 0), ...(before !== undefined ? { before } : {}), ...(attempted !== undefined ? { attempted } : {}) };
}

/** Does the process begin with a mandatory payment of life only (no other cost) that `player` can't make now (CR 119.4)? */
function lifePaymentImpossible(cx: ExecCtx, steps: readonly EffectStep[], player: PlayerId): boolean {
  const first = steps[0];
  if (first?.op !== 'pay' || first.mandatory !== true) return false;
  const cost = first.cost as { other?: readonly { kind: string; amount?: unknown }[] } & Record<string, unknown>;
  const others = cost.other ?? [];
  if (Object.keys(cost).some((k) => k !== 'other') || others.length === 0 || others.some((o) => o.kind !== 'payLife')) return false;
  const payer = resolvePlayers(cx, first.who)[0] ?? player;
  let total = 0;
  for (const o of others) {
    const n = evalQty(cx, o.amount as Parameters<typeof evalQty>[1]);
    if (n === undefined) return false;
    total += n;
  }
  return !canPayLife(cx.g, payer, total);
}

/** std-cardcopy-1: set by the empty `again` repeat inside the body of a running `again` repeat ("... and repeat this process"), read by that repeat. */
const againAsked = new WeakSet<object>();

/** "Repeat this process N times": N is read once, when the step starts (CR 608.2h); one that fails to determine does nothing (CR 608.2b). */
const repeatHandler: StepHandler<Step<'repeat'>> = (cx, st) => {
  // std-cardcopy-1 (CR 608.2c): "If C, draw a card and repeat this process.": the empty marker inside the copy of the effect asks for one more run of it; the
  // repeat that holds the copy runs it again for as long as an iteration reaches the marker (each run costs, design 8.8 rule 6: a loop that never ends meets the
  // "budget" prompt). An empty marker outside such a repeat does nothing (model/lint-flow.ts refuses it).
  if (st.again === true) {
    if (st.do.length === 0) {
      againAsked.add(cx);
      return { performed: true, count: 0 };
    }
    let performed = false;
    let count = 0;
    // edh-d-101 (CR 608.2c; Demonlord Belzenlok): an instruction after the process that counts what a step of it did "this way" ("for each card put into your hand this way") counts
    // every run: the first one (the effect's own steps, already done) and each repeat. The results of the named steps of the process are gathered, and stand together once the loop is
    // over (inside a run each step's result is that run's own, as the condition of the repeat reads it)
    const names = namedSteps(st.do);
    const runs = new Map<string, StepResult[]>();
    const keep = (): void => { for (const n of names) { const r = cx.results.get(n); if (r !== undefined) runs.set(n, [...(runs.get(n) ?? []), r]); } };
    keep();
    for (;;) {
      spend(cx, 1);
      againAsked.delete(cx);
      for (const n of names) cx.results.delete(n); // a step this run does not reach did nothing in it
      const r = runSteps(cx, st.do);
      keep();
      performed ||= r.performed;
      count += r.count;
      if (!againAsked.has(cx)) break;
    }
    againAsked.delete(cx);
    for (const [n, rs] of runs) cx.results.set(n, mergedResult(rs));
    return { performed, count };
  }
  // edh-zones-10 (CR 608.2c; Tainted Pact): "Repeat this process until C": the process is done, then again while C is false after a run. The cards a run took (`gather.of`) join the
  // group `gather.as` after it: the group is empty at the first run, holds the earlier runs' cards inside a run and all of them when C is read. A run that took no card
  // (nothing left to take) is the last. Each run costs, as above.
  if (st.until !== undefined) {
    const group: ObjHandle[] = [];
    let performed = false;
    let count = 0;
    for (;;) {
      spend(cx, 1);
      if (st.gather !== undefined) {
        cx.bindings.set(st.gather.as, bindingOf(cx, group));
        if (st.gather.of !== undefined) cx.bindings.delete(st.gather.of);
      }
      const r = runSteps(cx, st.do);
      performed ||= r.performed;
      count += r.count;
      let took = true;
      if (st.gather !== undefined) {
        const before = group.length;
        if (st.gather.of !== undefined) for (const h of cx.bindings.get(st.gather.of)?.objects ?? []) if (!group.some((x) => x.id === h.id)) group.push(h);
        cx.bindings.set(st.gather.as, bindingOf(cx, group));
        took = group.length > before;
      }
      if (!took || evalCond(cx, st.until)) break;
    }
    return { performed, count };
  }
  // edh-zones-5 (CR 608.2c, 608.2d): "You may repeat this process any number of times.": the controller decides after each run, seeing what the last one did, and the
  // loop ends at the first "no" (each run costs, as above)
  if (st.optional === true) {
    let performed = false;
    let count = 0;
    // edh-zones-26 (CR 608.2c; Dance with Calamity): the cards each run bound (`gather.of`) join the group `gather.as`, bound from the start (empty when the player never repeats)
    const group: ObjHandle[] = [];
    // edhe121 (CR 608.2c, 118.12; Shrouded Lore, Forgotten Lore): with `payToRepeat` the run that came before already took its card: it is part of the group the later runs leave out
    if (st.payToRepeat !== undefined && st.gather?.of !== undefined) for (const h of cx.bindings.get(st.gather.of)?.objects ?? []) if (!group.some((x) => x.id === h.id)) group.push(h);
    if (st.gather !== undefined) cx.bindings.set(st.gather.as, bindingOf(cx, group));
    // edh-j-734 (CR 608.2d; Trade Secrets): the player named by `by` decides whether to run the process again; no such player, no further run
    const asker = st.by === undefined ? cx.controller : resolvePlayers(cx, st.by)[0];
    if (asker === undefined) return { performed, count };
    const shown = hiddenGroupsOf(cx, st);
    for (;;) {
      // CR 119.4, 608.2c: a process that begins with a payment of life the player can't make can't be repeated (Lim-Dûl's Vault at 0 life): no question, no run
      if (st.payToRepeat === undefined && lifePaymentImpossible(cx, st.do, asker)) {
        cx.g.log(`${cx.g.player(asker).name} can't repeat the process (${notesOf(cx).sourceName}).`, { rules: ['CR 119.4', 'CR 608.2c'], level: 'info' });
        break;
      }
      // edhe121: "You may pay {B}. If you do, repeat this process": the payment is the question (the engine's own payment step: it asks, checks the payer can pay, and pays)
      const ans = st.payToRepeat !== undefined
        ? runSteps(cx, [{ op: 'pay', who: { ref: 'you' }, cost: st.payToRepeat }]).performed
        : cx.g.choose({ kind: 'yesNo', player: asker, prompt: `${notesOf(cx).sourceName}: repeat this process?${seenCardsWords(cx, shown, asker)}`, yesLabel: 'Repeat', noLabel: 'Stop', rules: ['CR 608.2d'] }).yes;
      cx.g.log(`${cx.g.player(asker).name} ${ans ? 'repeats' : 'does not repeat'} the process (${notesOf(cx).sourceName}).`, { rules: ['CR 608.2c'], level: 'action' });
      if (!ans) break;
      spend(cx, 1);
      // edhe121 (ruling 2007-02-01, Shrouded Lore): a run that has nothing left to choose is skipped, and "the last card that was chosen" stays the one an earlier run took
      const kept = st.payToRepeat !== undefined && st.gather?.of !== undefined ? cx.bindings.get(st.gather.of) : undefined;
      if (st.gather?.of !== undefined) cx.bindings.delete(st.gather.of);
      const r = runSteps(cx, st.do);
      if (kept !== undefined && (cx.bindings.get(st.gather!.of!)?.objects ?? []).length === 0) cx.bindings.set(st.gather!.of!, kept);
      performed ||= r.performed;
      count += r.count;
      if (st.gather !== undefined) {
        if (st.gather.of !== undefined) for (const h of cx.bindings.get(st.gather.of)?.objects ?? []) if (!group.some((x) => x.id === h.id)) group.push(h);
        cx.bindings.set(st.gather.as, bindingOf(cx, group));
      }
    }
    return { performed, count };
  }
  const n = evalQty(cx, st.times);
  if (n === undefined) return NOTHING;
  let performed = false;
  let count = 0;
  for (let i = 0; i < Math.floor(n); i++) {
    spend(cx, 1); // design 8.8 rule 6: a huge count with an empty body ends in the "budget" prompt instead of hanging every re-execution
    const r = runSteps(cx, st.do);
    performed ||= r.performed;
    count += r.count;
  }
  return { performed, count };
};

/**
 * The named groups a repeated process acts on that were bound before it began ("put those cards on the bottom of your library", Lim-Dûl's Vault): the cards the
 * player decides about. The group the repeat gathers is left out.
 */
function hiddenGroupsOf(cx: ExecCtx, st: Step<'repeat'>): string[] {
  const names = new Set<string>();
  JSON.stringify(st.do, (k, v: unknown) => {
    if (v !== null && typeof v === 'object' && (v as { ref?: unknown }).ref === 'bound' && typeof (v as { name?: unknown }).name === 'string') names.add((v as { name: string }).name);
    return v;
  });
  return [...names].filter((n) => n !== st.gather?.as && n !== st.gather?.of && cx.bindings.has(n));
}

/**
 * CR 701.20a, 608.2d: the cards of those groups that sit in a hidden zone (a library, face down in exile) and that the player who decides has seen, named with
 * the question ("Those cards: Forest, Swamp."): nothing else shows them. Empty when there is none.
 */
function seenCardsWords(cx: ExecCtx, names: readonly string[], asker: PlayerId): string {
  const ids: ObjectId[] = [];
  for (const n of names) {
    for (const h of currentObjs(cx, cx.bindings.get(n)?.objects ?? [])) {
      const o = cx.g.s.objects[h.id];
      if (o === undefined || ids.includes(o.id) || !(o.zone === 'library' || (o.zone === 'exile' && o.faceDown)) || !canSee(cx.g.s, o, asker)) continue;
      ids.push(o.id);
    }
  }
  return ids.length === 0 ? '' : ` Those cards: ${ids.map((id) => cx.g.nameOf(id)).join(', ')}.`;
}

/** CR 608.2h, 611.2d: fix a value once. A value that fails to determine is stored as NaN, which `{q:'var'}` reads as undetermined (effects/eval.ts). */
const letHandler: StepHandler<Step<'let'>> = (cx, st) => {
  const v = evalQty(cx, st.value);
  cx.vars.set(st.name, v ?? Number.NaN);
  return { performed: v !== undefined, count: 0 };
};

/** A sentence the compiler could not understand (or a node degraded to manual): its players resolve it by hand (design 8.9). */
const manualHandler: StepHandler<Step<'manual'>> = (cx, st) => askManual(cx, st.text, st.reason, st.reminder);

/**
 * edh-next-135 (CR 101.4, 608.2c, 303.4f; Thieves' Auction, rulings 2004-10-04 and 2005-08-01): "Starting with you, each player chooses one of the exiled cards and puts it onto the battlefield
 * tapped under their control. Repeat this process until all cards exiled this way have been chosen." The players in turn order from `startingWith` (players who left are skipped, CR 800.4a),
 * round after round, each choose one card of `cards` still in exile (the same object, CR 400.7) and put it onto the battlefield under their own control (one move each, so an Aura is attached
 * as it enters, CR 303.4f, not targeting). A card the move could not put there (an Aura with nothing it can enchant) stays exiled, is not offered again until another card was put, and the
 * player picks again (a card that can't be put can't be picked, ruling 2004-10-04); once no card left can be put (a whole round without one), the rest stay exiled. The count is the number of cards put onto the battlefield.
 */
const auctionHandler: StepHandler<Step<'auction'>> = (cx, st) => {
  const g = cx.g;
  const [start] = resolvePlayers(cx, st.startingWith);
  let pool = currentObjs(cx, resolveObjs(cx, st.cards)).filter((h) => g.s.objects[h.id]?.zone === 'exile');
  if (start === undefined || pool.length === 0) return NOTHING;
  const seats = seatsInTurnOrder(g.s);
  const at = Math.max(0, seats.indexOf(start));
  const order = [...seats.slice(at), ...seats.slice(0, at)];
  const source = notesOf(cx).sourceName;
  let stuck = new Set<string>(); // cards that could not be put onto the battlefield since the last card that was
  let put = 0;
  for (let round = 0; round < 1000; round++) {
    let progress = false;
    for (const p of order) {
      if (g.s.players.find((x) => x.id === p)?.hasLost !== false) continue;
      // ruling 2004-10-04: a card that can't be put onto the battlefield can't be picked: a pick that could not be put stays exiled and the player picks again
      for (;;) {
        pool = pool.filter((h) => g.s.objects[h.id]?.zone === 'exile');
        const ids = pool.filter((h) => !stuck.has(h.id)).map((h) => h.id);
        if (ids.length === 0) break;
        const pick = ids.length === 1 ? ids[0]! : (g.choose({ kind: 'chooseObjects', player: p, prompt: `${source}: choose one of the exiled cards to put onto the battlefield${st.tapped === true ? ' tapped' : ''} under your control.`, options: ids, min: 1, max: 1, rules: ['CR 608.2d', 'CR 101.4'] }).ids[0] ?? ids[0]!);
        // review (CR 303.4f; ruling 2005-08-01): an Aura that enchants a player (a Curse) is put attached to a player the picker chooses among those it can enchant; with none, it can't be put
        const o = g.s.objects[pick];
        const kw = o === undefined ? undefined : enchantRestriction(charsOfObject(g.s, o));
        let enchanted: PlayerId | undefined;
        if (o !== undefined && kw?.player !== undefined) {
          const entering = { ...o, controller: p };
          const hosts = g.s.players.map((x) => x.id).filter((q) => auraCanEnchantPlayer(g.s, entering, kw, q));
          enchanted = hosts.length <= 1 ? hosts[0] : g.choose({ kind: 'chooseOption', player: p, prompt: `Choose the player ${g.nameOf(pick)} enchants as it enters the battlefield.`, min: 1, max: 1, options: hosts.map((q) => ({ id: q, label: g.player(q).name })), rules: ['CR 303.4f'] }).ids[0] as PlayerId | undefined;
          if (enchanted === undefined) {
            stuck.add(pick);
            g.log(`${g.nameOf(pick)} can't be put onto the battlefield now; it stays exiled (${source}).`, { rules: ['CR 303.4f', 'CR 608.2c'], level: 'info' });
            continue;
          }
        }
        g.log(`${g.player(p).name} chooses ${g.nameOf(pick)} (${source}).`, { rules: ['CR 608.2c', 'CR 101.4'], level: 'action' });
        const before = cx.iterating;
        cx.iterating = p;
        const r = runSteps(cx, [{ op: 'move', what: { ref: 'fixed', objects: [{ id: pick, zone: 'exile' }] }, to: { zone: 'battlefield', controller: { ref: 'iterating' }, ...(st.tapped === true ? { tapped: true } : {}), ...(enchanted !== undefined ? { attachedToPlayer: { ref: 'fixed', players: [enchanted] } } : {}) } }]);
        restoreIterating(cx, before);
        if (r.performed && g.s.objects[pick]?.zone !== 'exile') {
          put++;
          progress = true;
          stuck = new Set();
          pool = pool.filter((h) => h.id !== pick);
          break;
        }
        stuck.add(pick);
        g.log(`${g.nameOf(pick)} can't be put onto the battlefield now; it stays exiled (${source}).`, { rules: ['CR 303.4f', 'CR 608.2c'], level: 'info' });
      }
    }
    pool = pool.filter((h) => g.s.objects[h.id]?.zone === 'exile');
    if (pool.length === 0 || (!progress && pool.every((h) => stuck.has(h.id)))) break;
  }
  return put > 0 ? { performed: true, count: put } : NOTHING;
};

export const CONTROL_HANDLERS: OpHandlers = {
  if: ifHandler,
  auction: auctionHandler, // edh-next-135 (CR 101.4, 608.2c): Thieves' Auction
  may: mayHandler,
  pay: payHandler,
  forEach: forEachHandler,
  repeat: repeatHandler,
  let: letHandler,
  chooseObjects: chooseObjectsHandler,
  chooseValue: chooseValueHandler,
  manual: manualHandler,
};
