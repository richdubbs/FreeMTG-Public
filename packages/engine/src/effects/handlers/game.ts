/**
 * Op handlers: the game itself (CR 104, 114, 500.7, 705, 706, 701.x actions). Owner: WP15. WP0 wrote the empty table the aggregator (handlers/index.ts) spreads into OP_HANDLERS; the capability `op:<op>` appears
 * only when the op has a handler here AND a renderer (design 5.2), so an unfinished package can never make a card wrongly automated.
 * Ops: extraTurn controlPlayer extraPhase endTurn winGame loseGame createEmblem rollDie flipCoin designate action.
 *
 * State changes go through their one writer each: the proposal pipeline for the objects that leave the stack when the turn is ended (CR 725.1b), core/sba.ts for
 * winning and losing (CR 104), core/turn-effects.ts for the turn structure, core/emblems.ts, core/designations.ts, core/dice.ts for the die and the coin
 * (the state's RNG, design 8.8 rule 2; it emits their events: the handlers emit nothing, design 8.6). A form this build cannot carry out is resolved by hand
 * (`askManual`), never skipped.
 */
import { flipCoin, rollDice } from '../../core/dice';
import { randomIndex } from '../../core/manual';
import { createEmblem } from '../../core/emblems';
import { giveCitysBlessing } from '../../core/citys-blessing';
import { increaseSpeed, reduceSpeed, setDayNight, setMonarch, takeInitiative, INITIATIVE_SOURCE, MONARCH_SOURCE } from '../../core/designations';
import { drawGame, loseGame, loseGames, winGame } from '../../core/sba';
import { collectPendingTriggers } from '../../core/triggers';
import { addExtraPhase, addExtraTurns, dropPendingTriggers, markTurnEnding } from '../../core/turn-effects';
import { addPlayerControl, addResolutionControl } from '../../core/player-control';
import { ACTION_MACROS, UNREGISTERED_ACTIONS } from '../../keywords/actions';
import { playerRestricted } from '../../rules/restrictions';
import type { EffectStep, ObjRef } from '../../types/ability';
import type { ObjectId, PlayerId } from '../../types/ids';
import type { LinkValue } from '../../types/state';
import type { ExecCtx, OpHandlers, StepResult } from '../api';
import { DICE_COUNT_VAR, DICE_RESULT_PREFIX, DIE_OTHER_VAR, DIE_RESULT_VAR, EXTRA_TURN_VAR, evalQty } from '../eval';
import { askManual } from '../manual';
import { bindObjects } from './cards-util';
import { propose, proposeResult } from '../propose';
import { currentObjs, resolveObjs, resolvePlayers, sourceObject } from '../refs';
import { runSteps } from '../run';
import { NATIVE_ACTIONS } from './actions-native';
import { coinAdvantage, diceAdvantage, firstCoinFlipsWon } from '../../statics/hooks';
import { rollHook } from '../roll-options';
import { macroReplacedByManualText } from './manual-text';

const NOTHING: StepResult = { performed: false, count: 0 };

/**
 * std-rx9 (CR 607.2d, 608.2c): the choices of this resolution the abilities of an emblem name ("the chosen type": a `chosen` filter field or condition, whose link
 * the parser set to an earlier instruction's choice, parser/lower/links.ts#resolveEmblemChoices). Only values chosen during this resolution (`ExecCtx.choices`).
 */
function emblemLinks(cx: ExecCtx, abilities: readonly unknown[]): Record<string, LinkValue> {
  const out: Record<string, LinkValue> = {};
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (v === null || typeof v !== 'object') return;
    const n = v as Record<string, unknown>;
    const c = n['chosen'];
    const link = c !== null && typeof c === 'object' && !Array.isArray(c) ? (c as Record<string, unknown>)['link'] : n['cond'] === 'chosen' ? n['link'] : undefined;
    const value = typeof link === 'string' ? cx.choices?.get(link) : undefined;
    if (typeof link === 'string' && value !== undefined) out[link] = value;
    Object.values(n).forEach(walk);
  };
  walk(abilities);
  return out;
}

/**
 * Cloud r3-mech (CR 705.1-705.2): does the object this flip is for care who wins it through a trigger of its own ("Whenever you win a coin flip, ...", event
 * `coinFlip`: Tavern Scoundrel's "{1}, {T}, Sacrifice another permanent: Flip a coin.", Setzer's "... flip a coin.")? Only the flip's own source counts: a flip
 * for an object that doesn't care is flipped without a call and no player wins or loses it (CR 705.2), so another permanent's "whenever you win a coin flip"
 * never makes it a won flip (the rulings of Zndrsplt and Tavern Scoundrel: a flip with no winner, such as Mana Clash's, doesn't trigger them). Read from the
 * source's card definition (last known information once it has left, CR 608.2h); a coin-flip trigger granted to the source is not seen (the flip stays uncalled).
 */
const sourceWatchesFlips = (cx: ExecCtx): boolean => {
  const o = sourceObject(cx);
  const def = o === undefined ? undefined : cx.g.s.defs[o.defId];
  return def !== undefined && JSON.stringify(def.faces).includes('"ev":"coinFlip"');
};

// MX4: the inherent abilities of the monarch and the initiative have no source object (CR 726.2, 727.2): they are named after the designation
const nameOfSource = (cx: ExecCtx): string => (cx.source.id === INITIATIVE_SOURCE ? 'The initiative' : cx.source.id === MONARCH_SOURCE ? 'The monarch' : cx.g.nameOf(cx.source.id));

/** CR 706.2, 706.3a: "<Source>: the result is 17 (15 plus 2), so the 10—19 row happens." A row reaching past the die's sides is printed "N+". */
export function rollResultText(source: string, roller: string, sides: number, result: number, naturals: readonly number[], modifier: number, chosen: boolean, hasTable: boolean, row?: { min: number; max: number }): string {
  const how = chosen ? ` (chosen by ${roller})` : modifier !== 0 && naturals.length === 1 ? ` (${naturals[0]} ${modifier > 0 ? 'plus' : 'minus'} ${Math.abs(modifier)})` : '';
  const rowText = !hasTable ? '' : row ? `, so the ${row.min === row.max ? row.min : row.max > sides ? `${row.min}+` : `${row.min}—${row.max}`} row happens` : ', which matches no row';
  return `${source}: the result is ${result}${how}${rowText}.`;
}

