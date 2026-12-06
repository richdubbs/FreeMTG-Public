/**
 * FAST4 MX1: actions with cards in the opening hand (CR 103.6). "If this card is in your opening hand, you may begin the game with it on the battlefield"
 * (Leyline of the Void, Leyline of Sanctity, ...: a static ability that functions in the hand, `{ s: 'pregame', action: 'beginOnBattlefield', optional: true }`).
 *
 * Once the mulligans are over (CR 103.5), the starting player may take such actions, then each other player in turn order (CR 103.6): each is asked once,
 * with every card of their hand that has the ability, and may choose any of them, in the order the cards are put onto the battlefield (CR 103.6a: the
 * player puts the card onto the battlefield). The move goes through the proposal pipeline like any other (replacement effects, "as it enters" choices); what
 * triggers on it goes on the stack the first time a player would receive priority (CR 117.5). Each card put there is named in the public log; a player who
 * declines is not mentioned (their hand stays hidden, CR 400.2).
 *
 * The other actions of the model (`reveal`, CR 103.6b, and `exileBeforeShuffle`) and a mandatory one are not run: the walker names them
 * `feature:pregame.<action>` / `feature:pregame.mandatory` (model/cap-walk.ts) and only `PREGAME_FEATURES` below is registered (model/capabilities.ts).
 */
import type { AbilityDef, StaticEffect } from '../types/ability';
import type { ObjectId } from '../types/ids';
import type { Game } from './game';
import { addCounters } from '../rules/counters';
import { createDelayedTrigger } from '../triggers/delayed';
import { drawCards, moveObject, zoneArray } from './zones';
import { COLORS, COLOR_NAMES } from '../types/mana';
import { setLink } from '../statics/links';

/** The static kind and the action this module runs (model/capabilities.ts adds `static:pregame` and `feature:pregame.beginOnBattlefield`). */
export const PREGAME_STATIC_KINDS: Readonly<Record<string, true>> = { pregame: true };
export const PREGAME_FEATURES: readonly string[] = ['pregame.beginOnBattlefield', 'pregame.reveal.delayed' /* edhd32 */, 'pregame.chooseCommanderColor' /* edhj1 */, 'pregame.mulliganExile' /* edhj337 */, 'pregame.startingPlayer' /* edhj736 */, 'pregame.startingPlayerTie' /* edhj736 */, 'pregame.chooseName' /* edhj736 */, 'pregame.chooseTwoNames' /* edhj736 */];

type Begin = Extract<StaticEffect, { s: 'pregame' }>;

/**
 * edhd32 (CR 103.6b, 603.7a): "You may reveal this card from your opening hand. If you do, at the beginning of [the | your] first upkeep, ..." (the Chancellors,
 * Devourer of Destiny, Sphinx of Foresight). The effects of a printed ability that functions in the hand and names a reveal. Only a reveal whose consequences are
 * delayed triggered abilities waiting for a step (`then`: `delay` steps) is run; any other (a reveal with no consequence is not a card of the model) is left
 * out by the capability walker (`feature:pregame.reveal.delayed` is registered; a reveal with no `then` or another form stays `feature:pregame.reveal`, unregistered: model/cap-walk.ts).
 */
function revealEffects(a: AbilityDef): Begin[] {
  if (a.kind !== 'static' || !(a.zone ?? []).includes('hand')) return [];
  return a.effects.filter((e): e is Begin => e.s === 'pregame' && e.action === 'reveal' && e.optional && e.then !== undefined && e.then.length > 0
    && e.then.every((t) => t.op === 'delay' && (t.when.at === 'step' || (t.when.at === 'event' && e.perOpponent === true))));
}

/** The reveal effects of the card in a player's hand (a card in a hand has its front face's characteristics, CR 712.8a). */
function revealEffectsOf(g: Game, id: ObjectId): Begin[] {
  const o = g.s.objects[id];
  const def = o ? g.s.defs[o.defId] : undefined;
  return (def?.faces[0]?.abilities ?? []).flatMap(revealEffects);
}

/** The "you may begin the game with it on the battlefield" effects of a printed ability that functions in the hand. */
function beginEffects(a: AbilityDef): Begin[] {
  if (a.kind !== 'static' || !(a.zone ?? []).includes('hand')) return [];
  return a.effects.filter((e): e is Begin => e.s === 'pregame' && e.action === 'beginOnBattlefield' && e.optional);
}

