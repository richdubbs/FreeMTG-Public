/**
 * reveal, look, piles (CR 701.20, 608.2d). Owner: WP13. Revealing shows cards to every player (CR 701.20a), looking shows them to the named player only
 * (CR 701.20e); neither moves anything (701.20b) nor goes through `propose` (there is no event to replace). Visibility is the zone primitive
 * `core/zones.ts#showCards`; the reveal itself is recorded by the performer `effects/perform.ts#performAction` (design 8.6 stage 4).
 */
import { performTurnExiledFaceUp } from '../perform-direct'; // edh-d-101's performer, used by edh-next-135's piles
import type { Game } from '../../core/game';
import { showCards } from '../../core/zones';
import { seenPublicly } from '../../core/view';
import type { EffectStep, ObjRef } from '../../types/ability';
import type { ObjectId, PlayerId } from '../../types/ids';
import { HIDDEN_ZONES, type ObjHandle } from '../../types/state';
import type { ExecCtx, StepResult } from '../api';
import { performAction } from '../perform';
import { currentObjs, filterCtxOf, resolveObjs } from '../refs';
import { matchesFilter } from '../../rules/filter';
import { evalQty } from '../eval';
import { randomIndex } from '../../core/manual';
import { charsOfObject } from '../../rules/characteristics';
import { runNested } from '../nested';
import { allPlayers, becameHandle, bindObjects, cardsWord, logAction, namesOf, namesSeenBy, NOTHING, playerName, playersOf } from './cards-util';
import { notesOf } from '../manual';
import { abilityWords } from './choose';

type Step<K extends EffectStep['op']> = Extract<EffectStep, { op: K }>;

/** Does every one of these players see every one of these objects now? (Objects in public zones are seen by all, CR 400.2.) */
function seenByAll(g: Game, ids: readonly ObjectId[], players: readonly PlayerId[]): boolean {
  return ids.every((id) => {
    const o = g.s.objects[id];
    if (!o || !HIDDEN_ZONES.includes(o.zone)) return true;
    return players.every((p) => (o.zone === 'hand' && o.owner === p) || (o.revealedTo ?? []).includes(p));
  });
}

/**
 * Who reveals each card: its owner when the owner is one of the revealers ("each player reveals the top card of their library"), else the only revealer, else
 * the controller of the effect.
 */
function byRevealer(g: Game, ids: readonly ObjectId[], revealers: readonly PlayerId[], controller: PlayerId): Map<PlayerId, ObjectId[]> {
  const out = new Map<PlayerId, ObjectId[]>();
  for (const id of ids) {
    const owner = g.s.objects[id]?.owner;
    const actor = owner !== undefined && revealers.includes(owner) ? owner : revealers.length === 1 ? revealers[0]! : controller;
    out.set(actor, [...(out.get(actor) ?? []), id]);
  }
  return out;
}

/**
 * CR 701.20a-b: show the cards to all players (or, "reveal ... to [player]", to that player only, like looking, CR 701.20e); they stay where they are. Each
 * card's reveal is recorded for the player who reveals it. With "to", the log names the cards to exactly the players who now see them (the revealer only when
 * they see the card anyway, as a card of their own hand), so the view and the log never disagree (CR 400.2).
 */
/**
 * edh-j-604 (CR 701.20a, 607.2, 706.2; Priority Boarding): a card of a library revealed by an ability of a source that has its own "Whenever you reveal a card ... this way" trigger is
 * a reveal "this way" (`revealedThisWay`, read by `{ev:'reveal', thisWay:true}`); it carries the die result of the roll that triggered the revealing ability, if any.
 */
function emitRevealedThisWay(cx: ExecCtx, ids: ObjectId[], st: Step<'reveal'>): void {
  if (ids.length === 0 || cx.stackId === null || (st.what as { ref?: string }).ref !== 'topCards') return;
  const src = cx.g.s.objects[cx.source.id];
  if (src === undefined) return;
  const linked = charsOfObject(cx.g.s, src).abilities.some(({ def: a }) => a.kind === 'triggered' && a.trigger.on.some((p) => p.ev === 'reveal'));
  if (!linked) return;
  const amount = evalQty(cx, { q: 'dieResult' });
  for (const [actor, cards] of byRevealer(cx.g, ids, playersOf(cx, st.who), cx.controller)) {
    for (const id of cards) cx.g.emit({ type: 'revealedThisWay', player: actor, objectId: id, sourceId: src.id, ...(amount !== undefined ? { amount } : {}) });
  }
}