/** The players a reference stands for, in APNAP order (CR 101.4). */
const apnapPlayers = (cx: ExecCtx, ref: Parameters<typeof resolvePlayers>[1]): PlayerId[] => {
  const ps = resolvePlayers(cx, ref);
  return cx.g.apnap().filter((p) => ps.includes(p));
};

const textOf = (step: EffectStep, fallback: string): string => step.span ?? fallback;

/** p2-coinflip-1 (model/cap-walk.ts#stepForms): the value forms of these handlers. */
/** edh-next-121: a guard on "You may roll again." (a player who never declines); far above any real game. */
const MAX_ROLL_AGAIN = 1000;

export const OP_FORMS: readonly string[] = ['op:flipCoin.onHeads' /* edh-e-158 */, 'op:rollDie.countQty', 'op:rollDie.modifier', 'op:rollDie.chooseOne', 'op:rollDie.afterRoll' /* edh-mana-keywords-10 */, 'op:rollDie.highest' /* edh-top-16 */, 'op:rollDie.keepHighest' /* edh-d-49 */, 'op:rollDie.again' /* edh-next-121 */, 'op:rollDie.visit' /* edhe34 */, 'op:flipCoin.untilLose', 'op:flipCoin.mayStop' /* edh-next-129 */, 'op:flipCoin.stakes' /* edh-next-129 */, 'op:flipCoin.called', 'op:flipCoin.onTails' /* edh-d-20 */, 'op:extraTurn.skipUntap' /* edh-next-46 */, 'op:controlPlayer.thenExtraTurn' /* edh-next-119 */, 'op:controlPlayer.controller' /* edh-j-329 */, 'op:controlPlayer.resolving' /* edh-k-42 */, 'op:flipCoin.times' /* edh-next-128 */];

/** The most flips "until you lose a flip" makes before it is handed to the player (a fair coin never gets there; a guard only). */
const MAX_FLIPS_UNTIL_LOSE = 200;

/**
 * p2-coinflip-1 (CR 705.1-705.2): "flip a coin until you lose a flip" (Okaun, Eye of Chaos; Toothy and Zndrsplt): the player flips and calls one coin at a time
 * until they lose one; each won flip is a won flip as it happens (its "whenever a player wins a coin flip" triggers wait for the resolution, CR 603.3). Under
 * "the first time you flip one or more coins each turn, those coins come up heads and you win those flips" every flip of this first instruction would be won and
 * the flips would never end (a loop no player can stop, CR 104.4b): that case, and a guard against a runaway loop, is handed to the player (fail closed).
 */
function flipUntilLose(cx: Parameters<typeof askManual>[0], step: Extract<EffectStep, { op: 'flipCoin' }>, players: readonly PlayerId[]): ReturnType<typeof askManual> {
  const g = cx.g;
  const text = textOf(step, 'flip a coin until you lose a flip');
  if (players.length !== 1 || step.count !== undefined || step.onWin !== undefined || step.onLose !== undefined) return askManual(cx, text, 'a flip until a loss by one player only, without a count or win / lose instructions');
  // edh-next-128 (CR 705.2, 608.2c; Squee's Revenge): "Flip a coin that many times or until you lose a flip, whichever comes first": `times` caps the flips (read as the flips begin;
  // one that fails to determine: no flip)
  const capped = step.times === undefined ? undefined : evalQty(cx, step.times);
  const cap = step.times === undefined ? MAX_FLIPS_UNTIL_LOSE : capped === undefined || !Number.isFinite(capped) ? 0 : Math.max(0, Math.floor(capped));
  if (cap > MAX_FLIPS_UNTIL_LOSE) return askManual(cx, text, `more than ${MAX_FLIPS_UNTIL_LOSE} flips: the rest is handed to the player`);
  const p = players[0]!;
  const stats = g.player(p).turnStats;
  const rigged = (stats.coinFlips ?? 0) === 0 && firstCoinFlipsWon(g.s, p);
  if (rigged && step.times === undefined) return askManual(cx, text, 'the coins of this flip all come up heads and are won: the flips never end (CR 705.2, 104.4b)');
  if (cap === 0) return { performed: false, count: 0 }; // edh-next-128 (review): no coin flipped, so no "first time this turn" used up (CR 705.2)
  stats.coinFlips = (stats.coinFlips ?? 0) + 1;
  let won = 0;
  // edh-next-128 (review; CR 705.2, 614.1a): a capped run flips one coin at a time, so only its FIRST flip is "the first time you flip one or more coins each turn": that flip comes up
  // heads and is won, the others are flipped as usual
  let first = rigged;
  for (let k = 0; k < cap; k++) {
    if (first) { first = false; flipCoin(g, p, undefined, true); won++; continue; }
    const call = g.choose({
      kind: 'chooseOption', player: p, prompt: 'Call the coin flip.', min: 1, max: 1,
      options: [{ id: 'heads', label: 'Heads' }, { id: 'tails', label: 'Tails' }], rules: ['CR 705.2'],
    }).ids[0] as 'heads' | 'tails';
    // edh-next-129 (CR 705.2; Fiery Gambit, rulings 2004-12-01): with `lostVoids`, "If you lose a flip, ~ has no effect": a lost flip counts no wins
    if (flipCoin(g, p, call, false, 2 ** coinAdvantage(g.s, p) - 1).won !== true) return { performed: true, count: step.lostVoids === true ? 0 : won };
    won++;
    // edh-next-129 (CR 705.2; Fiery Gambit: "After each flip, you choose whether to continue flipping."): "or choose to stop flipping"
    if (step.mayStop === true) {
      const more = g.choose({ kind: 'yesNo', player: p, prompt: `You have won ${won} flip${won === 1 ? '' : 's'} in a row. Flip again?`, yesLabel: 'Flip again', noLabel: 'Stop flipping', rules: ['CR 705.2'] }).yes;
      if (!more) return { performed: true, count: won };
    }
  }
  if (step.times !== undefined) return { performed: cap > 0, count: won }; // edh-next-128: the cap came first
  return askManual(cx, text, `${MAX_FLIPS_UNTIL_LOSE} flips won in a row: the rest is handed to the player`);
}

const MAX_STAKES_FLIPS = 40;

