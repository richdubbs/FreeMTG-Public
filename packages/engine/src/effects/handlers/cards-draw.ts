/**
 * draw, discard, mill (CR 121, 701.9, 701.17). Owner: WP13. Each card goes through `propose` on its own (CR 121.2: cards are drawn one at a time; a discard and
 * a mill are zone changes a replacement effect may change, CR 614.1).
 */
import type { EffectStep, Quantity } from '../../types/ability';
import type { ObjectId, PlayerId } from '../../types/ids';
import type { LastKnown, ObjHandle } from '../../types/state';
import { cantDo } from '../../rules/cant';
import { findObjects } from '../../rules/filter';
import { charsOfObject } from '../../rules/characteristics';
import { randomIndex } from '../../rules/random';
import { noteRandom } from '../../core/dice';
import { reorderLibrary, showCards } from '../../core/zones';
import { canSee, cardLine, seenPublicly, seersOf } from '../../core/view';
import type { ExecCtx, StepResult } from '../api';
import { propose, proposeResult } from '../propose';
import { performAction } from '../perform';
import { byHand } from './zones-util';
import { filterCtxOf } from '../refs';
import { notesOf } from '../manual';
import { numWord } from '../../util/number-words';
import type { Game } from '../../core/game';
import { bindObjects, cardCount, cardsWord, logAction, moveAsAction, namesOf, NOTHING, playerName, playersOf, readFor, readsEachPlayer, result } from './cards-util';

type Step<K extends EffectStep['op']> = Extract<EffectStep, { op: K }>;

/** CR 121.1-121.2: each player draws that many cards, one at a time, in APNAP order. A draw a replacement effect replaced is not a draw (CR 614.11). */
/** The players a draw step names, without those who have left the game (CR 800.4a: nothing a player who left would do happens). */
function presentPlayers(cx: ExecCtx, who: Step<'draw'>['who']): PlayerId[] {
  return playersOf(cx, who).filter((p) => !cx.g.player(p).hasLost);
}

export function drawHandler(cx: ExecCtx, st: Step<'draw'>): StepResult {
  if (st.revealDrawn === true) return drawAndReveal(cx, st); // edh-next-136
  // p2-zone-moves-1 (CR 121.2, 608.2e): "Each player discards their hand, then draws that many cards": a count that reads the drawing player (`{ref:'iterating'}`) is
  // read for each player of the group, as the discard handler reads its own (op:draw.perPlayerCount)
  const perPlayer = readsEachPlayer(st.who, st.count);
  const once = perPlayer ? 0 : cardCount(cx, st.count);
  if (once === undefined) return NOTHING;
  const g = cx.g;
  const all: ObjHandle[] = [];
  // edh-d-26 (CR 608.2h; Tales of the Ancestors): every player's count is determined once, before anyone draws (a draw replacement that grows a hand must not change a later player's count)
  const counts = new Map<PlayerId, number>();
  const drawers = presentPlayers(cx, st.who);
  if (perPlayer) for (const p of drawers) counts.set(p, readFor(cx, p, () => cardCount(cx, st.count)) ?? 0);
  for (const p of drawers) {
    // CR 104.1, 104.3, 800.4a: once the game is over nobody draws; a player who lost the game during this draw left it and draws nothing
    if (g.s.result) break;
    if (g.player(p).hasLost) continue;
    const drawn: ObjectId[] = [];
    const most = perPlayer ? counts.get(p) ?? 0 : once;
    // edh-players-1 (CR 121.1, 608.2d, 609.3; Arcane Denial): "may draw up to two cards" is the drawing player's own choice of how many, 0 to the count
    const n = st.upTo === true && most > 0
      ? cx.g.choose({ kind: 'chooseNumber', player: p, prompt: `${playerName(g, p)}: draw how many cards? (up to ${most})`, min: 0, max: most, cancellable: false, rules: ['CR 121.1', 'CR 608.2d'] }).n
      : most;
    // Cloud r4-repl (CR 121.2, 614.1a): the draw of n cards is proposed as one event first, so "you draw that many cards plus one instead" changes its number
    // (effects/proposal-kinds/draw-many.ts); a draw replaced or reduced to nothing draws no card. Each card is then drawn (and proposed) on its own, as before
    const final = n > 0 ? proposeResult(g, { ev: 'drawMany', player: p, count: n })?.event : undefined;
    const k = final?.ev === 'drawMany' ? final.count : 0;
    const drawLogMark = g.s.log.length;
    for (let i = 0; i < k; i++) {
      if (g.s.result) break; // CR 104.1: the game ended on an earlier card
      const mark = g.events.length;
      const logMark = g.s.log.length;
      if (!propose(g, { ev: 'draw', player: p, ...(cx.stack?.cycled !== undefined ? { cycled: cx.stack.cycled } : {}) })) continue;
      for (const e of g.events.slice(mark)) if (e.type === 'drew' && e.player === p) drawn.push(e.objectId);
      // CR 121.4, 704.5b: a draw from the empty library that changed nothing else (no event, only its own log line) is what every further draw would be: stop
      if (g.events.length === mark && g.s.log.length <= logMark + 1 && g.player(p).drewFromEmptyLibrary && g.s.zones.library[p]?.length === 0) break;
    }
    groupDrawLines(g, drawLogMark);
    if (drawn.length === 0) continue;
    all.push(...drawn.map((id): ObjHandle => ({ id, zone: g.s.objects[id]?.zone ?? 'hand' }))); // CMDF: a drawn commander may be in the command zone (CR 903.9b)
    // each card drawn was logged as it was drawn (effects/perform-events.ts#performDrawEvent): no second line for the same cards
  }
  bindObjects(cx, st.as, all);
  return result(all.length);
}