export function revealHandler(cx: ExecCtx, st: Step<'reveal'>): StepResult {
  const g = cx.g;
  const handles = currentObjs(cx, resolveObjs(cx, st.what));
  const ids = handles.map((h) => h.id);
  const toAll = st.to === undefined || st.to === 'all';
  const to = toAll ? allPlayers(g) : playersOf(cx, st.to as Exclude<typeof st.to, 'all' | undefined>);
  showCards(g, ids, to);
  const toNames = to.map((p) => playerName(g, p)).join(' and ');
  for (const [actor, cards] of byRevealer(g, ids, playersOf(cx, st.who), cx.controller)) {
    for (const id of cards) performAction(g, { verb: 'reveal', actor, objectId: id });
    // CR 701.20a, 708.5: a revealed face-down card is shown, so the line names it ("a face-down card (Hill Giant)"); it stays face down
    const shown = `${playerName(g, actor)} reveals ${cards.map((id) => { const o = g.s.objects[id]; const real = o?.faceDown === true ? g.s.defs[o.defId]?.name : undefined; return real ? `a face-down card (${real})` : g.nameOf(id); }).join(', ')}`;
    if (toAll) logAction(cx, `${shown}.`, ['CR 701.20a']);
    else {
      const knowing = seenByAll(g, cards, [actor]) && !to.includes(actor) ? [...to, actor] : to;
      logAction(cx, `${playerName(g, actor)} reveals ${cardsWord(cards.length)} to ${toNames}.`, ['CR 701.20a'], { players: knowing, text: `${shown} to ${toNames}.` });
    }
  }
  emitRevealedThisWay(cx, ids, st);
  bindObjects(cx, st.as, handles);
  if (st.as !== undefined && handles.length > 0) { const b = cx.bindings.get(st.as); if (b) b.revealed = true; } // trek-17: the cards revealed stay "revealed this way" where a later draw puts them (followed only by an each filter with zone 'any', effects/refs.ts)
  return { performed: ids.length > 0 || st.anyNumber === true, count: ids.length }; // edh-next-135 (CR 603.12): "reveal any number of ..." is done with none too
}

/** CR 701.20e: like revealing, but only the named player sees the cards. */
export function lookHandler(cx: ExecCtx, st: Step<'look'>): StepResult {
  const g = cx.g;
  const handles = currentObjs(cx, resolveObjs(cx, st.at));
  const ids = handles.map((h) => h.id);
  const lookers = playersOf(cx, st.who);
  showCards(g, ids, lookers, true);
  if (ids.length > 0) {
    for (const p of lookers) {
      logAction(cx, `${playerName(g, p)} looks at ${cardsWord(ids.length)}.`, ['CR 701.20e'], { players: [p], text: `${playerName(g, p)} looks at ${namesSeenBy(g, ids, p)}.` });
    }
  }
  bindObjects(cx, st.as, handles);
  return { performed: ids.length > 0 && lookers.length > 0, count: ids.length };
}

/**
 * r3-dig (CR 701.20a-b, 401.1, 608.2c): "reveal cards from the top of your library until you reveal a land card" (`count` such cards: "until you reveal two land
 * cards"). The cards are revealed from the top one at a time, read in the library, until `count` of them match `filter` or the library has no more; nothing moves
 * (CR 701.20b). `as` names the matching cards (none when the library ran out first: "that card" then names nothing, CR 608.2b), `revealed` every card revealed, so
 * "the rest" is `revealed` less `as` (parser/lower/mentions.ts#revealedRestOf). The cards are revealed to every player and stay revealed while the effect
 * resolves (CR 701.20a), the reveal recorded once per card as `revealHandler` does. The count is the number of cards revealed.
 * trek-13: `who` may be several players ("Each opponent reveals cards from the top of their library until they reveal a creature card"), each revealing from their own library in turn.
 */
/** edh-h-65: the optional forms of `revealUntil` this handler honors (model/capabilities.ts, model/cap-walk.ts). */
export const REVEAL_UNTIL_OP_FORMS: readonly string[] = ['op:revealUntil.max'];

export function revealUntilHandler(cx: ExecCtx, st: Step<'revealUntil'>): StepResult {
  const g = cx.g;
  bindObjects(cx, st.as, []); // bound before any early exit (design 3.1 rule 6, CR 609.3)
  bindObjects(cx, st.revealed, []);
  // trek-13 (CR 101.4, 701.20a; Gift of Perfection: "Each opponent reveals cards from the top of their library until they reveal a creature card"): `who` may be several players,
  // each revealing from their own library in turn (APNAP order, as playersOf lists them); `as` then names the cards every one of them stopped at, `revealed` every card revealed
  const players = playersOf(cx, st.who);
  if (players.length === 0) return NOTHING; // fails to determine (CR 608.2b)
  // Cloud r4-dig (CR 107.3, 608.2h): a computed count is read once, as the reveal begins ("X permanent cards, where X is the number of colors among permanents you
  // control"); a count that fails to determine, or none, reveals nothing (CR 608.2b)
  const want = st.count === undefined ? 1 : evalQty(cx, st.count);
  if (want === undefined || want <= 0) return NOTHING;
  // edh-h-65 (CR 701.20a, 107.3; Thought Dissector): "... or X cards are revealed, whichever comes first": the most cards each player reveals, read once here
  const most = st.max === undefined ? undefined : evalQty(cx, st.max);
  if (st.max !== undefined && (most === undefined || most <= 0)) return NOTHING;
  const ctx = filterCtxOf(cx);
  const allRevealed: ObjectId[] = [];
  const allHits: ObjectId[] = [];
  for (const player of players) {
    const library = [...(g.s.zones.library[player] ?? [])];
    const revealed: ObjectId[] = [];
    const hits: ObjectId[] = [];
    for (const id of library) {
      if (hits.length >= want || (most !== undefined && revealed.length >= most)) break;
      revealed.push(id);
      const o = g.s.objects[id];
      if (o && matchesFilter(g.s, o, st.filter, ctx)) hits.push(id);
    }
    if (revealed.length === 0) continue;
    showCards(g, revealed, allPlayers(g));
    for (const id of revealed) performAction(g, { verb: 'reveal', actor: player, objectId: id });
    const stop = hits.length >= want ? `, stopping at ${namesOf(g, hits.slice(-1))}` : hits.length === 0 ? ', no card found' : `, ${hits.length} of ${want} found`;
    logAction(cx, `${playerName(g, player)} reveals ${namesOf(g, revealed)} from the top of their library${stop}.`, ['CR 701.20a', 'CR 608.2c']);
    allRevealed.push(...revealed);
    allHits.push(...hits);
  }
  if (allRevealed.length === 0) return NOTHING;
  const handle = (id: ObjectId) => ({ id, zone: 'library' as const });
  bindObjects(cx, st.as, allHits.map(handle));
  bindObjects(cx, st.revealed, allRevealed.map(handle));
  return { performed: true, count: allRevealed.length };
}