/**
 * edh-next-129 (CR 705.1, 705.2, 119.3, 608.2c; Game of Chaos, ruling 2004-10-04: "To double the life stakes means to double the amount of life lost or gained"): one coin flipped and called by
 * its one player; the branch of the result runs, then the player that side names (`winDecides` / `loseDecides`) decides whether to flip again; each flip after the first doubles the life
 * amounts of the branches (`doubleLife`). Only branches of plain `gainLife` / `loseLife` steps with a fixed number are scaled; anything else, a flip under "the first time you flip coins each
 * turn ... you win those flips" (an endless chain), a decider that can't be found, or a runaway chain is handed to the players (fail closed).
 */
function flipWithStakes(cx: ExecCtx, step: Extract<EffectStep, { op: 'flipCoin' }>, players: readonly PlayerId[]): StepResult {
  const g = cx.g;
  const text = textOf(step, 'flip a coin');
  const st = step.stakes!;
  const branches = [step.onWin ?? [], step.onLose ?? []];
  const plainLife = (x: EffectStep): boolean => (x.op === 'gainLife' || x.op === 'loseLife') && typeof x.amount === 'number' && x.guard === undefined;
  if (players.length !== 1 || step.count !== undefined || step.onTails !== undefined || step.onHeads !== undefined || step.called !== undefined || st.winDecides === undefined || st.loseDecides === undefined || (st.doubleLife === true && branches.some((b) => !b.every(plainLife)))) {
    return askManual(cx, text, 'a flip with stakes other than one coin with life branches and a decider for each result');
  }
  const p = players[0]!;
  const stats = g.player(p).turnStats;
  if ((stats.coinFlips ?? 0) === 0 && firstCoinFlipsWon(g.s, p)) return askManual(cx, text, 'the coins of this flip all come up heads and are won: the flips could never be lost (CR 705.2, 104.4b)');
  stats.coinFlips = (stats.coinFlips ?? 0) + 1;
  const scaled = (b: EffectStep[], m: number): EffectStep[] => (m === 1 ? b : b.map((x) => ({ ...x, amount: (x as { amount: number }).amount * m }) as EffectStep));
  let won = 0;
  let stake = 1;
  for (let k = 0; k < MAX_STAKES_FLIPS; k++) {
    const call = g.choose({ kind: 'chooseOption', player: p, prompt: 'Call the coin flip.', min: 1, max: 1, options: [{ id: 'heads', label: 'Heads' }, { id: 'tails', label: 'Tails' }], rules: ['CR 705.2'] }).ids[0] as 'heads' | 'tails';
    const wins = flipCoin(g, p, call, false, 2 ** coinAdvantage(g.s, p) - 1).won === true;
    if (wins) won++;
    const branch = wins ? step.onWin : step.onLose;
    if (branch !== undefined && branch.length > 0) runSteps(cx, scaled(branch, stake));
    const decider = resolvePlayers(cx, wins ? st.winDecides : st.loseDecides).find((q) => !g.player(q).hasLost);
    if (decider === undefined || g.player(p).hasLost) return { performed: true, count: won };
    const next = st.doubleLife === true ? stake * 2 : stake;
    const again = g.choose({ kind: 'yesNo', player: decider, prompt: `Flip again?${st.doubleLife === true ? ` (the life stakes double to ${next})` : ''}`, yesLabel: 'Flip again', noLabel: 'Stop', rules: ['CR 705.2'] }).yes;
    if (!again) return { performed: true, count: won };
    stake = next;
  }
  return askManual(cx, text, `${MAX_STAKES_FLIPS} flips in a row: the rest is handed to the players`);
}