/**
 * edh-next-136 (CR 121.1, 701.20a, 614.11; Jace, Mirror Mage, rulings 2020-09-25): "Draw a card and reveal it.": one player draws one card and reveals it before it joins the other cards
 * of the hand; `as` names it. A draw a replacement effect replaced, or changed into a different number of draws, reveals nothing and names nothing (the cards drawn instead stay hidden).
 */
function drawAndReveal(cx: ExecCtx, st: Step<'draw'>): StepResult {
  const g = cx.g;
  const ps = presentPlayers(cx, st.who);
  if (st.count !== 1 || st.upTo === true || ps.length > 1) return byHand(cx, st, 'a draw and reveal of other than one card by one player is not automated (CR 121.1, 701.20a)');
  bindObjects(cx, st.as, []);
  const p = ps[0];
  if (p === undefined) return NOTHING;
  const final = proposeResult(g, { ev: 'drawMany', player: p, count: 1 })?.event;
  const k = final?.ev === 'drawMany' ? final.count : 0;
  const drawn: ObjectId[] = [];
  let plain = k === 1;
  for (let i = 0; i < k; i++) {
    const mark = g.events.length;
    if (!propose(g, { ev: 'draw', player: p, ...(cx.stack?.cycled !== undefined ? { cycled: cx.stack.cycled } : {}) })) { plain = false; continue; }
    const now = g.events.slice(mark).filter((e) => e.type === 'drew' && e.player === p);
    if (now.length !== 1) plain = false; // a draw replaced by another event draws no card this way (a dredge, CR 614.11); one changed into more draws is not the drawn card
    for (const e of now) if (e.type === 'drew') drawn.push(e.objectId);
  }
  if (drawn.length === 0) return NOTHING; // each card drawn was logged as it was drawn (effects/perform-events.ts#performDrawEvent)
  const id = drawn[0]!;
  if (!plain || drawn.length !== 1 || g.s.objects[id]?.zone !== 'hand') {
    g.log(`${playerName(g, p)}'s draw was replaced: no card is revealed.`, { rules: ['CR 614.11', 'CR 701.20a'], level: 'info' });
    return result(drawn.length);
  }
  showCards(g, [id], g.s.players.map((x) => x.id));
  performAction(g, { verb: 'reveal', actor: p, objectId: id });
  logAction(cx, `${playerName(g, p)} reveals ${namesOf(g, [id])}.`, ['CR 701.20a']);
  bindObjects(cx, st.as, [{ id, zone: 'hand' }]);
  return result(1);
}