/** The cards in a player's hand whose front face has the ability (a card in a hand has its front face's characteristics, CR 712.8a). */
function beginEffectsOf(g: Game, id: ObjectId, player: string): Begin[] {
  const o = g.s.objects[id];
  const def = o ? g.s.defs[o.defId] : undefined;
  // edh-top-1 (CR 103.1, 103.6): "if ... you're not the starting player" is checked when the action is taken; the starting player is the first to act
  return (def?.faces[0]?.abilities ?? []).flatMap(beginEffects).filter((e) => !(e.notStarting && g.s.turn.startingPlayer === player));
}

/** The cards in a player's hand with "any time you could mulligan and this card is in your hand, you may exile all the cards from your hand, then draw that many cards" (a card in a hand has its front face's characteristics, CR 712.8a). */
function mulliganExileCards(g: Game, player: string): ObjectId[] {
  return zoneArray(g, 'hand', player).filter((id) => {
    const o = g.s.objects[id];
    const def = o ? g.s.defs[o.defId] : undefined;
    return (def?.faces[0]?.abilities ?? []).some((a) => a.kind === 'static' && (a.zone ?? []).includes('hand') && a.effects.some((e) => e.s === 'pregame' && e.action === 'mulliganExile' && e.optional));
  });
}

/**
 * edhj337 (CR 103.5 (unverified); Serum Powder): "Any time you could mulligan and this card is in your hand, you may exile all the cards from your hand, then draw that many cards."
 * Offered to a player each time they are asked to keep or take a mulligan (core/mulligans.ts), while a card with the ability is in their hand; the answer "yes" exiles the whole hand (the
 * card itself included) and draws as many cards, and the player is asked again (the new hand may hold another such card). It is not a mulligan: `PlayerState.mulligans` does not change
 * (the exile and draw is a separate action from taking a mulligan).
 */
export function mulliganExileActions(g: Game, player: string): void {
  const p = g.player(player);
  for (let guard = 0; guard < 100; guard++) {
    if (p.hasLost || mulliganExileCards(g, player).length === 0) return;
    const name = g.nameOf(mulliganExileCards(g, player)[0]!);
    const ans = g.choose({ kind: 'yesNo', player, prompt: `Exile all the cards from your hand and draw that many cards (${name})?`, rules: ['CR 103.5'] });
    if (!ans.yes) return;
    const hand = [...zoneArray(g, 'hand', player)];
    for (const id of hand) moveObject(g, id, 'exile', { cause: 'mulligan' });
    g.log(`${p.name} exiles ${hand.length} card${hand.length === 1 ? '' : 's'} from their hand (${name}) and draws that many cards.`, { rules: ['CR 103.5'], level: 'action' });
    drawCards(g, player, hand.length);
  }
}

function candidates(g: Game, player: string): ObjectId[] {
  return zoneArray(g, 'hand', player).filter((id) => beginEffectsOf(g, id, player).length > 0);
}

/** CR 103.6, 103.6a: the opening-hand actions, the starting player first, then each other player in turn order (`GameState.players` is in turn order). */
export function openingHandActions(g: Game, due: () => boolean = () => false): void {
  for (const p of g.s.players) {
    if (due()) return; // M12-2 (review fix 2): the concessions made while the start of the game waited apply at their point (core/start.ts)
    if (p.hasLost) continue;
    revealActions(g, p.id, due); // CR 103.6b (edhd32); a card begun on the battlefield is no longer in the hand, so it is not asked again
    const options = candidates(g, p.id);
    if (options.length === 0) continue;
    // CR 103.6: the "If you do" part of a card (Gemstone Caverns: exile a card from your hand) is said before the choice.
    const costs = new Set(options.flatMap((id) => {
      const n = beginEffectsOf(g, id, p.id)[0]?.exileFromHand;
      return n !== undefined && n > 0 ? [` If you begin with ${g.nameOf(id)}, you then exile ${n === 1 ? 'a card' : `${n} cards`} from your hand.`] : [];
    }));
    const ans = g.choose({
      kind: 'chooseObjects',
      player: p.id,
      prompt: `Begin the game with any of these cards on the battlefield? Choose the ones you want (none to keep them in your hand)${options.length > 1 ? ', in the order they are put there' : ''}.${[...costs].join('')}`,
      options,
      min: 0,
      max: options.length,
      ...(options.length > 1 ? { ordered: true } : {}),
      rules: ['CR 103.6', 'CR 103.6a'],
    });
    for (const id of ans.ids) {
      if (!options.includes(id) || g.s.objects[id]?.zone !== 'hand') continue;
      const name = g.nameOf(id);
      const effect = beginEffectsOf(g, id, p.id)[0]!;
      const now = moveObject(g, id, 'battlefield', { controller: p.id, cause: 'pregame' });
      g.log(`${p.name} begins the game with ${name} on the battlefield.`, { rules: ['CR 103.6a'], level: 'action' });
      if (now === null || g.s.objects[now]?.zone !== 'battlefield') continue; // a replacement kept it elsewhere: "if you do" did not happen
      if (effect.counters) addCounters(g, now, effect.counters.kind, effect.counters.count, p.id);
      if (effect.exileFromHand !== undefined) exileFromHand(g, p.id, effect.exileFromHand, name);
    }
  }
}