/**
 * edh-j-674 (CR 608.2d, 700.3; The Celestial Toymaker): the spell or ability being resolved made a player guess or separate cards or permanents into piles, noted once per object for this turn
 * (`turnStats.groupedBy` of its controller, read by the quantity `groupedOrGuessedThisTurn`). An effect with no stack object (a static ability's) is noted by its source.
 */
export function noteGroupedOrGuessed(cx: ExecCtx): void {
  const id = cx.stackId ?? cx.source.id;
  const stats = cx.g.player(cx.controller).turnStats;
  const list = stats.groupedBy ?? (stats.groupedBy = []);
  if (!list.includes(id)) list.push(id);
}

/**
 * The "choose a pile" question (CR 608.2d). A player choosing for another player's spell or ability (Steam Augury, Liliana of the Veil's sacrifice) also
 * sees its words, so the question says what the chosen pile is for.
 */
function pilePrompt(cx: ExecCtx, chooser: PlayerId): string {
  const source = notesOf(cx).sourceName;
  return `${source}: choose a pile.${chooser !== cx.controller ? abilityWords(cx, source) : ''}`;
}

/**
 * "[separator] separates those cards into two piles; [chooser] chooses one" (Fact or Fiction). No rule of its own: the choices are made while the spell resolves
 * (CR 608.2d), the separator first. A pile may be empty. The chosen pile is bound as `chosen`, the other as `other`, for the steps that move them.
 */
export function pilesHandler(cx: ExecCtx, st: Step<'piles'>): StepResult {
  const g = cx.g;
  // edhd32 (CR 608.2c, 400.7; Boneyard Parley): "Exile up to five target creature cards from graveyards. An opponent separates those cards into two piles.": "those cards" are the targets
  // as an earlier instruction of the same resolution moved them (the new objects, which the targets became): a target that left its zone is followed to the card it became
  const handles = resolveObjs(cx, st.cards).flatMap((h): ObjHandle[] => {
    if (currentObjs(cx, [h]).length > 0) return [h];
    const moved = st.cards.ref === 'target' ? becameHandle(g, h.id) : null;
    return moved !== null ? [moved] : [];
  });
  const ids = handles.map((h) => h.id);
  const [separator] = playersOf(cx, st.separator);
  if (st.many !== undefined) return manyPiles(cx, st, handles, separator); // edh-k-18
  if (st.second !== undefined) return givenPiles(cx, st, st.second, handles, separator); // edh-next-135: the piles are given, nobody separates
  const [chooser] = playersOf(cx, st.chooser);
  if (ids.length === 0 || separator === undefined || chooser === undefined) {
    bindObjects(cx, st.chosen, []);
    bindObjects(cx, st.other, []);
    return NOTHING;
  }
  noteGroupedOrGuessed(cx);
  const openly = ids.every((id) => { const o = g.s.objects[id]; return o === undefined || seenPublicly(g.s, o); }); // public (CR 701.20a), decided before showing them to the two players: what was hidden stays out of the public log
  if (st.bothFaceDown === true) return bothFaceDownPiles(cx, st, handles, separator, chooser, openly); // edh-j-515
  if (st.faceDown === true) return faceDownPiles(cx, st, handles, separator, chooser, openly);
  showCards(g, ids, [separator, chooser], true); // both must see the cards to separate and to choose (CR 701.20e)
  const first = g.choose({
    kind: 'chooseObjects', player: separator, options: ids, min: 0, max: ids.length,
    prompt: `${notesOf(cx).sourceName}: separate these cards into two piles: choose the cards of the first pile (the others form the second pile; a pile may be empty).`, rules: ['CR 608.2d'],
  }).ids;
  const piles = [handles.filter((h) => first.includes(h.id)), handles.filter((h) => !first.includes(h.id))];
  const label = (i: number): string => `Pile ${i + 1}: ${piles[i]!.length === 0 ? 'no cards' : namesOf(g, piles[i]!.map((h) => h.id))}`;
  const pick = g.choose({
    kind: 'chooseOption', player: chooser, prompt: pilePrompt(cx, chooser), min: 1, max: 1,
    options: [{ id: 'pile1', label: label(0), objects: piles[0]!.map((h) => h.id) }, { id: 'pile2', label: label(1), objects: piles[1]!.map((h) => h.id) }], rules: ['CR 608.2d'],
  }).ids[0] === 'pile2' ? 1 : 0;
  bindObjects(cx, st.chosen, piles[pick]!);
  bindObjects(cx, st.other, piles[1 - pick]!);
  const text = `${playerName(g, separator)} separates ${cardsWord(ids.length)} into two piles (${label(0)}; ${label(1)}) and ${playerName(g, chooser)} chooses pile ${pick + 1}.`;
  if (openly) logAction(cx, text, ['CR 608.2d']);
  else logAction(cx, `${playerName(g, separator)} separates ${cardsWord(ids.length)} into piles of ${piles[0]!.length} and ${piles[1]!.length}; ${playerName(g, chooser)} chooses pile ${pick + 1}.`, ['CR 608.2d'], { players: [separator, chooser], text });
  return { performed: true, count: ids.length };
}