export const GAME_HANDLERS: OpHandlers = {
  /** CR 500.7: extra turns after this one, added one at a time in APNAP order; the most recently created is taken first. */
  extraTurn: (cx, step) => {
    const n = evalQty(cx, step.count);
    if (n === undefined) return NOTHING; // CR 608.2b
    const k = Math.max(0, Math.floor(n));
    const players = apnapPlayers(cx, step.who);
    const ids = players.flatMap((p) => addExtraTurns(cx.g, p, k, step.skipUntap === true));
    cx.vars.set(EXTRA_TURN_VAR, ids.length === 1 ? ids[0]! : -1); // audit-fix-2: "During that turn" names exactly one turn (CR 500.7, 611.2a)
    return { performed: k > 0 && players.length > 0, count: k * players.length };
  },

  /** std-control-3 (CR 724.1): the controller controls each of those players during their next turn or combat phase; a player can't be made to control themselves. */
  controlPlayer: (cx, step) => {
    // edh-next-119 (CR 724.9, 500.7): with "After that turn, that player takes an extra turn." a player given control of themselves still gets the record (they decide as normal: core/player-control.ts
    // ignores a record whose controller is its player), so the extra turn after their next turn still happens
    const players = apnapPlayers(cx, step.who).filter((p) => cx.g.player(p).hasLost !== true);
    // edh-j-329 (CR 724.1; Cruel Entertainment): a chosen player is the controller; none named (or gone from the game) means nobody controls anybody
    const chief = step.controller === undefined ? cx.controller : resolvePlayers(cx, step.controller).find((q) => cx.g.player(q).hasLost !== true);
    if (chief === undefined) return { performed: false, count: 0 };
    const controlled = players.filter((q) => q !== chief || step.thenExtraTurn === true);
    // edh-k-42 (CR 724.1, 608.2; Word of Command): control for the length of a resolution, or of the resolution of spells cast earlier in this one
    if (step.during === 'resolving') {
      if (cx.stackId === null) return { performed: false, count: 0 };
      for (const p of controlled) addResolutionControl(cx.g, chief, p, cx.stackId, nameOfSource(cx));
      return { performed: controlled.length > 0, count: controlled.length };
    }
    for (const p of controlled) addPlayerControl(cx.g, chief, p, step.during, nameOfSource(cx), step.thenExtraTurn === true && step.during === 'turn'); // edh-next-119: "After that turn, that player takes an extra turn."
    return { performed: controlled.length > 0, count: controlled.length };
  },

  /** CR 500.8: an additional phase directly after this phase (or after the phase `after` names). */
  extraPhase: (cx, step) => {
    // std-rq (CR 500.8, 508.1): "Only land creatures can attack during that combat phase" (read for this effect's controller and source)
    // edh-d-34 (CR 500.8, 508.1): "Only the chosen creatures can attack during that combat phase": the objects the reference names now, read as the effect resolves
    const onlyIds = step.onlyThese !== undefined && step.phase === 'combat' ? resolveObjs(cx, step.onlyThese) : undefined;
    const attackers = step.attackers !== undefined && step.phase === 'combat' ? { filter: step.attackers, controller: cx.controller, ...(cx.source ? { sourceId: cx.source.id } : {}) } : undefined;
    const phaseId = addExtraPhase(cx.g, step.phase, step.after, onlyIds !== undefined ? { filter: {}, controller: cx.controller, ...(cx.source ? { sourceId: cx.source.id } : {}), ids: onlyIds.map((h) => h.id) } : attackers);
    if (phaseId === 0) return { performed: false, count: 0 }; // trek-20: "after the second main phase" when it is too late (World at War ruling 2010-06-15)
    if (step.phase === 'combat') cx.vars.set('$addedPhase', phaseId); // edh-combat-5: "At the beginning of that combat" later in this ability waits for this phase (op delay, when.phase 'added')
    // r4-mech (CR 500.8): "... followed by an additional main phase": a main phase directly after the added combat phase (the latest added phase after a combat
    // phase is taken first as that combat phase ends, core/turn-effects.ts#takeExtraPhase)
    if (step.followedBy === 'main' && step.phase === 'combat') addExtraPhase(cx.g, 'main', 'endCombat', undefined, phaseId);
    return { performed: true, count: 1 };
  },

  /**
   * CR 725.1: end the turn. 725.1a: triggered abilities waiting to be put on the stack cease to exist (what has triggered so far is collected first, so it is
   * among them); 725.1b: every object on the stack is exiled, the resolving one included (each move is proposed: CR 614 replacements still apply); 725.1c-f
   * happen in the turn loop (core/turn.ts): no priority, the current step ends, straight to the cleanup step.
   */
  endTurn: (cx) => {
    const g = cx.g;
    collectPendingTriggers(g);
    dropPendingTriggers(g);
    const onStack = g.s.zones.stack; // read only: the copy below is reversed, not the zone (design 8.5 lint)
    const exiled: string[] = [];
    for (const id of [...onStack].reverse()) {
      if (g.s.objects[id]?.zone !== 'stack') continue;
      const name = g.nameOf(id);
      propose(g, { ev: 'zoneChange', object: { id, zone: 'stack' }, from: 'stack', to: 'exile', destination: {} });
      if (id !== cx.stackId) exiled.push(name);
    }
    markTurnEnding(g);
    g.log(`${nameOfSource(cx)} ends the turn.`, { rules: ['CR 725.1', 'CR 725.1b'], level: 'action' });
    // CR 725.1b: what else was on the stack (spells and abilities) is named; the stack is public (CR 405.1)
    if (exiled.length > 0) g.log(`Exiled from the stack as the turn ends: ${exiled.join(', ')}.`, { rules: ['CR 725.1b'], level: 'action' });
    return { performed: true, count: 1 };
  },

  /**
   * edhkk1016 (CR 705, unverified; Chaos Orb, Falling Star): a dexterity flip played with the game's random generator, one step per Oracle sentence. The card turns over completely on heads of
   * a fair coin and lands on one to three permanents chosen at random (design 8.8 rule 2). The sentences that follow the flip act on the permanents it landed on as ordinary steps, so
   * replacement effects, damage prevention and the rest apply; none of them acts when the card did not turn over (or, for Chaos Orb, was not on the battlefield to be flipped).
   */
  flipOnto: (cx, step) => {
    const g = cx.g;
    if (step.part === 'flip') {
      cx.vars.set('$flipTurned', 0);
      if (step.variant === 'chaosOrb' && g.s.objects[cx.source.id]?.zone !== 'battlefield') return NOTHING; // "If this artifact is on the battlefield"
      const pool = g.s.zones.battlefield.filter((id) => id !== cx.source.id && g.s.objects[id]?.phasedOut !== true);
      const k = Math.min(pool.length, 1 + randomIndex(g, 3));
      const landed: ObjectId[] = [];
      for (let i = 0; i < k; i++) landed.push(pool.splice(randomIndex(g, pool.length), 1)[0]!);
      const turned = randomIndex(g, 2) === 0;
      g.log(`${nameOfSource(cx)} is flipped${landed.length > 0 ? ` and lands on ${landed.map((id) => g.nameOf(id)).join(', ')}` : ''}; it ${turned ? 'turns over completely' : 'does not turn over completely'}.`, { rules: ['CR 705'], level: 'action' });
      bindObjects(cx, 'flipLanded', landed.map((id) => ({ id, zone: 'battlefield' as const })));
      cx.vars.set('$flipTurned', turned ? 1 : 0);
      return { performed: true, count: landed.length };
    }
    const flipped = cx.vars.get('$flipTurned');
    if (flipped === undefined) return askManual(cx, textOf(step, 'flip'), 'this sentence needs the flip of the same ability'); // no flip step before it: by hand, never silently nothing
    if (flipped !== 1) return NOTHING;
    const landed = { ref: 'bound', name: 'flipLanded' } as const;
    switch (step.part) {
      case 'orbDestroy': return runSteps(cx, [{ op: 'destroy', what: { ...landed, which: { token: false } } }]);
      case 'starDamage': return runSteps(cx, [{ op: 'damage', source: { ref: 'self' }, to: { ...landed, which: { types: ['Creature'] } }, amount: 3, as: 'flipHurt' }]);
      case 'starTap': return runSteps(cx, [{ op: 'tap', what: { ref: 'bound', name: 'flipHurt' } }]);
      default: return NOTHING;
    }
  },

  /**
   * edh-j-114 (CR 101.4, 103.1; Aeon Engine): reverse the game's turn order. Turn order is the seating order (clockwise) until reversed; a second reversal restores it.
   * Priority, APNAP choices, votes and the next normal turn follow the new order (Game.turnOrderFrom, Game.nextPlayer); queued extra turns are not affected
   * (Scryfall ruling 2023-07-28). The unreversed state stays absent, so a game that never reverses has the state it always had.
   */
  reverseTurnOrder: (cx) => {
    const t = cx.g.s.turn;
    if (t.reversed === true) delete t.reversed;
    else t.reversed = true;
    cx.g.log(`${nameOfSource(cx)} reverses the turn order.`, { rules: ['CR 101.4'], level: 'action' });
    return { performed: true, count: 1 };
  },

  /** CR 104.2b: the player wins the game (every opponent loses it; "can't win" and "can't lose" are respected in core/sba.ts). */
  winGame: (cx, step) => {
    const players = apnapPlayers(cx, step.who);
    for (const p of players) winGame(cx.g, p, `${nameOfSource(cx)}'s effect`, ['CR 104.2b']);
    return { performed: players.length > 0, count: players.length };
  },

  /** CR 104.3e: the player loses the game. Every player still in the game losing at once is a draw (CR 104.4a). */
  loseGame: (cx, step) => {
    const g = cx.g;
    const players = apnapPlayers(cx, step.who);
    const reason = `${nameOfSource(cx)}'s effect`;
    const remaining = g.s.players.filter((p) => !p.hasLost);
    if (players.length > 1 && remaining.every((p) => players.includes(p.id) && !playerRestricted(g.s, p.id, 'cantLoseGame'))) {
      drawGame(g, `every player loses the game at once (${reason})`, ['CR 104.3e', 'CR 104.4a']);
    } else if (g.s.options.multiplayer !== undefined) {
      loseGames(g, players, reason, ['CR 104.3e']); // M12-2 (m12 design D8, E7): they lose together and leave together (CR 104.4a, 800.4a)
    } else {
      for (const p of players) loseGame(g, p, reason, ['CR 104.3e']);
    }
    return { performed: players.length > 0, count: players.length };
  },

  /** edh-f-3 (CR 104.4c; Divine Intervention, Celestial Convergence): "the game is a draw": the game ends as a draw for every player still in it. */
  drawGame: (cx) => {
    drawGame(cx.g, `${nameOfSource(cx)}'s effect`, ['CR 104.4c']);
    return { performed: true, count: 1 };
  },

  /**
   * edh-next-137 (CR 728.1, 728.4, 728.5; Karn Liberated): "Restart the game, leaving in exile ...": the request, with the cards `keep` names that are in exile now; the game is
   * restarted once this ability has left the stack (core/turn.ts#allPassed, core/restart.ts), the controller of the ability the starting player.
   */
  restartGame: (cx, step) => {
    const keep = currentObjs(cx, resolveObjs(cx, step.keep)).filter((h) => h.zone === 'exile').map((h) => h.id);
    cx.g.restartRequest = { controller: cx.controller, keep, toBattlefield: step.toBattlefield === true };
    return { performed: true, count: 1 };
  },

  /** CR 114.2: the player gets an emblem with these abilities, in the command zone. */
  createEmblem: (cx, step) => {
    const players = apnapPlayers(cx, step.who);
    const links = emblemLinks(cx, step.abilities);
    for (const p of players) createEmblem(cx.g, p, step.abilities, nameOfSource(cx), links);
    return { performed: players.length > 0, count: players.length };
  },

  /**
   * CR 706: roll N-sided dice (core/dice.ts, with the state's RNG). The result (the natural result: no modifier exists in this build, 706.2) is kept for
   * `{q:'dieResult'}`; with several dice rolled by one player it is their total (Clown Car). When several players roll, each roll has its own result and none is
   * "the result": `{q:'dieResult'}` then fails to determine (CR 608.2b), never the meaningless sum. A results table (706.3a) runs the row the result falls in;
   * a table for more than one die or one player is resolved by hand (its capability form `op:rollDie.multiTable` is not advertised, model/cap-walk.ts).
   */
  rollDie: (cx, step) => {
    const sides = step.sides;
    // edh-mana-keywords-10 (CR 706.1, 107.3): "Roll X six-sided dice, where X is ...": the number is read once, as the roll begins
    const n = step.count === undefined ? 1 : typeof step.count === 'number' ? step.count : evalQty(cx, step.count);
    const players = apnapPlayers(cx, step.who);
    const table = step.table ?? [];
    const modifier = step.modifier === undefined ? 0 : evalQty(cx, step.modifier);
    if (n === undefined || !Number.isInteger(sides) || sides < 1 || !Number.isInteger(n) || n < 0 || (table.length > 0 && (players.length !== 1 || (n !== 1 && step.keepHighest !== true)))
      || (step.keepHighest === true && (players.length !== 1 || step.chooseOne === true || step.highest !== undefined || step.modifier !== undefined)) // edh-d-49: the dice of one roller, nothing else to choose or add
      || (step.visit === true && (sides !== 6 || n !== 1 || players.length !== 1 || table.length > 0 || step.keepHighest === true || step.chooseOne === true || step.modifier !== undefined)) // edhe34 (CR 701.52a): roll to visit is one six-sided die of one player
      || modifier === undefined || !Number.isInteger(modifier) || (step.modifier !== undefined && (players.length !== 1 || n !== 1)) // a modifier is for the one die of one roller (CR 706.2)
      || (step.chooseOne === true && (players.length !== 1 || n < 2))
      || (step.highest !== undefined && (n !== 1 || table.length > 0 || step.chooseOne === true || step.modifier !== undefined))) { // edh-top-16: one die each, no table
      return askManual(cx, textOf(step, `roll d${sides}`), 'the engine rolls one die for one player with a results table, or dice without one');
    }
    // edh-next-121 (CR 706.2, 706.3a, 608.2c; Delina, Wild Mage): a row that says "You may roll again." (`again`): after its instructions the roller chooses whether to roll the
    // same die again; the new result picks its row the same way. The loop ends when a row without `again` happens, no row does, or the roller declines
    let rolls = 0;
    for (;;) {
      rolls++;
      let total = 0;
      const results: number[] = [];
      const naturals: number[] = []; // the natural results, to say the result after a modifier (CR 706.2)
      // p2-c-dieroll-1 (CR 706.6, 614.1a, unverified): "instead roll that many dice plus one and ignore the lowest roll" (statics/hooks.ts#diceAdvantage); the kept rolls count
      const byPlayer = new Map<PlayerId, number>(); // edh-top-16 (CR 706.2): the result of each player, for "the highest result" (one die each)
      // edh-d-49 (CR 706.2, 706.6; Iron Mastiff): roll `n` dice and ignore all but the highest (n - 1 more ignored beside the lowest of diceAdvantage): one kept roll
      for (const p of players) for (const r of n > 0 ? (step.keepHighest === true ? rollDice(cx.g, p, sides, 1, n - 1 + diceAdvantage(cx.g.s, p), 0, rollHook(cx.g, p, sides)) : rollDice(cx.g, p, sides, n, diceAdvantage(cx.g.s, p), modifier, rollHook(cx.g, p, sides), step.visit === true)) : []) { results.push(r.result); naturals.push(r.natural); total += r.result; byPlayer.set(p, r.result); } // CR 706.2: the result is the natural result after the modifiers (and after the roller's own "after you roll" options, edh-d-49)
      if (players.length === 1) { // edh-mana-keywords-10 (CR 706.2): every die's result, for "each even result" and "rolled 6 exactly seven times"
        cx.vars.set(DICE_COUNT_VAR, results.length);
        results.forEach((r, i) => cx.vars.set(`${DICE_RESULT_PREFIX}${i}`, r));
      } else cx.vars.set(DICE_COUNT_VAR, Number.NaN);
      let result = total;
      cx.vars.delete(DIE_OTHER_VAR);
      // edh-mana-keywords-10 (CR 706.2; Reckless Endeavor): "Roll two d12 and choose one result": the roller chooses a die; the other one is "the other result"
      if (step.chooseOne === true && players.length === 1) {
        const distinct = [...new Set(results)];
        const picked = distinct.length === 1 ? distinct[0]! : Number(cx.g.choose({
          kind: 'chooseOption', player: players[0]!, prompt: `Choose one result of ${results.length} d${sides}.`,
          options: distinct.map((v) => ({ id: String(v), label: String(v) })), min: 1, max: 1, rules: ['CR 706.2'],
        }).ids[0]);
        result = picked;
        cx.vars.set(DIE_OTHER_VAR, results.reduce((a, b) => a + b, 0) - picked);
      }
      cx.vars.set(DIE_RESULT_VAR, players.length === 1 ? result : Number.NaN); // NaN: no single result (the evaluator reads it as undetermined)
      // edh-top-16 (CR 706.2, 608.2c; Chaos Dragon): the opponents of the controller whose roll was the highest of all the players' rolls ("If one or more opponents had the highest result")
      if (step.highest !== undefined) {
        const top = Math.max(...byPlayer.values());
        cx.bindings.set(step.highest.as, { objects: [], players: [...byPlayer].filter(([p, r]) => r === top && p !== cx.controller).map(([p]) => p), snapshots: {} });
      }
      // CR 706.2, 706.3a: the roll's own line names only the natural results; the result that counts (after a modifier, or the one chosen) and the row of the table it picks are said here
      const row = players.length === 1 ? table.find((r) => result >= r.min && result <= r.max) : undefined;
      if (players.length === 1 && results.length > 0 && (table.length > 0 || modifier !== 0 || step.chooseOne === true)) cx.g.log(rollResultText(nameOfSource(cx), cx.g.player(players[0]!).name, sides, result, naturals, modifier, step.chooseOne === true && results.length > 1, table.length > 0, row), { rules: table.length > 0 ? ['CR 706.2', 'CR 706.3a'] : ['CR 706.2'], level: 'action' });
      // edh-mana-keywords-10 (CR 706.3b): "If the result is 0 or less, discard your hand." between the roll and its table
      if (step.afterRoll && step.afterRoll.length > 0) runSteps(cx, step.afterRoll);
      // CR 706.3a: `row` is the one the result after the modifiers falls in; none when it falls outside every row
      if (row) runSteps(cx, row.do);
      if (row?.again !== 'may' || players.length !== 1 || rolls >= MAX_ROLL_AGAIN) break;
      const p = players[0]!;
      if (!cx.g.choose({ kind: 'yesNo', player: p, prompt: `Roll the d${sides} again?`, yesLabel: 'Roll again', noLabel: "Don't roll", rules: ['CR 706.3a', 'CR 608.2d'] }).yes) break;
    }
    return { performed: players.length > 0 && n > 0, count: players.length * n * rolls };
  },

  /**
   * CR 705: flip a coin with the state's RNG. When the effect cares who wins (705.2), the player who flips calls heads or tails first and wins if the call
   * matches; then the steps for a won or a lost flip run.
   */
  flipCoin: (cx, step) => {
    const g = cx.g;
    const players = apnapPlayers(cx, step.who);
    // cloud r3-mech (CR 705.1-705.2): the flip is called when the object it is for cares whether a player wins or loses it: its own instructions, or a
    // "whenever you win / lose a coin flip" trigger of that same object (sourceWatchesFlips); any other flip has no winner or loser
    // p2-coinflip-3 (CR 705.2): and a flip whose wins a later instruction counts ("for each flip you win", `called`)
    const cares = (step.onWin?.length ?? 0) > 0 || (step.onLose?.length ?? 0) > 0 || step.called === true || sourceWatchesFlips(cx);
    if (step.untilLose === true) return flipUntilLose(cx, step, players);
    if (step.stakes !== undefined) return flipWithStakes(cx, step, players); // edh-next-129 (CR 705.2, 119.3): Game of Chaos
    // r4-mech (CR 705.1): "flip five coins": that many flips, one at a time; a branch belongs to a one-coin flip only (lint and the coin-flip fold)
    // edh-next-128 (CR 705.1, 608.2c; Yusri, Fortune's Flame): "Flip that many coins": the number read as the flip begins (none or a number that fails to determine: no flip)
    const times = step.times === undefined ? undefined : evalQty(cx, step.times);
    if (step.times !== undefined && (step.count !== undefined || step.onWin !== undefined || step.onLose !== undefined || step.onTails !== undefined || step.onHeads !== undefined)) return askManual(cx, textOf(step, 'flip coins'), 'a number of coins as a quantity is flipped without instructions of its own');
    const coins = step.times !== undefined ? (times === undefined || !Number.isFinite(times) ? 0 : Math.max(0, Math.floor(times))) : step.count ?? 1;
    let flipped = 0; // edh-next-128: the called flips made (for the flips lost)
    // edh-d-20 (CR 705.1-705.2): an uncalled flip with a tails branch: one coin, no win or lose branch, nobody calls it
    if ((step.onTails !== undefined || step.onHeads !== undefined) && (coins !== 1 || step.onWin !== undefined || step.onLose !== undefined || step.called === true)) return askManual(cx, textOf(step, 'flip a coin'), 'a flip with a tails branch flips one uncalled coin');
    if ((step.onWin !== undefined || step.onLose !== undefined) && coins !== 1) return askManual(cx, textOf(step, 'flip coins'), 'a coin flip with win or lose instructions flips one coin');
    let won = 0;
    let heads = 0;
    const sides: { heads: PlayerId[]; tails: PlayerId[] } = { heads: [], tails: [] }; // edh-e-62 (CR 705.2): who's coin came up which way, for `{ref:'coinSide'}`
    for (const p of players) {
      // r4-mech (CR 705.1-705.2, 614.1a): the first instruction this turn by which p flips coins, under "those coins come up heads and you win those flips"
      const stats = g.player(p).turnStats;
      const rigged = (stats.coinFlips ?? 0) === 0 && firstCoinFlipsWon(g.s, p);
      if (coins > 0 || step.times === undefined) stats.coinFlips = (stats.coinFlips ?? 0) + 1; // edh-next-128 (review): "flip that many coins" for 0 flips no coin (CR 705.2)
      for (let k = 0; k < coins; k++) {
        if (rigged) {
          flipCoin(g, p, undefined, true);
          won++;
          flipped++;
          heads++;
          sides.heads.push(p);
          if (step.onWin && step.onWin.length > 0) runSteps(cx, step.onWin);
          if (step.onHeads && step.onHeads.length > 0) runSteps(cx, step.onHeads); // edh-e-158 (review; CR 705.2, 614.1a): the rigged coin came up heads, an uncalled flip's heads branch runs
          continue;
        }
        if (step.onTails !== undefined || step.onHeads !== undefined) {
          const side = flipCoin(g, p, undefined, false, 2 ** coinAdvantage(g.s, p) - 1).side; // (no call: nobody wins or loses it; Krark's Thumb still flips more coins and ignores one)
          (side === 'heads' ? sides.heads : sides.tails).push(p);
          if (side === 'heads') {
            heads++;
            if (step.onHeads !== undefined) runSteps(cx, step.onHeads); // edh-e-158 (CR 705.1, 608.2c; Odds // Ends)
          } else if (step.onTails !== undefined) runSteps(cx, step.onTails);
          continue;
        }
        const call = cares
          ? g.choose({
            kind: 'chooseOption', player: p, prompt: 'Call the coin flip.', min: 1, max: 1,
            options: [{ id: 'heads', label: 'Heads' }, { id: 'tails', label: 'Tails' }], rules: ['CR 705.2'],
          }).ids[0] as 'heads' | 'tails'
          : undefined;
        const flip = flipCoin(g, p, call, false, 2 ** coinAdvantage(g.s, p) - 1); // (n Thumbs: each flip of the one before is doubled again, ruling 2019-01-25, so 2^n coins; core/dice.ts flips and emits
        (flip.side === 'heads' ? sides.heads : sides.tails).push(p);
        if (flip.side === 'heads') heads++;
        if (call === undefined) continue;
        flipped++;
        const wins = flip.won === true;
        if (wins) won++;
        const branch = wins ? step.onWin : step.onLose;
        // std-copy-1 (CR 603.12, 705.2): "When you win the flip, X": a reflexive trigger in the branch waits for the flip, which is done by now (named by `as`)
        if (step.as !== undefined && branch && branch.length > 0) cx.results.set(step.as, { performed: true, count: won });
        if (branch && branch.length > 0) runSteps(cx, branch);
      }
    }
    // edh-d-28 (CR 705.1, 705.2; Two-Headed Giant): the step's count is the flips won only when the step's own instructions or a later count call them ("for each flip you win", `called`); a flip called only
    // because the source watches flips ("whenever you win a coin flip") still reports the coins that came up heads
    const countsWins = (step.onWin?.length ?? 0) > 0 || (step.onLose?.length ?? 0) > 0 || step.called === true;
    return { performed: players.length > 0 && (step.times === undefined || coins > 0), count: countsWins ? won : heads, ...(step.called === true ? { lost: flipped - won } : {}), ...(step.as !== undefined && coins === 1 && step.times === undefined ? { coinSides: sides } : {}) };
  },

  /**
   * CR 726.3: the player becomes the monarch; CR 732.1: it becomes day or night; MX4: CR 727.3, the player takes the initiative (its inherent abilities venture
   * into Undercity, CR 727.2, 701.49d). (Day and night are advertised only through their own capabilities, `op:designate.day|night`,
   * because daybound and nightbound, CR 702.145, are not implemented.)
   */
  designate: (cx, step) => {
    const g = cx.g;
    switch (step.what) {
      case 'monarch': {
        const players = resolvePlayers(cx, step.who);
        if (players.length !== 1) return NOTHING; // exactly one player can be the monarch (CR 726.3); an illegal target: nothing (CR 608.2b)
        setMonarch(g, players[0]!);
        return { performed: true, count: 1 };
      }
      case 'initiative': {
        // MX4: CR 727.3, 727.5; taking it triggers "that player ventures into Undercity" (CR 727.2, core/designations.ts)
        const players = resolvePlayers(cx, step.who);
        if (players.length !== 1) return NOTHING; // only one player can have the initiative (CR 727.3)
        return takeInitiative(g, players[0]!) ? { performed: true, count: 1 } : NOTHING;
      }
      case 'day':
      case 'night':
        setDayNight(g, step.what);
        return { performed: true, count: 1 };
      case 'citysBlessing': {
        // CMD3 (CR 702.131a, 702.131c): each player gets it once, for the rest of the game
        const got = resolvePlayers(cx, step.who).filter((p) => giveCitysBlessing(g, p, 'CR 702.131a')).length;
        return got > 0 ? { performed: true, count: got } : NOTHING;
      }
      case 'speed': {
        // FAST5X-4, CR 702.179c: "your speed increases by N" (a player with no speed gets speed N); the inherent ability of speed (CR 702.179d) runs it
        const players = resolvePlayers(cx, step.who);
        let n = 0;
        // std-control-1 (CR 702.179): `decrease` with its floor reduces the speed ("This effect can't reduce their speed below 1")
        if (step.decrease === true || step.floor !== undefined) {
          if (step.decrease !== true || step.floor === undefined) return NOTHING; // not a form any template writes (cap-walk: op:designate.speed.malformed)
          for (const p of players) if (reduceSpeed(g, p, step.by ?? 1, step.floor)) n++;
          return { performed: n > 0, count: n };
        }
        for (const p of players) if (increaseSpeed(g, p, step.by ?? 1)) n++;
        return { performed: n > 0, count: n };
      }
    }
  },

  /**
   * CR 701: a keyword action, carried out by the keyword library's macro over the primitive steps (design 7.5). An action without a macro is resolved by hand
   * with the library's reason. The step's guard was already checked by the interpreter, so the macro gets the step without it. A macro with `native` (cascade,
   * discover, vote) is run by its handler in actions-native.ts (WP32).
   */
  action: (cx, step) => {
    const macro = ACTION_MACROS[step.action];
    const native = macro?.native !== undefined ? NATIVE_ACTIONS[macro.native] : undefined;
    if (macro && native) {
      const { guard: _guard, ...bare } = step;
      // "manifest dread X times" (CR 701.62b): the line says how many times, so X = 0 does not read as if it happened once
      const times = step.action === 'manifestDread' && step.n !== undefined ? evalQty(cx, step.n) : undefined;
      // meld and meldPair log what they did themselves ("Alice melds them into ...", "Nothing is melded: ..."): no bare "Hanweir Battlements: meld pair." line
      if (!SELF_LOGGING_NATIVES.has(step.action)) cx.g.log(`${nameOfSource(cx)}: ${actionWords(step.action)}${times !== undefined && times !== 1 ? ` ${times} times` : ''}.`, { rules: [macro.rule], level: 'info' });
      return native(cx, bare as typeof step);
    }
    if (!macro?.expand) {
      const why = UNREGISTERED_ACTIONS[step.action] ?? 'the keyword library has no macro for it';
      return askManual(cx, textOf(step, step.action), `the keyword action "${step.action}" is not automated: ${why}`);
    }
    // PUSH1 T1: another card's manual text replaces this action ("if a creature you control would explore, instead ...", CR 614.1a): by hand (design 10)
    const replaced = macroReplacedByManualText(cx.g, step.action);
    if (replaced) return askManual(cx, textOf(step, step.action), `${step.action} is replaced by an ability the engine does not run (CR 614.1a), ${replaced}`);
    const { guard: _guard, ...bare } = step;
    // Cloud r3-repl (CR 701.50a, 614.1a): a connive is proposed first, so "If a creature you control would connive, instead ..." replaces it
    // (effects/proposal-kinds/connive.ts); replaced, the macro does not run (the replacement's instructions did instead)
    if (step.action === 'connive') {
      const n = evalQty(cx, step.n ?? 1);
      const who = resolvePlayers(cx, step.who)[0];
      const me = resolveObjs(cx, (step.subject ?? { ref: 'self' }) as ObjRef)[0];
      // merge wave 8 (audit D4, CR 701.50b): a permanent that left the battlefield still connives (its last known information), but it is no longer "a creature
      // you control": no connive replacement applies to it, so only one still on the battlefield is proposed (the handle of one that left keeps its old zone)
      if (n !== undefined && n > 0 && who !== undefined && me !== undefined && me.zone === 'battlefield' && cx.g.s.objects[me.id]?.zone === 'battlefield') {
        const final = proposeResult(cx.g, { ev: 'connive', object: me, player: who, n });
        if (final === null) return { performed: true, count: 1 };
      }
    }
    cx.g.log(`${nameOfSource(cx)}: ${actionWords(step.action)}${step.action === 'detain' ? detainedWords(cx, step.subject as ObjRef | undefined) : ''}${step.action === 'empower' ? empowerWords(cx, step) : ''}${step.action === 'amass' ? amassWords(cx, step) : ''}.`, { rules: [macro.rule], level: 'info' });
    return runSteps(cx, macro.expand(bare));
  },
};