/** The player who picks the cards for "discards a card of your choice" (CR 701.9b): the controller, or, when the controller discards, an opponent. */
function discardChooser(cx: ExecCtx, discarder: PlayerId): PlayerId {
  if (discarder !== cx.controller) return cx.controller;
  const opponents = cx.g.opponents(discarder).map((p) => p.id);
  if (opponents.length <= 1) return opponents[0] ?? discarder;
  const ans = cx.g.choose({
    kind: 'chooseOption', player: cx.controller, prompt: 'Choose the opponent who chooses the discarded cards.', min: 1, max: 1,
    options: opponents.map((id) => ({ id, label: playerName(cx.g, id) })), rules: ['CR 701.9b'],
  });
  return ans.ids[0] ?? opponents[0]!;
}

/** Pick `k` of `ids` at random with the game's random number generator (design 8.8 rule 2). */
function pickRandom(cx: ExecCtx, ids: readonly ObjectId[], k: number): ObjectId[] {
  const pool = [...ids];
  const out: ObjectId[] = [];
  while (out.length < k && pool.length > 0) out.push(pool.splice(randomIndex(cx.g, pool.length), 1)[0]!);
  return out;
}

/**
 * edh-j-682 (CR 701.20a, 105.2, 608.2d-e; Noxious Vapors): the player reveals their hand (every player sees it), chooses, color by color, one card of their hand of that color that was
 * not chosen for an earlier color (a card of several colors fills one place only), and the cards of `inHand` (the hand's cards the step's filter and "can't discard" allow) that were not
 * chosen are discarded. With one candidate for a color there is no choice (CR 608.2d).
 */
function keepEachColor(cx: ExecCtx, p: PlayerId, inHand: ObjectId[]): ObjectId[] {
  const g = cx.g;
  const hand = (g.s.zones.hand[p] ?? []).slice();
  if (hand.length > 0) showCards(g, hand, g.s.players.map((x) => x.id)); // CR 701.20a: revealed to all
  const kept = new Set<ObjectId>();
  for (const color of ['W', 'U', 'B', 'R', 'G'] as const) {
    const pool = hand.filter((id) => !kept.has(id) && charsOfObject(g.s, g.s.objects[id]!).colors.includes(color));
    if (pool.length === 0) continue;
    if (pool.length === 1) { kept.add(pool[0]!); continue; }
    const ans = g.choose({ kind: 'chooseObjects', player: p, options: pool, min: 1, max: 1, prompt: `Choose a ${color === 'W' ? 'white' : color === 'U' ? 'blue' : color === 'B' ? 'black' : color === 'R' ? 'red' : 'green'} card to keep.`, rules: ['CR 608.2d'] });
    for (const id of ans.ids.slice(0, 1)) if (pool.includes(id)) kept.add(id);
  }
  return inHand.filter((id) => !kept.has(id));
}

/** Which cards of `p`'s hand they discard (CR 701.9b): all of them, a random set, or a choice by the discarder or by another player. */
function discardPlan(cx: ExecCtx, st: Step<'discard'>, p: PlayerId, n: number | 'hand'): { ids: ObjectId[]; random?: true } {
  const g = cx.g;
  const inHand = discardable(cx, p, findObjects(g.s, { ...(st.filter ?? {}), zone: 'hand' }, filterCtxOf(cx)).filter((o) => o.owner === p).map((o) => o.id));
  if (st.mode === 'keepEachColor') return { ids: keepEachColor(cx, p, inHand) };
  if (n === 'hand') return { ids: inHand };
  const k = Math.min(n, inHand.length);
  if (k === 0) return { ids: [] };
  if (k === inHand.length) return { ids: inHand }; // nothing to choose (CR 609.3: do as much as possible)
  if (st.mode === 'random') noteRandom(g, p);
  if (st.mode === 'random') return { ids: pickRandom(cx, inHand, k), random: true }; // CR 701.9b: no player chose them (the log says so)
  const chooser = st.mode === 'opponentChooses' ? discardChooser(cx, p) : p;
  if (chooser !== p) showCards(g, inHand, [chooser]); // the chooser looks at the hand to choose (CR 701.20e)
  const ans = g.choose({
    kind: 'chooseObjects', player: chooser, options: inHand, min: k, max: k,
    prompt: `${notesOf(cx).sourceName}: ${chooser === p ? `choose ${cardsWord(k)} to discard.` : `choose ${cardsWord(k)} for ${playerName(g, p)} to discard.`}`, rules: ['CR 701.9b'], // the prompt names the effect that makes the player discard
  });
  return { ids: ans.ids };
}