/**
 * edh-k-18 (CR 700.3, 700.3a, 700.3d, 608.2c-d; Whims of the Fates, Bend or Break): "Each player separates all permanents they control into three piles. ... Then each player chooses
 * one of their piles at random ..." Two passes, each inside a forEach over the players, so every player has separated before any pile is chosen. Phase `separate`: the separator (one
 * player of the loop) puts each of THEIR permanents among `cards` into exactly one of `many.piles` piles (a pile may be empty); the piles are kept under the binding names `piles:<key>:<player>:<n>`.
 * Phase `pick`: one of that player's piles is chosen, at random, every pile equally likely (the 2014-02-01 ruling), or by one of their opponents (the separator picks which opponent; with no
 * opponent left nobody chooses and no pile is chosen); `chosen` binds the chosen pile, `other` the others.
 */
function manyPiles(cx: ExecCtx, st: Step<'piles'>, handles: readonly ObjHandle[], separator: PlayerId | undefined): StepResult {
  const g = cx.g;
  const spec = st.many!;
  const store = (i: number): string => `piles:${spec.key}:${separator}:${i}`;
  if (spec.phase === 'label') return labelPiles(cx, st, spec.key, spec.labels); // edh-j-728
  if (spec.phase === 'separate') {
    const named = spec.piles === 2 ? spec.labels : undefined; // edh-j-728: the piles have names ("left", "right")
    const pileName = (i: number): string => (named !== undefined ? `the "${named[i]!}" pile` : `pile ${i + 1}`);
    const mine = separator === undefined ? [] : handles.filter((h) => g.s.objects[h.id]?.controller === separator);
    if (separator === undefined || mine.length === 0) return NOTHING;
    noteGroupedOrGuessed(cx);
    const count = Math.max(2, Math.floor(spec.piles));
    let rest = mine;
    for (let i = 0; i < count; i++) {
      if (i < count - 1) {
        const ids = rest.length === 0 ? [] : g.choose({
          kind: 'chooseObjects', player: separator, options: rest.map((h) => h.id), min: 0, max: rest.length,
          prompt: `Separate your ${named !== undefined ? 'cards' : 'permanents'} into ${count} piles: choose the cards of ${pileName(i)} (a pile may be empty; the rest go to the next pile).`, rules: ['CR 700.3a', 'CR 700.3d'],
        }).ids;
        bindObjects(cx, store(i), rest.filter((h) => ids.includes(h.id)));
        rest = rest.filter((h) => !ids.includes(h.id));
      } else bindObjects(cx, store(i), rest);
    }
    logAction(cx, `${playerName(g, separator)} separates ${cardsWord(mine.length)} into ${count} piles${named !== undefined ? ` (${named.map((n, i) => `"${n}": ${(cx.bindings.get(store(i))?.objects.length ?? 0)}`).join(', ')})` : ''}.`, ['CR 700.3', 'CR 608.2d']);
    return { performed: true, count: mine.length };
  }
  const piles: ObjHandle[][] = [];
  for (let i = 0; separator !== undefined && cx.bindings.has(store(i)); i++) piles.push([...(cx.bindings.get(store(i))!.objects as ObjHandle[])]);
  if (separator === undefined || piles.length === 0) {
    bindObjects(cx, st.chosen, []);
    bindObjects(cx, st.other, []);
    return NOTHING;
  }
  const label = (i: number): string => `Pile ${i + 1}: ${piles[i]!.length === 0 ? 'no cards' : namesOf(g, piles[i]!.map((h) => h.id))}`;
  let pick: number | undefined;
  let by = '';
  if (spec.pick === 'random') {
    pick = randomIndex(g, piles.length);
    by = 'at random';
  } else {
    const opps = g.opponents(separator).filter((o) => !o.hasLost).map((o) => o.id);
    if (opps.length > 0) {
      const chooser = opps.length === 1 ? opps[0]! : g.choose({
        kind: 'chooseOption', player: separator, prompt: 'Choose the opponent who chooses one of your piles.', min: 1, max: 1,
        options: opps.map((id) => ({ id, label: playerName(g, id) })), rules: ['CR 608.2d'],
      }).ids[0]!;
      const answer = g.choose({
        kind: 'chooseOption', player: chooser, prompt: `Choose one of ${playerName(g, separator)}'s piles.`, min: 1, max: 1,
        options: piles.map((_, i) => ({ id: `pile${i + 1}`, label: label(i) })), rules: ['CR 608.2d'],
      }).ids[0]!;
      pick = Number(answer.slice(4)) - 1;
      by = `by ${playerName(g, chooser)}`;
    }
  }
  bindObjects(cx, st.chosen, pick === undefined ? [] : piles[pick]!);
  bindObjects(cx, st.other, piles.filter((_, i) => i !== pick).flat());
  logAction(cx, `${playerName(g, separator)}'s piles (${piles.map((_, i) => label(i)).join('; ')}): ${pick === undefined ? 'no pile is chosen' : `pile ${pick + 1} is chosen ${by}`}.`, ['CR 700.3', 'CR 608.2d']);
  return { performed: true, count: piles.flat().length };
}