/** edh-top-1: "If you do, exile a card from your hand" (CR 103.6, 406.1): the player chooses `count` cards of their hand (fewer if they have fewer). */
function exileFromHand(g: Game, player: string, count: number, source: string): void {
  const hand = zoneArray(g, 'hand', player);
  const n = Math.min(count, hand.length);
  if (n === 0) return;
  const ans = g.choose({
    kind: 'chooseObjects',
    player,
    prompt: `Exile ${n === 1 ? 'a card' : `${n} cards`} from your hand (${source}).`,
    options: hand,
    min: n,
    max: n,
    rules: ['CR 103.6'],
  });
  for (const id of ans.ids) {
    if (!hand.includes(id)) continue;
    const name = g.nameOf(id);
    moveObject(g, id, 'exile', { cause: 'pregame' });
    g.log(`${g.player(player).name} exiles ${name} from their hand.`, { rules: ['CR 103.6'], level: 'action' });
  }
}

/**
 * edhd32 (CR 103.6b, 603.7a, 603.7d): the player may reveal each such card from their opening hand, once each (the card stays revealed until the first turn begins,
 * so the reveal is public). For each card revealed, the delayed triggered abilities of "If you do, ..." are created now, controlled by the player, with the card as
 * their source (CR 603.7d-e); they cannot trigger before the game begins, and fire at the first such step (triggers/delayed.ts: a step trigger fires at the first
 * such step after it was created). "your first upkeep" has `whose: you`, so it waits for that player's own turn.
 */
function revealActions(g: Game, player: string, due: () => boolean): void {
  const options = zoneArray(g, 'hand', player).filter((id) => revealEffectsOf(g, id).length > 0);
  if (options.length === 0 || due()) return;
  const ans = g.choose({
    kind: 'chooseObjects',
    player,
    prompt: `Reveal any of these cards from your opening hand? Choose the ones you want (none to keep them hidden).`,
    options,
    min: 0,
    max: options.length,
    rules: ['CR 103.6', 'CR 103.6b'],
  });
  for (const id of ans.ids) {
    if (!options.includes(id) || g.s.objects[id]?.zone !== 'hand') continue;
    const name = g.nameOf(id);
    g.log(`${g.player(player).name} reveals ${name} from their opening hand.`, { rules: ['CR 103.6b'], level: 'action' });
    const handle = { id, zone: 'hand' as const };
    for (const effect of revealEffectsOf(g, id)) {
      for (const step of effect.then ?? []) {
        if (step.op !== 'delay') continue;
        // edh-j-4 (CR 103.6b, 603.7d): "when each opponent casts their first spell of the game": one delayed trigger for each opponent, firing once, for that opponent's event
        if (step.when.at === 'event') {
          for (const opp of g.s.players) if (opp.id !== player && !opp.hasLost) createDelayedTrigger(g, { source: handle, controller: player, when: step.when, do: step.do, onlyActor: opp.id });
          continue;
        }
        createDelayedTrigger(g, { source: handle, controller: player, when: step.when, do: step.do });
      }
    }
  }
}