/**
 * WP31 review: the cards of `ids` the player may discard (CR 701.9, 101.2): a "can't" effect is asked for each card, the card being its `other` ("you can't
 * discard cards", "you can't discard creature cards"). The cards kept are logged once.
 */
function discardable(cx: ExecCtx, p: PlayerId, ids: ObjectId[]): ObjectId[] {
  const ok: ObjectId[] = [];
  const kept: ObjectId[] = [];
  let why = '';
  for (const id of ids) {
    const d = cantDo(cx.g.s, 'discard', p, id, undefined, false, cx.source.id); // edh-next-136 (CR 701.9a, 109.5; Tamiyo, Collector of Tales): the effect's source causes the discard (`causedByOpponents`)
    if (d) {
      kept.push(id);
      why ||= d.message;
    } else ok.push(id);
  }
  if (kept.length > 0) {
    // C3 (audit 2026-10-12, CR 400.2): the cards kept are named only to the players who can see them (a hand is hidden from the other players).
    const all = kept.length === ids.length;
    const line = cardLine(cx.g.s, kept.map((id) => seersOf(cx.g.s, cx.g.s.objects[id]!)).reduce((a, b) => a.filter((x) => b.includes(x))),
      `${playerName(cx.g, p)} can't discard ${all ? 'cards' : namesOf(cx.g, kept)}. ${why}`, `${playerName(cx.g, p)} can't discard ${all ? 'cards' : cardsWord(kept.length)}. ${why}`, kept.every((id) => seenPublicly(cx.g.s, cx.g.s.objects[id]!)));
    cx.g.log(line.text, { rules: ['CR 701.9a', 'CR 101.2'], level: 'info', ...(line.privateText ? { privateText: line.privateText } : {}) });
  }
  return ok;
}

/** C6: the value forms of the discard op this module runs (model/cap-walk.ts emits them; model/capabilities.ts registers them): the players who can't (CR 101.3). */
export const OP_FORMS: readonly string[] = ['op:discard.cantAs', 'op:discard.perPlayerCount', 'op:discard.keepEachColor', // edh-j-682: keepEachColor
  // std-rx30: perPlayerCount
  'op:draw.perPlayerCount', // p2-zone-moves-1
  'op:draw.upTo', // edh-players-1
  'op:draw.revealDrawn']; // edh-next-136