/**
 * edh-j-728 (CR 700.3, 608.2d, 509.1b; Raging River): "for each attacking creature you control, choose "left" or "right."" The chooser (not the separator) names one of the two labels of the
 * piles every player separated under the key; the creatures of that label's pile of each player who separated are bound as `chosen`, those of the other label as `other`. Run inside a forEach
 * over the attacking creatures (the prompt names the creature being handled). Nothing is chosen, and both names stay empty, when no player separated.
 */
function labelPiles(cx: ExecCtx, st: Step<'piles'>, key: string, labels: readonly [string, string]): StepResult {
  const g = cx.g;
  const [chooser] = playersOf(cx, st.chooser);
  const prefix = `piles:${key}:`;
  const sides: ObjHandle[][] = [[], []];
  let made = false;
  for (const [name, b] of cx.bindings) {
    const m = name.startsWith(prefix) ? /^(.*):([01])$/.exec(name.slice(prefix.length)) : null;
    if (m === null) continue;
    made = true;
    sides[Number(m[2])]!.push(...(b.objects as ObjHandle[]));
  }
  if (!made || chooser === undefined) {
    bindObjects(cx, st.chosen, []);
    bindObjects(cx, st.other, []);
    return NOTHING;
  }
  const who = cx.iterating !== undefined && typeof cx.iterating !== 'string' ? ` for ${g.nameOf(cx.iterating.id)}` : '';
  const pick = g.choose({
    kind: 'chooseOption', player: chooser, prompt: `Choose "${labels[0]}" or "${labels[1]}"${who}.`, min: 1, max: 1,
    options: labels.map((l, i) => ({ id: `side${i}`, label: `"${l}": ${sides[i]!.length === 0 ? 'no creatures' : namesOf(g, sides[i]!.map((h) => h.id))}` })), rules: ['CR 608.2d'],
  }).ids[0] === 'side1' ? 1 : 0;
  bindObjects(cx, st.chosen, sides[pick]!);
  bindObjects(cx, st.other, sides[1 - pick]!);
  logAction(cx, `${playerName(g, chooser)} chooses "${labels[pick]!}"${who}.`, ['CR 608.2d']);
  return { performed: true, count: sides[pick]!.length };
}

/**
 * edh-j-515 (CR 700.3, 700.3a, 700.3c-d, 608.2d, 701.20e; Phyrexian Portal): "target opponent looks at the top ten cards of your library and separates them into two face-down piles." The separator sees
 * every card and puts each into exactly one pile (a pile may be empty, ruling 2004-10-04); the cards stay in their zone (CR 700.3c). Both piles are face down: the chooser is told only how
 * many cards each pile holds. The chosen pile is bound as `chosen`, the other as `other`.
 */
function bothFaceDownPiles(cx: ExecCtx, st: Step<'piles'>, handles: readonly ObjHandle[], separator: PlayerId, chooser: PlayerId, openly: boolean): StepResult {
  const g = cx.g;
  const ids = handles.map((h) => h.id);
  showCards(g, ids, [separator]); // the separator divides the cards, so they see them all (CR 701.20e)
  const first = g.choose({
    kind: 'chooseObjects', player: separator, options: ids, min: 0, max: ids.length,
    prompt: `${notesOf(cx).sourceName}: separate these cards into two face-down piles: choose the cards of the first pile (the others form the second pile; a pile may be empty).`, rules: ['CR 700.3a', 'CR 700.3d'],
  }).ids;
  const piles = [handles.filter((h) => first.includes(h.id)), handles.filter((h) => !first.includes(h.id))];
  const count = (n: number): string => (n === 1 ? '1 card' : `${n} cards`);
  const pick = g.choose({
    kind: 'chooseOption', player: chooser, prompt: pilePrompt(cx, chooser), min: 1, max: 1,
    options: [{ id: 'pile1', label: `Face-down pile 1: ${count(piles[0]!.length)}` }, { id: 'pile2', label: `Face-down pile 2: ${count(piles[1]!.length)}` }], rules: ['CR 608.2d'],
  }).ids[0] === 'pile2' ? 1 : 0;
  bindObjects(cx, st.chosen, piles[pick]!);
  bindObjects(cx, st.other, piles[1 - pick]!);
  const pub = `${playerName(g, separator)} separates ${cardsWord(ids.length)} into two face-down piles of ${count(piles[0]!.length)} and ${count(piles[1]!.length)}; ${playerName(g, chooser)} chooses pile ${pick + 1}.`;
  const label = (i: number): string => (piles[i]!.length === 0 ? 'no cards' : namesOf(g, piles[i]!.map((h) => h.id)));
  const full = `${playerName(g, separator)} separates ${cardsWord(ids.length)} into two face-down piles (${label(0)}; ${label(1)}); ${playerName(g, chooser)} chooses pile ${pick + 1}.`;
  if (openly) logAction(cx, full, ['CR 700.3', 'CR 608.2d']);
  else logAction(cx, pub, ['CR 700.3', 'CR 608.2d'], { players: [separator], text: full });
  return { performed: true, count: ids.length };
}