/**
 * edhj1 (CR 903.3, 113.6; Clara Oswald, Faceless One, The Prismatic Piper: "If ~ is your commander, choose a color before the game begins. ~ is the chosen color."): before the game
 * begins, in turn order, the owner of each commander card whose definition has a `chooseCommanderColor` pregame ability chooses a color. The choice is kept on the commander record
 * (it belongs to the card, which keeps being the commander in every zone, CR 903.3); a card that is not a commander has no such choice. Nothing is chosen in a game without commanders.
 */
export function commanderColorChoices(g: Game, due: () => boolean = () => false): void {
  for (const p of g.s.players) {
    if (p.hasLost) continue;
    for (const rec of p.commanders ?? []) {
      if (due()) return;
      if (p.hasLost) break; // a player who left while the choice waited makes none (CR 800.4a)
      const faces = g.s.defs[rec.defId]?.faces ?? [];
      const has = faces.some((f) => f.abilities.some((a) => a.kind === 'static' && a.effects.some((e) => e.s === 'pregame' && e.action === 'chooseCommanderColor')));
      if (!has || rec.colorChoice !== undefined) continue;
      const name = g.s.defs[rec.defId]?.name ?? 'your commander';
      const ans = g.choose({
        kind: 'chooseColor',
        player: p.id,
        prompt: `${name} is your commander: choose a color before the game begins.`,
        options: [...COLORS],
        rules: ['CR 903.3', 'CR 113.6'],
      });
      const color = COLORS.find((c) => c === ans.color);
      if (color === undefined) continue;
      rec.colorChoice = color;
      g.log(`${p.name} chooses ${COLOR_NAMES[color]} for ${name}.`, { rules: ['CR 903.3'], level: 'action' });
    }
  }
}

/**
 * edhj736 (CR 702.106, 113.6p; unverified; hidden agenda, double agenda): as the game begins, in turn order, the owner of each conspiracy in the command zone whose definition has a `chooseName` pregame
 * ability chooses a card name (`chooseTwoNames`: two different ones). The names are kept as the object's link `cardName` ("the chosen name", statics/links.ts). The conspiracy is face down
 * (core/create.ts#setUpConspiracies), so the names are secret to its owner (`LinkValue.secret`, core/view.ts#hideSecretLinks) and the log names them to the owner only, until the owner turns it
 * face up and reveals them (core/special/conspiracy.ts).
 */
export function conspiracyNameChoices(g: Game, due: () => boolean = () => false): void {
  for (const p of g.s.players) {
    if (p.hasLost) continue;
    for (const id of [...g.s.zones.command]) {
      if (due()) return;
      const o = g.s.objects[id];
      if (o === undefined || o.controller !== p.id || o.links?.['cardName'] !== undefined) continue;
      const kw = (g.s.defs[o.defId]?.faces[0]?.abilities ?? []).find((a) => a.kind === 'keyword' && (a.keyword === 'hidden agenda' || a.keyword === 'double agenda'));
      if (kw === undefined || kw.kind !== 'keyword') continue;
      const name = g.s.defs[o.defId]?.name ?? 'a conspiracy';
      const wanted = kw.keyword === 'double agenda' ? 2 : 1;
      const names: string[] = [];
      for (let tries = 0; names.length < wanted && tries < wanted + 3; tries++) {
        const ans = g.choose({ kind: 'chooseName', player: p.id, prompt: wanted === 2 ? `${name}: choose ${names.length === 0 ? 'the first' : 'a second, different'} card name.` : `${name}: choose a card name.`, what: 'cardName', rules: ['CR 702.106'] });
        if (ans.name !== '' && !names.includes(ans.name)) names.push(ans.name);
      }
      if (names.length < wanted) continue; // a name was not given twice over: nothing is chosen, the abilities that read the name do nothing
      setLink(o, 'cardName', o.faceDown ? { values: names, secret: [p.id] } : { values: names });
      if (o.faceDown) g.log(`${p.name} secretly chooses ${wanted === 2 ? 'two card names' : 'a card name'} for a face-down conspiracy.`, { rules: ['CR 702.106'], level: 'action', privateText: { players: [p.id], text: `${p.name} secretly chooses ${names.join(' and ')} for ${name}.` } });
      else g.log(`${p.name} chooses ${names.join(' and ')} for ${name}.`, { rules: ['CR 702.106'], level: 'action' });
    }
  }
}