/** Native keyword actions whose handlers log their own outcome (effects/handlers/dfc-ops.ts, meld-pair.ts). */
const SELF_LOGGING_NATIVES: ReadonlySet<string> = new Set(['meld', 'meldPair']);

/** CR 701.35a: what a detain does, for the log: " Drudge Beetle (until Alice's next turn, it can't attack or block and its activated abilities can't be activated)". */
function detainedWords(cx: ExecCtx, subject: ObjRef | undefined): string {
  const names = subject === undefined ? [] : resolveObjs(cx, subject).map((h) => cx.g.nameOf(h.id));
  if (names.length === 0) return '';
  const list = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]!}`;
  const one = names.length === 1;
  return ` ${list} (until ${cx.g.player(cx.controller).name}'s next turn, ${one ? 'it' : 'they'} can't attack or block and ${one ? 'its' : 'their'} activated abilities can't be activated)`;
}

/** A keyword action's name as words for the log ("manifestDread": "manifest dread", "ringTempts": "the Ring tempts"). */
/** CR 701.71a: " Jace 8" after "empower": the planeswalker type and the number of loyalty counters, read as the action is carried out. */
function empowerWords(cx: ExecCtx, step: Extract<EffectStep, { op: 'action' }>): string {
  const n = step.n === undefined ? undefined : evalQty(cx, step.n);
  return `${step.arg !== undefined ? ` ${step.arg}` : ''}${n !== undefined ? ` ${n}` : ''}`;
}

/** CR 701.47a: " Zombies 1" after "amass", as the card says it (the creature type in the plural, then N). */
function amassWords(cx: ExecCtx, step: Extract<EffectStep, { op: 'action' }>): string {
  const n = step.n === undefined ? undefined : evalQty(cx, step.n);
  const sub = step.arg ?? 'Zombie';
  return ` ${sub.endsWith('s') ? sub : `${sub}s`}${n !== undefined ? ` ${n}` : ''}`;
}

function actionWords(action: string): string {
  if (action === 'ringTempts') return 'the Ring tempts';
  return action.replace(/([a-z])([A-Z])/g, (_, x: string, y: string) => `${x} ${y.toLowerCase()}`);
}