/** CR 701.9a: move cards from a player's hand to that player's graveyard. Every player chooses first, in APNAP order, then the cards are discarded together (CR 608.2e). */
export function discardHandler(cx: ExecCtx, st: Step<'discard'>): StepResult {
  // std-rx30 (CR 608.2e, 101.4): a count that reads each player of the group ("each player discards half the cards in their hand") is read for each of them
  const perPlayer = st.count !== 'hand' && readsEachPlayer(st.who, st.count);
  const n: number | 'hand' | undefined = st.count === 'hand' ? 'hand' : perPlayer ? 0 : cardCount(cx, st.count);
  if (n === undefined) { bindObjects(cx, st.cantAs, []); return NOTHING; } // C6 review (CR 101.3): no count, nobody "can't" (bound on every path, design 3.1 rule 6)
  // WP31: "can't discard" (CR 701.9, 101.2) is asked per card (`discardable`): a player who can't discard any card discards nothing and chooses nothing.
  const counts = playersOf(cx, st.who).map((p): { p: PlayerId; k: number | 'hand' | undefined } => ({ p, k: perPlayer ? readFor(cx, p, () => cardCount(cx, st.count as Quantity)) : n }));
  const plans = counts.flatMap(({ p, k }) => (k === undefined ? [] : [{ p, k, ...discardPlan(cx, st, p, k) }]));
  // C6 (CR 101.3, 608.2c): the players who can't discard as many cards as asked, for "Each opponent who can't ..." (decided before anything moves, CR 608.2e)
  const cant = plans.filter((x) => x.k !== 'hand' && x.ids.length < x.k).map((x) => x.p);
  const discarded: ObjHandle[] = [];
  const before: LastKnown[] = []; // Cloud C7
  for (const { p, ids, random } of plans) {
    const how = random === true ? ' at random' : '';
    const names = namesOf(cx.g, ids);
    // CR 400.2, 701.9a: a discarded card a replacement put into a hidden zone instead (on top of a library) is not revealed: it is named only to the
    // players who could see it in the hand
    // (the players who saw it are read as it left the hand, so a card revealed as it moved, CR 701.20a, is seen by every player)
    const shown: string[] = [];
    const hidden: PlayerId[][] = [];
    const movedNames: string[] = [];
    const moved = ids.flatMap((id) => {
      const was = cx.g.s.objects[id];
      const name = cx.g.nameOf(id);
      const to = moveAsAction(cx, { id, zone: 'hand' }, 'graveyard', 'discard', cx.controller);
      const lki = to !== null ? cx.g.s.lki[id] : undefined;
      if (lki !== undefined) before.push(lki);
      if (to === null) return [];
      movedNames.push(name);
      const left = lki?.object ?? was;
      const now = cx.g.s.objects[to.id];
      if (now !== undefined && !seenPublicly(cx.g.s, now) && !(left !== undefined && seenPublicly(cx.g.s, left))) hidden.push(left ? seersOf(cx.g.s, left) : []);
      else shown.push(name);
      return [to];
    });
    if (moved.length === 0) continue;
    arrangeOnTop(cx, moved);
    discarded.push(...moved.map((h) => { const id = cx.g.renewedId(h.id); return id === h.id ? h : { id, zone: cx.g.s.objects[id]?.zone ?? h.zone }; }));
    if (hidden.length === 0) logAction(cx, `${playerName(cx.g, p)} discards ${names}${how}.`, ['CR 701.9a', 'CR 701.9b']);
    else {
      const line = cardLine(cx.g.s, hidden.reduce((a, b) => a.filter((x) => b.includes(x))), `${playerName(cx.g, p)} discards ${movedNames.join(', ')}${how}.`,
        `${playerName(cx.g, p)} discards ${[...shown, cardsWord(hidden.length)].join(', ')}${how}.`);
      logAction(cx, line.text, ['CR 701.9a', 'CR 701.9b'], line.privateText);
    }
  }
  bindObjects(cx, st.as, discarded);
  bindObjects(cx, st.cantAs, [], cant);
  // Cloud C7 (CR 608.2c, 608.2h, 701.9a): a named discard reports the cards it discarded as each was in the hand ("for each creature card discarded this way",
  // "if a land card is discarded this way"); a card a replacement effect discarded somewhere else (madness: into exile, CR 702.35a) was discarded all the same
  // Merge wave 8 (audit D2, CR 701.9a, 608.2c): "discard your hand" is carried out even when the hand is empty (the official ruling on Narset, Jeskai Waymaster,
  // WotC 2025-04-04: "You may choose to discard your hand even if your hand contains zero cards."), so "if you do" after it holds (control.ts#mayHandler)
  const done = n === 'hand' && st.filter === undefined ? { performed: true, count: discarded.length } : result(discarded.length);
  return st.as === undefined ? done : { ...done, before };
}

/**
 * CR 401.4, 701.9a (Library of Leng with Wheel of Fortune): the cards of one discard that a replacement put on top of their owner's library instead were put
 * there at the same time, so their owner arranges them (the first one chosen is the top card). Only when they are the top cards of that library, two or more.
 */
function arrangeOnTop(cx: ExecCtx, moved: readonly ObjHandle[]): void {
  const g = cx.g;
  const byOwner = new Map<PlayerId, ObjectId[]>();
  for (const h of moved) {
    const o = g.s.objects[h.id];
    if (o === undefined || o.zone !== 'library') continue;
    byOwner.set(o.owner, [...(byOwner.get(o.owner) ?? []), o.id]);
  }
  for (const [owner, ids] of byOwner) {
    const lib = g.s.zones.library[owner] ?? [];
    if (ids.length < 2 || !lib.slice(0, ids.length).every((id) => ids.includes(id)) || ids.every((id) => g.nameOf(id) === g.nameOf(ids[0]!))) continue; // copies of one card: no order to choose
    const ans = g.choose({
      kind: 'order', player: owner, prompt: `${notesOf(cx).sourceName}: put these cards in order, the first one nearest the top of your library.`,
      items: lib.slice(0, ids.length).map((id) => ({ id, label: g.nameOf(id) })), rules: ['CR 401.4'],
    });
    const order = ans.ids.filter((id) => ids.includes(id));
    if (order.length === ids.length) reorderLibrary(g, owner, order, []);
  }
}