/**
 * r5-dig (CR 700.3, 700.3c-d, 701.20a): "separate them into a face-down pile and a face-up pile. An opponent chooses one of the piles." (Riddles in the Dark, Curator
 * of Destinies). The separator sees every card and puts each into exactly one pile (CR 700.3a); a pile may be empty (CR 700.3d) and the cards stay in their zone
 * (CR 700.3c). The face-up pile is shown to every player; the face-down pile's cards are seen only by the separator (and by a player who saw them already), so the
 * chooser picks knowing the face-up cards and how many cards are face down. The chosen pile is bound as `chosen`, the other as `other`.
 */
function faceDownPiles(cx: ExecCtx, st: Step<'piles'>, handles: readonly ObjHandle[], separator: PlayerId, chooser: PlayerId, openly: boolean): StepResult {
  const g = cx.g;
  const ids = handles.map((h) => h.id);
  showCards(g, ids, [separator]); // the separator divides the cards, so they see them all (CR 701.20e)
  const down = g.choose({
    kind: 'chooseObjects', player: separator, options: ids, min: 0, max: ids.length,
    prompt: `${notesOf(cx).sourceName}: separate these cards into a face-down pile and a face-up pile: choose the cards of the face-down pile (the others form the face-up pile; a pile may be empty).`, rules: ['CR 700.3a', 'CR 700.3d'],
  }).ids;
  const downPile = handles.filter((h) => down.includes(h.id));
  const upPile = handles.filter((h) => !down.includes(h.id));
  const upIds = upPile.map((h) => h.id);
  showCards(g, upIds, allPlayers(g)); // the face-up pile is seen by every player
  const count = (n: number): string => (n === 1 ? '1 card' : `${n} cards`);
  const downLabel = `Face-down pile: ${count(downPile.length)}`;
  const upLabel = `Face-up pile: ${upIds.length === 0 ? 'no cards' : namesOf(g, upIds)}`;
  const pick = g.choose({
    kind: 'chooseOption', player: chooser, prompt: pilePrompt(cx, chooser), min: 1, max: 1,
    options: [{ id: 'down', label: downLabel }, { id: 'up', label: upLabel }], rules: ['CR 608.2d'],
  }).ids[0] === 'up' ? 1 : 0;
  bindObjects(cx, st.chosen, pick === 0 ? downPile : upPile);
  bindObjects(cx, st.other, pick === 0 ? upPile : downPile);
  const which = pick === 0 ? 'the face-down pile' : 'the face-up pile';
  const pub = `${playerName(g, separator)} separates ${cardsWord(ids.length)} into a face-down pile of ${count(downPile.length)} and a face-up pile (${upIds.length === 0 ? 'no cards' : namesOf(g, upIds)}); ${playerName(g, chooser)} chooses ${which}.`;
  const downIds = downPile.map((h) => h.id);
  const full = `${playerName(g, separator)} separates ${cardsWord(ids.length)} into a face-down pile (${downIds.length === 0 ? 'no cards' : namesOf(g, downIds)}) and a face-up pile (${upIds.length === 0 ? 'no cards' : namesOf(g, upIds)}); ${playerName(g, chooser)} chooses ${which}.`;
  if (openly) logAction(cx, full, ['CR 700.3', 'CR 608.2d']);
  else logAction(cx, pub, ['CR 700.3', 'CR 608.2d'], { players: [separator], text: full });
  return { performed: true, count: ids.length };
}

/**
 * edh-next-135 (CR 700.3, 700.3d, 406.3, 608.2c-d): "Exile the top three cards of your library in a face-down pile, then exile the top three cards of your library in another face-down
 * pile. Look at the cards in each pile, then turn a pile of your choice face up. An opponent chooses one of those piles." (Hostile Negotiations). The two piles are given (`cards` the
 * first, `second` the other); a card of a pile that is no longer where the instruction put it is not in the pile (CR 400.7), and a pile may be empty (CR 700.3d). The separator looks at
 * every card of both piles (CR 406.3: an instruction lets them look at cards exiled face down); with `turnUp` they choose a pile and turn it face up, so every player sees its cards. The
 * chooser (resolved only then: "an opponent" is chosen as that instruction is followed, CR 608.2c) then picks a pile, knowing the face-up pile's cards and the size of the face-down one.
 * The chosen pile is bound as `chosen`, the other as `other`. With no separator or no chooser (no opponent left, CR 800.4a) nothing is chosen and both names are bound to nothing (the
 * instructions that move them do nothing, CR 608.2b).
 */