/** CR 701.17a-c: put the top N cards of the library into the graveyard, as many as there are (701.17b). The milled cards can be found in a public zone (701.17c). */
export function millHandler(cx: ExecCtx, st: Step<'mill'>): StepResult {
  const n = cardCount(cx, st.count);
  if (n === undefined) return NOTHING;
  const g = cx.g;
  // Cloud r3-repl (CR 701.17a, 614.1a): each player's mill is proposed as one event first, so "they mill that many cards plus four instead" changes its number
  // (effects/proposal-kinds/mill.ts); a mill replaced or reduced to nothing moves no card
  const plans = playersOf(cx, st.who).map((p) => {
    const final = n > 0 ? proposeResult(g, { ev: 'mill', player: p, count: n })?.event : undefined;
    const k = final?.ev === 'mill' ? final.count : 0;
    return { p, ids: (g.s.zones.library[p] ?? []).slice(0, k) };
  });
  const milled: ObjHandle[] = [];
  const before: LastKnown[] = []; // Cloud C7
  for (const { p, ids } of plans) {
    const moved = ids.flatMap((id) => {
      const to = moveAsAction(cx, { id, zone: 'library' }, 'graveyard', 'mill');
      const lki = to?.zone === 'graveyard' ? g.s.lki[id] : undefined;
      if (lki !== undefined) before.push(lki);
      return to ?? [];
    });
    if (moved.length === 0) continue;
    milled.push(...moved);
    logAction(cx, `${playerName(g, p)} mills ${namesOf(g, moved.map((h) => h.id))}.`, ['CR 701.17a', 'CR 701.17b']);
  }
  bindObjects(cx, st.as, milled);
  // Cloud C7 (CR 608.2c, 608.2h, 701.17a): a named mill reports the cards it put into a graveyard, as each was in the library ("for each creature card put into your
  // graveyard this way"); a card a replacement effect put elsewhere (exiled instead) was not put into a graveyard
  return st.as === undefined ? result(milled.length) : { ...result(milled.length), before };
}

/**
 * CR 121.2, 400.2: the cards one draw instruction drew for one player, logged one line per card as each was drawn (effects/perform-events.ts#performDrawEvent),
 * become one line: "Alice draws seven cards." for everyone, and "Alice draws A, B, C." for the drawer. Only a run of two or more such lines in a row, with the
 * same player, is joined; any other line between them (a replaced draw, a draw from an empty library) keeps its place. Later lines are renumbered.
 */
function groupDrawLines(g: Game, from: number): void {
  const log = g.s.log;
  if (log.length - from < 2) return;
  const byLine = new Map(g.s.players.map((q) => [`${q.name} draws a card.`, q]));
  const drawer = (i: number): PlayerId | undefined => {
    const e = log[i];
    const q = e === undefined ? undefined : byLine.get(e.text);
    const priv = e?.privateText;
    return q !== undefined && priv !== undefined && priv.players.length === 1 && priv.players[0] === q.id && priv.text.startsWith(`${q.name} draws `) && priv.text.endsWith('.') ? q.id : undefined;
  };
  const out: typeof log = [];
  for (let i = from; i < log.length;) {
    const p = drawer(i);
    let j = i + 1;
    while (p !== undefined && drawer(j) === p) j++;
    if (p !== undefined && j - i >= 2) {
      const first = log[i]!;
      const head = `${g.player(p).name} draws `;
      const names = log.slice(i, j).map((e) => e.privateText!.text.slice(head.length, -1));
      out.push({ ...first, text: `${head}${numWord(j - i)} cards.`, privateText: { players: [p], text: `${head}${names.join(', ')}.` } });
    } else out.push(log[i]!);
    i = j;
  }
  if (out.length === log.length - from) return;
  g.replaceLogFrom(from, out);
}