function givenPiles(cx: ExecCtx, st: Step<'piles'>, second: ObjRef, firstHandles: readonly ObjHandle[], separator: PlayerId | undefined): StepResult {
  const g = cx.g;
  const secondHandles = resolveObjs(cx, second).filter((h) => currentObjs(cx, [h]).length > 0);
  const first = firstHandles.filter((h) => !secondHandles.some((x) => x.id === h.id)); // a card is in exactly one pile (CR 700.3a)
  const piles = [first, secondHandles];
  const none = (): StepResult => {
    bindObjects(cx, st.chosen, []);
    bindObjects(cx, st.other, []);
    return NOTHING;
  };
  if (separator === undefined || (first.length === 0 && secondHandles.length === 0)) return none();
  noteGroupedOrGuessed(cx);
  const all = [...first, ...secondHandles].map((h) => h.id);
  showCards(g, all, [separator]); // "look at the cards in each pile" (CR 406.3)
  const count = (n: number): string => (n === 1 ? '1 card' : `${n} cards`);
  // the separator's own labels name the face-down cards they look at (namesOf would say "a face-down card"); the face-up pile is named to everybody
  const names = (i: number): string => (piles[i]!.length === 0 ? 'no cards' : piles[i]!.map((h) => { const o = g.s.objects[h.id]; return o === undefined ? 'a card' : g.s.defs[o.defId]?.name ?? 'a card'; }).join(', '));
  let up = -1;
  if (st.turnUp === true) {
    up = g.choose({
      kind: 'chooseOption', player: separator, prompt: 'Turn a pile face up (every player sees its cards).', min: 1, max: 1,
      options: [{ id: 'pile1', label: `Pile 1: ${names(0)}` }, { id: 'pile2', label: `Pile 2: ${names(1)}` }], rules: ['CR 700.3', 'CR 608.2d'],
    }).ids[0] === 'pile2' ? 1 : 0;
    const upIds = piles[up]!.map((h) => h.id);
    showCards(g, upIds, allPlayers(g)); // the face-up pile is seen by every player
    for (const id of upIds) performTurnExiledFaceUp(g, id); // turned face up in exile (CR 406.3); combined copy: through edh-d-101's performer (design 8.5)
    logAction(cx, `${playerName(g, separator)} turns pile ${up + 1} face up (${names(up)}); pile ${2 - up} has ${count(piles[1 - up]!.length)} face down.`, ['CR 700.3', 'CR 406.3']);
  }
  const [chooser] = playersOf(cx, st.chooser); // "An opponent chooses one of those piles.": the opponent is chosen as that instruction is followed, after the turn (CR 608.2c)
  if (chooser === undefined) return none();
  // edhe35 (CR 700.3, 406.3, Abstract Performance): a pile exiled face down stays hidden from the chooser unless every player has seen it (a face-up pile exiled with it is shown)
  const open = (i: number): boolean => seenByAll(g, piles[i]!.map((h) => h.id), allPlayers(g)) && piles[i]!.every((h) => g.s.objects[h.id]?.faceDown !== true || allPlayers(g).every((p) => (g.s.objects[h.id]?.revealedTo ?? []).includes(p)));
  const label = (i: number): string => (i === up || up === -1 && open(i) ? `Pile ${i + 1}: ${names(i)}` : `Pile ${i + 1}: ${count(piles[i]!.length)} face down`);
  const pick = g.choose({
    kind: 'chooseOption', player: chooser, prompt: pilePrompt(cx, chooser), min: 1, max: 1,
    options: [{ id: 'pile1', label: label(0) }, { id: 'pile2', label: label(1) }], rules: ['CR 608.2d'],
  }).ids[0] === 'pile2' ? 1 : 0;
  bindObjects(cx, st.chosen, piles[pick]!);
  bindObjects(cx, st.other, piles[1 - pick]!);
  logAction(cx, `${playerName(g, chooser)} chooses pile ${pick + 1}.`, ['CR 608.2d']);
  return { performed: true, count: all.length };
}

/**
 * edh-next-135 (CR 608.2d, 701.20a; Gollum, Scheming Guide, rulings 2023-06-16): "choose land or nonland. An opponent guesses whether the top card of your library is the chosen kind. Reveal that
 * card. If they guessed right, ...". The chooser picks one of the kinds (a word with the cards it means); the guesser, who sees nothing of the card, says whether it is of that kind; the card is
 * then revealed to every player whatever the guess. The step is done (`performed`) exactly when the guess was right: the card exists and matches the chosen kind's filter as the guess said.
 * With no card to guess about (an empty library), the guess is never right (ruling 2023-06-16).
 */
export function guessHandler(cx: ExecCtx, st: Step<'guess'>): StepResult {
  const g = cx.g;
  const [chooser] = playersOf(cx, st.chooser);
  if (chooser === undefined || st.kinds.length === 0) return NOTHING;
  // two or more kinds: the chooser picks the one the guess is about; one kind is the question itself (Master of Predicaments)
  const kind = st.kinds.length === 1 ? st.kinds[0]! : st.kinds[Number(g.choose({
    kind: 'chooseOption', player: chooser, prompt: `Choose ${st.kinds.map((k) => k.word ?? '?').join(' or ')}.`, min: 1, max: 1,
    options: st.kinds.map((k, i) => ({ id: String(i), label: k.word ?? `kind ${i + 1}` })), rules: ['CR 608.2d'],
  }).ids[0] ?? 0)] ?? st.kinds[0]!;
  if (st.kinds.length > 1) logAction(cx, `${playerName(g, chooser)} chooses ${kind.word ?? 'a kind'}.`, ['CR 608.2d']);
  const [guesser] = playersOf(cx, st.guesser);
  if (guesser === undefined) return NOTHING;
  noteGroupedOrGuessed(cx);
  const handles = currentObjs(cx, resolveObjs(cx, st.card)).slice(0, 1);
  const mv = kind.filter.manaValue;
  const mvAmount = mv === undefined ? undefined : typeof mv.value === 'number' ? mv.value : evalQty(cx, mv.value); // edh-k-26 (CR 608.2h): an amount counted as the guess is made (The Seventh Doctor) is told too
  const said = kind.word ?? (mv !== undefined && mvAmount !== undefined ? `mana value is ${mv.op === '>' ? 'greater than' : mv.op === '<' ? 'less than' : mv.op} ${mvAmount}` : 'of the kind');
  const question = st.kinds.length === 1 ? `the card's ${said}` : `the card is ${said}`;
  const yes = g.choose({
    kind: 'yesNo', player: guesser, prompt: `Guess whether ${question} (${handles.length === 0 ? 'there is no card' : 'you can\'t see the card'}).`, yesLabel: 'Yes', noLabel: 'No', rules: ['CR 608.2d'],
  }).yes;
  const ids = handles.map((h) => h.id);
  if (st.reveal === true) {
    showCards(g, ids, allPlayers(g)); // "Reveal that card." (CR 701.20a), also after a right guess
    for (const id of ids) performAction(g, { verb: 'reveal', actor: chooser, objectId: id });
  }
  const o = ids.length === 0 ? undefined : g.s.objects[ids[0]!];
  const matches = o !== undefined && matchesFilter(g.s, o, kind.filter, filterCtxOf(cx));
  const right = o !== undefined && matches === yes;
  const shown = ids.length === 0 ? 'there is no card' : st.reveal === true ? `${playerName(g, chooser)} reveals ${namesOf(g, ids)}` : 'the card is not revealed';
  logAction(cx, `${playerName(g, guesser)} guesses ${yes ? 'yes' : 'no'} (${question}); ${shown}: the guess is ${right ? 'right' : 'wrong'}.`, ['CR 608.2d', 'CR 701.20a']);
  return right ? { performed: true, count: 1 } : NOTHING;
}

/**
 * edh-j-163 (CR 608.2d, 201.2, 701.20a; Liar's Pendulum): "Choose a card name. Target opponent guesses whether a card with that name is in your hand. You may reveal your hand. If you do and your
 * opponent guessed wrong, draw a card." The chooser names a card (any card name, public to the guesser), the guesser says yes or no without seeing the hand, then the chooser may reveal their hand
 * (to every player); a revealed hand with a wrong guess (yes with no card of that name in it, or no with one) carries out `ifWrong`. Done when the hand was revealed.
 */
export function guessNameInHandHandler(cx: ExecCtx, st: Step<'guessNameInHand'>): StepResult {
  const g = cx.g;
  const [chooser] = playersOf(cx, st.chooser);
  const [guesser] = playersOf(cx, st.guesser);
  if (chooser === undefined || guesser === undefined) return NOTHING;
  noteGroupedOrGuessed(cx);
  const name = g.choose({ kind: 'chooseName', player: chooser, prompt: 'Choose a card name.', what: 'cardName', rules: ['CR 608.2d', 'CR 201.2'] }).name;
  const hand = [...(g.s.zones.hand?.[chooser] ?? [])];
  const has = hand.some((id) => { const o = g.s.objects[id]; return o !== undefined && charsOfObject(g.s, o).names.includes(name); });
  const said = g.choose({
    kind: 'yesNo', player: guesser, prompt: `Guess whether ${playerName(g, chooser)} has a card named ${name} in their hand (you can't see the hand).`, yesLabel: 'Yes', noLabel: 'No', rules: ['CR 608.2d'],
  }).yes;
  logAction(cx, `${playerName(g, chooser)} names ${name}; ${playerName(g, guesser)} guesses ${said ? 'yes' : 'no'}.`, ['CR 608.2d', 'CR 201.2']);
  const reveal = g.choose({
    kind: 'yesNo', player: chooser, prompt: `Reveal your hand? (${playerName(g, guesser)} guessed ${said ? 'that a card named ' + name + ' is in it' : 'that no card named ' + name + ' is in it'}.)`, yesLabel: 'Reveal your hand', noLabel: "Don't reveal", rules: ['CR 701.20a'],
  }).yes;
  if (!reveal) return NOTHING;
  showCards(g, hand, allPlayers(g));
  for (const id of hand) performAction(g, { verb: 'reveal', actor: chooser, objectId: id });
  const wrong = said !== has;
  logAction(cx, `${playerName(g, chooser)} reveals their hand: ${has ? `a card named ${name} is in it` : `no card named ${name} is in it`}, so the guess is ${wrong ? 'wrong' : 'right'}.`, ['CR 608.2d', 'CR 701.20a']);
  if (wrong) runNested(cx, st.ifWrong);
  return { performed: true, count: hand.length };
}
