/**
 * Priority (CR 117): pass, or click a playable card (highlighted on the board, listed here): with one action it does it at once, with several it shows
 * what it can do: play it as a land (CR 305.1), cast it (CR 601), activate one of its abilities (CR 602) or a mana ability (CR 605). Every listed action
 * comes from the engine's `legalActions`, so it is accepted.
 * Pass priority stays first, in the same place, however many cards are listed; sources with nothing but mana abilities (often every untapped land) are
 * one "Mana abilities (N)" entry here, while the board still highlights each of them.
 * An ability activated from the hand (channel, cycling, ninjutsu, CR 602.1, 113.6j) is never done by one click, even when it is the card's only action: a
 * click on a card in hand means "play it", so its menu opens instead, and a card that can't be played right now says why (CR 305.2, 601.3:
 * Otawara, Soaring City clicked after the turn's land drop must not go straight into its channel ability).
 *
 * By-hand tools (docs/design/m8-client.md "the by-hand tools"): the engine lists `manualTrigger` ("it triggered": put a manual
 * triggered ability on the stack by hand, CR 603.2, 603.3) and `manualStatic` (apply a manual static ability by hand, CR 604.1) for the permanents with
 * such text. They are never done by one click: a card clicked on the board with a by-hand tool always opens its menu, where the tools are a group of
 * their own ("By hand"). Sources with nothing but by-hand tools are one "By hand (N)" entry here, like the mana sources, and are marked "by hand" on the
 * board instead of being drawn as playable.
 *
 * Hold priority: the engine passes for a player who can do nothing but pass and use mana abilities, and right after their
 * own spell or ability (Arena). The "Hold priority" toggle next to Pass (shortcut H) makes the game stop for this player at every priority, also right
 * after their own spell or ability (CR 117.3c), until it is turned off or the turn ends (the engine clears it then). It is the engine's
 * `StopSettings.holdPriority`, sent as a `setStops` action, so it works the same in hot-seat, against the computer and online.
 *
 * Resolve all: shown while the stack holds something. It passes now and keeps passing for this player until the stack is empty, the abilities
 * that trigger as the last object resolves included (the engine's `pass` with `resolveAll`), unless another player casts a spell or activates an
 * ability, which asks them again.
 *
 * Shortcuts (CR 733, docs/design/shortcuts.md 6): "Repeat..." is shown when the view lists the player's own settled actions of this turn
 * (`view.repeatable`). It opens a panel with those steps, oldest first: the player picks where the loop starts (the last `view.loop` steps are preselected
 * when the engine noticed a loop, else the last step) and how many times to repeat it, and proposes it (the engine's `shortcut` action). The other players
 * are asked first (the `shortcut` decision, ShortcutPrompt.tsx); the engine then really plays every pass.
 * "Propose a draw by loop" (CR 733.4) is shown while something is on the stack, unless this player already proposed one this turn: it sends `proposeDraw`, the
 * other players accept or decline (the `drawOffer` decision, DrawOfferPrompt.tsx), and the game is a draw when all of them accept.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { activationDenials, castDenial, wayDenials, handActivationDenials, faceChars, poolAtStepEnd, hasType, isByHandKind, landsAllowed, parseManaCost, SHORTCUT_MAX_TIMES, type Action, type GameView, type LegalAction, type ObjectId, type PlayerId, type PlayerState } from '@openmtg/engine';
import { turnFaceUpDenials } from '@openmtg/engine';
import { gameSfx } from '../game/sound';
import { SymbolText } from '../cards';
import { holdNote, passNote, RESOLVE_ALL_NOTE } from './buttonNotes';
import { Chips } from './Chips';
import { useEscape, usePrimary } from './keys';
import { WINDOW_OPEN_TEXT, clearShortcutNote, openWindow, sayShortcut } from '../game/shortcutNote';
import { isPlayer, objectLabel, objectName, playerName } from './names';
import { turnStepHint } from './turnHints';
import { halfHints } from './halfHints';
import { stackItems, stateOfView } from '../board/model';
import { splitSecondDenial } from '@openmtg/engine';
import { castCostChange, castCostSources, commanderTax } from '@openmtg/engine';
import { manaRestrictionWords } from '@openmtg/engine';
import { usePublishSelection } from './selection';
import type { PromptProps } from './types';
import { PromptActions } from './PromptActions';
import { blockedLoyalty, blockedWalkers, loyaltyUsedLine, loyaltyAfterNote } from './loyalty';
import { attackersLine, respondLine, blocksLine } from './respond';
import { loseWarning } from './loseWarning';
import { attackRouteLine, ownAttackLine } from './combatWhy';
import { halfCostText } from './halfCost';
import { revealMenu } from './revealMenu';

/** Legal actions grouped by the card or permanent they are about, in the engine's order. */
export function actionsByObject(legal: readonly LegalAction[]): Map<ObjectId, LegalAction[]> {
  const out = new Map<ObjectId, LegalAction[]>();
  for (const a of legal) {
    if (a.kind === 'pass' || a.object === undefined) continue;
    const list = out.get(a.object) ?? [];
    // CR 113.2c: a permanent can have two instances of one ability (Experiment Kraj with two creatures that have the same ability); they do the same thing, so
    // the menu shows one button. Using it activates the first; the other instance stays offered (its own "once each turn" counts separately, CR 602.5b).
    if (a.kind === 'activate' && list.some((b) => b.kind === 'activate' && b.label === a.label)) continue;
    list.push(a);
    out.set(a.object, list);
  }
  return out;
}

/**
 * The next object to resolve as the priority prompt names it: whose it is, its X, its chosen modes and what it targets (CR 601.2c, 700.2a, 107.3), so a player
 * deciding whether to respond to the other player's spell or ability reads what it does to whom without looking for it on the stack.
 */
export function topOfStackText(view: GameView, top: ObjectId): string {
  const item = stackItems(view).find((i) => i.id === top);
  const name = objectName(view, top);
  if (!item) return name;
  const whose = item.controller === view.viewer ? 'yours' : `${playerName(view, item.controller)}'s`;
  const bits = [`${name} (${whose})`];
  if (item.x !== undefined) bits.push(`X = ${item.x}`);
  if (item.chosenModes) bits.push(`chosen${item.modeChooser !== undefined ? ` by ${item.modeChooser === view.viewer ? 'you' : playerName(view, item.modeChooser)}` : ''}: ${item.chosenModes.map((m) => m.replace(/\.$/, '')).join(' / ')}`); // each mode's own full stop dropped: the line goes on (", targeting ...", ". It resolves ...")
  if (item.targets.length > 0) {
    const named = item.targets.map((t, j) => {
      const label = t === view.viewer ? 'you' : isPlayer(view, t) ? playerName(view, t) : objectLabel(view, t);
      const share = item.amounts?.[j];
      return share !== undefined ? `${label} (${share})` : label;
    });
    bits.push(`targeting ${named.join(', ')}`);
  }
  return bits.join(', ');
}

/**
 * What waits under the top of the stack (CR 405.5: the newest object resolves first): the next object, named as the top is, and how many more lie below.
 * A trigger on top (prowess) hides the spell under it from the question, and that spell is what a counterspell would aim at. Null with one object or none.
 */
export function underTopText(view: GameView): string | null {
  const items = stackItems(view);
  if (items.length < 2) return null;
  const more = items.length - 2;
  return `Under it: ${topOfStackText(view, items[1]!.id)}${more > 0 ? `, and ${more} more below` : ''}.`;
}

/** Why nothing but mana abilities and special actions can be used now: a spell with split second on the stack (CR 702.61a); null when there is none. */
export function splitSecondText(view: GameView): string | null {
  try {
    return splitSecondDenial(stateOfView(view))?.message ?? null;
  } catch {
    return null;
  }
}

/**
 * What "Resolve all" does, said beside it while two or more objects wait (`shouldAutoPass`): Pass lets only the top one resolve, Resolve all keeps
 * passing for this player through the whole stack, and stops when another player casts a spell or activates an ability. Null with one object or none.
 */
export function resolveAllText(view: GameView): string | null {
  const n = view.zones.stack.length;
  return n < 2 ? null : `Resolve all: you keep passing until all ${n} on the stack have resolved, unless another player casts a spell or activates an ability.`;
}

/** The `setStops` action that turns this player's hold-priority toggle on or off (the other stop settings unchanged). */
export function holdPriorityAction(me: PlayerState, on: boolean): Action {
  return { type: 'setStops', player: me.id, stops: { ...me.stops, holdPriority: on } };
}

/**
 * The hold-priority and Resolve all buttons explained on screen (the app shows no hover text): while holding, what it does and until when; with something
 * on the stack, what Resolve all does and what ends it. Null when neither applies.
 */
export function passButtonsLine(holding: boolean, stackHasSomething: boolean, view?: GameView): string | null {
  if (holding) return 'Holding priority: the game stops for you at every step until this turn ends, also right after your own spells. Press H to stop holding.';
  const counted = view ? resolveAllText(view) : null; // two or more objects: how many resolve
  if (counted !== null) return counted;
  if (stackHasSomething) return 'Resolve all: passes for you until the stack is empty. You are asked again if another player casts a spell or activates an ability.';
  return null;
}

/**
 * What Pass priority does right now, in plain words, for a player who does not know the term: shown only while the stack is empty (with something on the
 * stack the "Top of the stack ... resolves when all players pass" line says it). In the player's own first main phase, passing is how combat is reached
 * (CR 500.1, 506.1); in the second main phase it moves the turn to its end (CR 512.1).
 */
export function passMeaningLine(view: GameView, player: PlayerId): string | null {
  if (view.zones.stack.length > 0) return null;
  const mine = view.turn.activePlayer === player;
  if (mine && view.turn.step === 'main1') return 'Pass priority when you are done here: the game moves on to combat, where you choose your attackers, then to your second main phase.';
  if (mine && view.turn.step === 'main2') return 'Pass priority when you are done: your turn moves on to its end, then the next player takes a turn.';
  return 'Pass priority: you do nothing now and the game goes on.';
}

/** How to play a card, for a first game: a highlighted card on the table or in the hand is clicked, or its name in the list below. */
export const PLAY_CARD_HINT = 'To play a card or use one, click it where it is highlighted, or click its name below.';

/** H toggles hold priority: not while typing, not with a modifier (Ctrl+H and the like belong to the browser), not on a key repeat. */
function useHoldKey(toggle: () => void): void {
  const latest = useRef(toggle);
  latest.current = toggle;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'h' && e.key !== 'H') || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      e.preventDefault();
      latest.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** The hold-priority toggle: on, the game stops for this player at every priority until the end of the turn (CR 117.3c). */
function HoldPriority({ me, act, busy }: { me: PlayerState; act: (a: Action) => void; busy: boolean }) {
  const holding = me.stops.holdPriority === true;
  const full = me.stops.fullControl;
  const toggle = () => {
    if (!busy && !full) act(holdPriorityAction(me, !holding));
  };
  // H that can't act says why under the game bar (the button click keeps its own greyed-out look).
  const holdKey = () => {
    if (openWindow()) return sayShortcut('H', WINDOW_OPEN_TEXT);
    if (full) return sayShortcut('H', 'full control is on, so the game already stops for you at every chance to act.');
    if (busy) return sayShortcut('H', 'the game is still answering your last action. Press it again in a moment.');
    clearShortcutNote();
    toggle();
  };
  useHoldKey(holdKey);
  return (
    <button
      type="button"
      className={`hold-toggle${holding ? ' is-on' : ''}`}
      aria-pressed={holding || full}
      disabled={busy || full}
      onClick={toggle}
      aria-keyshortcuts="H"
      title={
        full
          ? 'Full control is on: the game already stops at every priority'
          : 'H: stop at every priority until the end of this turn, also right after your own spells and abilities'
      }
    >
      {holding ? 'Holding priority' : 'Hold priority'}
      <span className="button-note" aria-hidden="true">{holdNote(holding)}</span>
    </button>
  );
}

/**
 * Special actions about no object (the companion's "pay {3}: put it into your hand", CR 116.2g, 702.139a: the card is outside the game, CR 400.11, so
 * there is nothing on the board to click). Each is a button of its own in the action bar, with its rule in the tooltip.
 */
export const objectlessSpecials = (legal: readonly LegalAction[]): LegalAction[] => legal.filter((a) => a.kind === 'special' && a.object === undefined);

/** The visible line under the action bar for an objectless special action: what its button does, in short. */
export const objectlessSpecialNote = (a: LegalAction): string =>
  a.action.type === 'special' && a.action.kind === 'lifeForColorless'
    ? `${a.label}: pay the life and get {C} at once. It doesn't use the stack, so nobody can respond; usable any time you have priority this turn.`
    : a.action.type === 'special' && a.action.kind === 'playOutside'
    ? `${a.label}: play a card you own from outside the game (your sideboard). A land counts as your land drop; any other card is cast as usual and can be responded to. This uses the effect for this turn, for your graveyard too.`
    : `${a.label}: a special action that doesn't use the stack, so nobody can respond. Once per game, in a main phase of your turn with an empty stack.`;

/** Is this a special action of the given kind (foretell CR 116.2h, suspend CR 116.2f, turning face up CR 116.2b)? */
const isSpecialKind = (a: LegalAction, kind: string): boolean => a.action.type === 'special' && a.action.kind === kind;

/** Is this special action plotting a card (CR 116.2k, 702.170a)? */
const isPlot = (a: LegalAction): boolean => a.action.type === 'special' && a.action.kind === 'plot';

/**
 * M6-11 (m6 design 3.4, D8): what the player should know before turning a face-down permanent face up. It is a special action (CR 116.2b): it doesn't use
 * the stack, so nobody can respond to it, and the player may take it any time they have priority. Each way it can be done (its morph, megamorph or disguise
 * cost, or the mana cost of a manifested or cloaked creature card, CR 701.40b, 701.58b) is its own button, so the player chooses how; a cost with X asks
 * for X next (CR 702.37f, 107.3a). A click on the permanent never does it at once: it always opens this menu (the choice is the point).
 * Plotting a card from the hand (CR 116.2k, 702.170a) is the other special action of this menu; it gets its own hint.
 */
export function specialHint(special: readonly LegalAction[]): string {
  if (special.length > 0 && special.every(isPlot)) {
    return "Plotting is a special action: you pay the plot cost and exile the card without using the stack, so nobody can respond. On a later turn you may cast it from exile without paying its mana cost, during your main phase while the stack is empty.";
  }
  if (special.length > 0 && special.every((a) => isSpecialKind(a, 'foretell'))) {
    return "Foretelling is a special action: you pay {2} and exile the card face down without using the stack, so nobody can respond; only during your own turn. On a later turn you may cast it from exile for its foretell cost.";
  }
  if (special.length > 0 && special.every((a) => isSpecialKind(a, 'suspend'))) {
    return "Suspending is a special action: you pay the suspend cost and exile the card with time counters on it, without using the stack, so nobody can respond. A counter comes off at the start of each of your upkeeps; when the last one is removed you may cast it without paying its mana cost.";
  }
  if (special.length > 0 && !special.some((a) => isSpecialKind(a, 'turnFaceUp'))) return "A special action: it doesn't use the stack, so nobody can respond.";
  const x = special.some((a) => /\{X\}/.test(a.label));
  const ways = special.length > 1 ? ` Choose how: it can be turned face up in ${special.length} ways.` : '';
  return `Turning a face-down permanent face up is a special action: it doesn't use the stack, so nobody can respond.${ways}${x ? ' You choose X next.' : ''}`;
}

/**
 * Why a land card in `player`'s hand isn't offered as a land play right now (CR 305.1, 305.2), or null when it is, or it isn't a land card (a modal
 * double-faced card counts if either face is a land, CR 712.12). Read from the view: the turn, the step, the stack and the lands played this turn.
 */
export function landPlayHint(view: GameView, player: PlayerId, id: ObjectId, actions: readonly LegalAction[]): string | null {
  const o = view.objects[id];
  const def = o && view.defs[o.defId];
  if (!o || !def || o.zone !== 'hand' || actions.some((a) => a.kind === 'playLand')) return null;
  const faces = def.layout === 'modal_dfc' ? def.faces.map((_, i) => i) : [0];
  if (!faces.some((i) => hasType(faceChars(def, i), 'Land'))) return null;
  const allowed = landsAllowed(stateOfView(view), player);
  const why =
    view.turn.activePlayer !== player ? 'lands are played only during your own turn'
    : (view.turn.step !== 'main1' && view.turn.step !== 'main2') || view.zones.stack.length > 0 ? 'lands are played only in your main phase while the stack is empty'
    : landsUsedUp(view, player) ? (allowed > 1 ? `you have already played ${allowed} lands this turn, all your land plays` : 'you have already played a land this turn')
    : 'something stops it';
  return `You can't play it as a land right now: ${why}.`;
}

/**
 * Why a nonland card in `player`'s own hand isn't offered right now (CR 601.3, 117.1a, 601.2h: not their turn or main phase, the mana can't be paid, no legal
 * target), from the engine's own check; null when an action is offered for it, it isn't in the hand, or it is a land card (`landPlayHint` covers those).
 */
export function castHint(view: GameView, player: PlayerId, id: ObjectId, actions: readonly LegalAction[]): string | null {
  const o = view.objects[id];
  const def = o && view.defs[o.defId];
  const home = o !== undefined && o.zone === 'command' && ownCommanderAt(view, player, id);
  const top = o !== undefined && o.zone === 'library' && view.zones.library[player]?.[0] === id; // Future Sight, Bolas's Citadel: the top card of the library (CR 401.5, 601.3)
  if (!o || !def || (o.zone !== 'hand' && !home && !top) || o.owner !== player || actions.length > 0) return null;
  if (def.faces.some((_, i) => (i === 0 || def.layout === 'modal_dfc') && hasType(faceChars(def, i), 'Land'))) return null;
  const state = stateOfView(view);
  const d = castDenial(state, player, id);
  if (top && (d === null || d.rules.includes('CR 601.3e') || d.rules.includes('CR 400.2') || /^You can only cast cards from your hand unless/.test(d.message))) return null; // no effect lets it be cast from there
  // CR 709.3, 715.3: a split card or an adventurer card is cast as one of its halves: each half says why it can't be cast
  if ((def.layout === 'split' || def.layout === 'adventure') && def.faces.length === 2) {
    const lines = def.faces.map((f, i) => {
      const hd = castDenial(state, player, id, i);
      if (!hd) return null;
      const msg = hd.message.replace(/\.$/, '');
      return `${msg.startsWith(f.name) ? msg : `${f.name}: ${msg}`}.`;
    }).filter((x): x is string => x !== null);
    if (lines.length === 2 && lines[0] !== lines[1]) return `You can't cast it right now. ${lines.join(' ')}`;
  }
  const tax = home && d !== null && d.rules.includes('CR 601.2h') ? commanderTax(state, o.cardId) : 0;
  const taxNote = tax > 0 ? ` That total includes {${tax}} commander tax.` : '';
  const afford = o.zone === 'hand' && d !== null ? cantAffordNote(view, player, def.faces[0]?.name ?? def.name, d) : '';
  const raised = o.zone === 'hand' && d !== null && d.rules.includes('CR 601.2h') ? raisedNote(state, player, id) : '';
  return d ? `You can't cast it right now: ${d.message.replace(/\.$/, '')}${afford}.${taxNote}${raised}` : "You can't cast it right now.";
}

/** " That is {N} more than its mana cost because of <permanents>." when other permanents' cost changes raise casting this card now; "" otherwise. */
function raisedNote(state: ReturnType<typeof stateOfView>, player: PlayerId, id: ObjectId): string {
  const n = castCostChange(state, player, id);
  const by = n > 0 ? castCostSources(state, player, id) : [];
  return by.length > 0 ? ` That is {${n}} more than its mana cost because of ${by.join(', ')}.` : '';
}

/**
 * Plain mana-count and land-drop note for a card in hand whose mana cost can't be paid right now ("Hill Giant costs 4 mana; you have 1 untapped land",
 * or "(play a land first)" when a land can still be played from hand right now). Omitted when a color/source shortfall sentence is already present and
 * no land play is waiting.
 */
function cantAffordNote(view: GameView, player: PlayerId, cardName: string, d: { message: string; rules: readonly string[] }): string {
  if (!d.rules.includes('CR 601.2h')) return '';
  const m = /^You can't pay ((?:\{[^}]+\})+) with the mana you can produce\.(.*)$/.exec(d.message);
  if (!m) return '';
  const symbols = parseManaCost(m[1]!);
  if (!symbols) return '';
  const needed = symbols.reduce((n, s) => n + (s.kind === 'generic' ? s.amount : s.kind === 'variable' ? 0 : 1), 0);
  if (needed <= 0) return '';
  const state = stateOfView(view);
  const me = view.players.find((p) => p.id === player);
  const hasLandInHand = (view.zones.hand[player] ?? []).some((hid) => {
    const ho = view.objects[hid];
    const hdef = ho ? view.defs[ho.defId] : undefined;
    return hdef !== undefined && hdef.faces.some((_, fi) => (fi === 0 || hdef.layout === 'modal_dfc') && hasType(faceChars(hdef, fi), 'Land'));
  });
  const canPlayLandNow =
    hasLandInHand &&
    view.turn.activePlayer === player &&
    (view.turn.step === 'main1' || view.turn.step === 'main2') &&
    view.zones.stack.length === 0 &&
    (me?.landsPlayedThisTurn ?? 0) < landsAllowed(state, player);
  if (m[2]!.trim() !== '' && !canPlayLandNow) return '';
  const untappedLands = view.zones.battlefield.filter((bid) => {
    const bo = view.objects[bid];
    const bdef = bo ? view.defs[bo.defId] : undefined;
    return bo?.controller === player && !bo.tapped && bdef !== undefined && hasType(faceChars(bdef, bo.face ?? 0), 'Land');
  }).length;
  const haveWords = `${untappedLands} untapped land${untappedLands === 1 ? '' : 's'}`;
  return `. ${cardName} costs ${needed} mana; you have ${haveWords}${canPlayLandNow ? ' (play a land first)' : ''}`;
}

/**
 * Why the activated abilities of `player`'s own permanent `id` can't be activated now, one line each (CR 602.2, 602.5, 302.6, 601.2h: summoning sickness, an
 * "only once each turn" limit used, sorcery timing, a cost that can't be paid, an effect that stops it such as Null Rod), from the engine's own check. The mana
 * abilities of a land are left out (a tapped land says nothing new). Empty when nothing is denied.
 */
export function abilityHints(view: GameView, player: PlayerId, id: ObjectId): string[] {
  const o = view.objects[id];
  if (!o || o.zone !== 'battlefield' || o.controller !== player || view.viewer !== player) return [];
  const def = view.defs[o.defId];
  const land = def !== undefined && hasType(faceChars(def, o.face ?? 0), 'Land');
  return activationDenials(stateOfView(view), player, id)
    .filter((a) => !(a.isMana && land))
    .map((a) => `"${a.text}" can't be used right now: ${a.message.replace(/\.$/, '')}.`)
    // a face-down permanent: each way of turning it face up that isn't offered (its cost can't be paid; an effect forbids it)
    .concat(turnFaceUpDenials(stateOfView(view), player, id).map((t) => `"${t.label}" can't be done right now: ${t.message.replace(/\.$/, '')}.`));
}

/**
 * A card in `player`'s own hand whose menu opens: why it can't be cast now when only its other options are offered (cycling, foretell, suspend),
 * and why each ability that works from the hand (cycling, landcycling, channel, ninjutsu) can't be used now. `castLine` false
 * leaves the cast out (`castHint` already says it). Empty for any other object.
 */
export function handHints(view: GameView, player: PlayerId, id: ObjectId, actions: readonly LegalAction[], castLine = true): string[] {
  const o = view.objects[id];
  if (!o || o.zone !== 'hand' || o.owner !== player || view.viewer !== player) return [];
  const out: string[] = [];
  const def = view.defs[o.defId];
  const land = def !== undefined && def.faces.some((_, i) => (i === 0 || def.layout === 'modal_dfc') && hasType(faceChars(def, i), 'Land'));
  if (castLine && !land && !actions.some((a) => a.action.type === 'cast')) {
    const d = castDenial(stateOfView(view), player, id);
    const afford = d && def ? cantAffordNote(view, player, def.faces[0]?.name ?? def.name, d) : '';
    if (d) out.push(`You can't cast it right now: ${d.message.replace(/\.$/, '')}${afford}.`);
  }
  // each way the card prints to cast it for an alternative cost (evoke, Fireblast's Mountains, surge) that isn't offered now, with the reason
  const normal = !land && !actions.some((a) => a.action.type === 'cast') ? castDenial(stateOfView(view), player, id)?.message : undefined; // already said by the cast line or `castHint`
  const offeredWays = new Set(actions.flatMap((a) => (a.action.type === 'cast' && a.action.method !== undefined ? [a.action.method] : [])));
  for (const w of wayDenials(stateOfView(view), player, id)) {
    if (offeredWays.has(w.method) || w.message === normal) continue;
    out.push(`Casting it with ${w.name} isn't possible right now: ${w.message.replace(/\.$/, '')}.`);
  }
  for (const a of handActivationDenials(stateOfView(view), player, id)) out.push(`"${a.text}" can't be used right now: ${a.message.replace(/\.$/, '')}.`);
  return out;
}

/** `player`'s own permanents that no action is offered for but that have an activated ability `abilityHints` explains: a click on one only says why. */
export function unusablePermanents(view: GameView, player: PlayerId, offered: ReadonlySet<ObjectId>): ObjectId[] {
  if (view.viewer !== player) return [];
  return view.zones.battlefield.filter((id) => !offered.has(id) && view.objects[id]?.controller === player && abilityHints(view, player, id).length > 0);
}

/** Every land play of this turn is used (CR 305.2). */
function landsUsedUp(view: GameView, player: PlayerId): boolean {
  const used = view.players.find((p) => p.id === player)?.landsPlayedThisTurn ?? 0;
  return used > 0 && used >= landsAllowed(stateOfView(view), player);
}

/**
 * The land cards in `player`'s own hand that a click only explains (CR 305.1, 305.2): no action is offered for them and `landPlayHint` says why.
 */
export function unplayableLands(view: GameView, player: PlayerId, offered: ReadonlySet<ObjectId>): ObjectId[] {
  if (view.viewer !== player) return [];
  return (view.zones.hand[player] ?? []).filter((id) => !offered.has(id) && landPlayHint(view, player, id, []) !== null);
}

/** `id` is one of `player`'s own commanders, in the command zone (CR 903.3, 903.8). */
function ownCommanderAt(view: GameView, player: PlayerId, id: ObjectId): boolean {
  const o = view.objects[id];
  return o !== undefined && o.zone === 'command' && o.owner === player && (view.players.find((p) => p.id === player)?.commanders ?? []).some((c) => c.card === o.cardId);
}

/** `player`'s own commanders in the command zone that no action is offered for: a click on one only says why it can't be cast now (`castHint`, CR 903.8). */
export function unplayableCommanders(view: GameView, player: PlayerId, offered: ReadonlySet<ObjectId>): ObjectId[] {
  if (view.viewer !== player) return [];
  return view.zones.command.filter((id) => !offered.has(id) && ownCommanderAt(view, player, id) && view.defs[view.objects[id]!.defId] !== undefined);
}

/** The top card of `player`'s own library when an effect lets them cast it from there (Future Sight) but it can't be cast now: a click only says why (`castHint`). */
export function unplayableTop(view: GameView, player: PlayerId, offered: ReadonlySet<ObjectId>): ObjectId[] {
  const top = view.viewer === player ? view.zones.library[player]?.[0] : undefined;
  return top !== undefined && !offered.has(top) && castHint(view, player, top, []) !== null ? [top] : [];
}

/** Every card in `player`'s own hand that no action is offered for: a click on it only explains why (`landPlayHint`, `castHint`). */
export function unplayableHand(view: GameView, player: PlayerId, offered: ReadonlySet<ObjectId>): ObjectId[] {
  if (view.viewer !== player) return [];
  return (view.zones.hand[player] ?? []).filter((id) => !offered.has(id) && view.objects[id] !== undefined && view.defs[view.objects[id]!.defId] !== undefined);
}

/**
 * The land plays of the player's own main phase (CR 305.2): how many of this turn's are used, when more than one is allowed (Azusa, Exploration) or when
 * none is left while a land card is in the hand (the reason a land there can't be played). Null otherwise.
 */
export function landPlaysLine(view: GameView, player: PlayerId): string | null {
  if (view.turn.activePlayer !== player || (view.turn.step !== 'main1' && view.turn.step !== 'main2')) return null;
  const me = view.players.find((p) => p.id === player);
  if (!me) return null;
  const used = me.landsPlayedThisTurn ?? 0;
  const allowed = landsAllowed(stateOfView(view), player);
  if (allowed === Infinity) return `Land plays this turn: ${used} played, any number allowed.`;
  const landInHand = (view.zones.hand[player] ?? []).some((id) => {
    const o = view.objects[id];
    const def = o && view.defs[o.defId];
    return def !== undefined && def.faces.some((_, i) => (i === 0 || def.layout === 'modal_dfc') && hasType(faceChars(def, i), 'Land'));
  });
  if (allowed <= 1 && !(used >= allowed && landInHand)) return null;
  const left = Math.max(0, allowed - used);
  return `Land plays this turn: ${used} of ${allowed} used${left === 0 ? ': no other land can be played this turn' : `, ${left} left`}.`;
}

/** Mana units as symbols; a run of five or more of one type is counted ("{G}×42"), so a loop's endless mana stays one short line. */
function manaUnitsText(units: readonly { type: string }[]): string {
  let out = '';
  for (let i = 0; i < units.length; ) {
    let j = i;
    while (j < units.length && units[j]!.type === units[i]!.type) j++;
    out += j - i >= 5 ? `{${units[i]!.type}}×${j - i}` : `{${units[i]!.type}}`.repeat(j - i);
    i = j;
  }
  return out;
}

/**
 * CR 106.4, 500.5: the player's unspent mana, said as they hold priority, and what happens to it as this step ends: emptied, kept (Upwelling, "until end of
 * turn"), or turned into another type (Kruphix). With an object on the stack a pass resolves it and the step goes on, so the line only names the mana.
 */
export function floatingManaLine(view: GameView, player: PlayerId): string | null {
  const s = stateOfView(view);
  const pool = s.players.find((p) => p.id === player)?.manaPool ?? [];
  if (pool.length === 0) return null;
  const text = manaUnitsText;
  // CR 106.6: restricted mana says what it can be spent on, in the words of the card that made it
  const limits = [...new Set(pool.map((u) => manaRestrictionWords(s, u)).filter((w): w is string => w !== undefined))];
  const head = `Unspent mana: ${text(pool)}.${limits.length > 0 ? ` ${text(pool.filter((u) => u.restriction))}: ${limits.join(' ')}` : ''}`;
  const { stays, lost, becomes, burn } = poolAtStepEnd(s, player, s.turn.step);
  if (lost.length === 0) return `${head} It stays as this step ends.`;
  const fate = becomes.length > 0 ? `becomes {${becomes.join('} or {')}} instead of emptying` : `empties${burn ? `, and you lose ${lost.length} life` : ''}`;
  const part = stays.length === 0 ? `It ${fate} when this step ends` : `${text(lost)} ${fate} when this step ends; ${text(stays)} stays`;
  return `${head} ${part}.`;
}

/** A step label of a pass ("Pass priority", "Resolve all"; engine core/shortcut.ts#shortcutStepLabel). */
const PASS_STEP = /^(Pass priority|Resolve all)$/;

/**
 * Shortcuts (design 6): the number of the player's last steps preselected as the loop: the loop the engine noticed (`view.loop`), else from the player's
 * last step that is not a pass (an activation and the passes that resolved it), else the last step. A pass alone repeated would only pass the turn away.
 */
export function defaultLoopSteps(view: Pick<GameView, 'repeatable' | 'loop'>): number {
  const steps = view.repeatable ?? [];
  const n = steps.length;
  if (view.loop !== undefined) return Math.max(1, Math.min(n, view.loop));
  let last = n - 1;
  while (last > 0 && PASS_STEP.test(steps[last]!)) last--;
  return Math.max(1, n - last);
}

/** Shortcuts (design 6): how many times a proposal repeats by default: 100 for a loop the engine noticed, else 10. */
export const defaultShortcutTimes = (view: Pick<GameView, 'loop'>): number => (view.loop !== undefined ? 100 : 10);

/**
 * Shortcuts (CR 733.2a): the panel of "Repeat...": the player's steps of this turn, oldest first, a choice of where the loop starts (its last `steps` steps),
 * the number of times, and "Propose", which sends the `shortcut` action. Only whole numbers from 1 to `SHORTCUT_MAX_TIMES` are sent.
 */
function RepeatPanel({ player, repeatable, initialSteps, initialTimes, act, busy }: {
  player: PlayerId;
  repeatable: readonly string[];
  initialSteps: number;
  initialTimes: number;
  act: (a: Action) => void;
  busy: boolean;
}) {
  const n = repeatable.length;
  const [steps, setSteps] = useState(initialSteps);
  const [times, setTimes] = useState(initialTimes);
  const ok = Number.isInteger(times) && times >= 1 && times <= SHORTCUT_MAX_TIMES && steps >= 1 && steps <= n;
  const first = n - steps; // the index of the loop's first step
  const propose = () => {
    if (ok) act({ type: 'shortcut', player, steps, times });
  };
  return (
    <div className="prompt-menu prompt-repeat" role="group" aria-label="Repeat your steps">
      <p className="prompt-hint">Your steps this turn. Choose the step the loop starts from: it repeats from there to your last step.</p>
      <ol className="prompt-list" aria-label="Your steps this turn">
        {repeatable.map((label, i) => (
          <li key={i} className={i < first ? 'prompt-repeat-out' : undefined}>
            <label className="prompt-option">
              <input type="radio" name="shortcut-from" checked={i === first} disabled={busy} onChange={() => setSteps(n - i)} aria-label={`Repeat from step ${i + 1}: ${label}`} />
              <span className="prompt-order-pos">{i + 1}.</span>
              <span>{label}</span>
            </label>
          </li>
        ))}
      </ol>
      <label className="prompt-number">
        Times
        <input
          type="number"
          aria-label="Times"
          min={1}
          max={SHORTCUT_MAX_TIMES}
          step={1}
          value={Number.isNaN(times) ? '' : times}
          disabled={busy}
          onChange={(e) => setTimes(e.target.value === '' ? NaN : Number(e.target.value))}
        />
        <span className="prompt-hint">1 to {SHORTCUT_MAX_TIMES}</span>
      </label>
      <p className="prompt-hint">
        The other players are asked first; they can let it run or stop it at a pass. The game really plays every pass and stops when a step no longer goes the
        same way.
      </p>
      <button type="button" className="button-primary" disabled={busy || !ok} onClick={propose} title={ok ? `Repeat the last ${steps} step${steps === 1 ? '' : 's'} ${times} time${times === 1 ? '' : 's'}` : undefined}>
        Propose
      </button>
    </div>
  );
}

/**
 * An ability whose cost discards cards (Lion's Eye Diamond: "{T}, Sacrifice Lion's Eye Diamond, Discard your hand: Add three mana of any one color."). A click on
 * its card opens its list of actions instead of doing it at once: a mana ability's costs are paid as it is activated and it can't be cancelled (CR 605.3b, 602.2),
 * so one stray click would throw the hand away. The label is "Name: cost: effect".
 */
export function discardsToActivate(a: LegalAction): boolean {
  if (a.kind !== 'activate') return false;
  const text = a.label.slice(a.label.indexOf(': ') + 2);
  const cost = text.includes(':') ? text.slice(0, text.indexOf(':')) : '';
  return /\bdiscard\b/i.test(cost);
}

/**
 * A mana ability whose cost sacrifices another permanent (Ashnod's Altar: "Sacrifice a creature: Add {C}{C}."). A click on its card opens its list of actions
 * instead of doing it at once: with one creature the sacrifice is not even asked, and a mana ability can't be cancelled (CR 605.3b, 602.2), so one stray click
 * would sacrifice it. A permanent that sacrifices only itself (a Treasure) is still used by one click. The label is "Name: cost: effect".
 */
export function sacrificesOtherToActivate(a: LegalAction): boolean {
  if (a.kind !== 'activate') return false;
  const text = a.label.slice(a.label.indexOf(': ') + 2);
  const cost = text.includes(':') ? text.slice(0, text.indexOf(':')) : '';
  return /\bsacrifice (an?|another|one|two|three|four|five|\d+|x|any number of)\b/i.test(cost);
}

export function PriorityPrompt({ d, view, legal, act, busy }: PromptProps<'priority'>) {
  const [open, setOpen] = useState<ObjectId | null>(null);
  const [showMana, setShowMana] = useState(false);
  const [showByHand, setShowByHand] = useState(false);
  const [showRepeat, setShowRepeat] = useState(false);
  const repeatable = view.viewer === d.player ? (view.repeatable ?? []) : [];
  // CR 733.4: a draw by loop is proposed while something is on the stack (a loop of triggers or spells), once a turn, by the player themselves (core/draw-offer.ts)
  const mayProposeDraw = view.viewer === d.player && view.zones.stack.length > 0 && view.players.find((p) => p.id === d.player)?.turnStats.drawOffered !== true;
  const byObject = actionsByObject(legal);
  const playable = [...byObject.keys()];
  const manaOnly = playable.filter((id) => byObject.get(id)!.every((a) => a.isMana));
  const byHandOnly = playable.filter((id) => byObject.get(id)!.every((a) => isByHandKind(a.kind)));
  const cards = playable.filter((id) => !manaOnly.includes(id) && !byHandOnly.includes(id));
  const passAction = legal.find((a) => a.kind === 'pass')?.action ?? { type: 'pass' as const, player: d.player };
  // Passing (the button or Space) is heard as "acknowledged, moving on" (priority.pass), not as a generic confirm.
  const pass = () => {
    gameSfx('priority.pass');
    act(passAction);
  };
  const resolveAll = () => {
    gameSfx('priority.pass');
    act({ type: 'pass', player: d.player, resolveAll: true });
  };
  const click = (id: string) => setOpen((o) => (o === id ? null : id));
  // CR 704.5a, 704.5b: an action that would make the player lose (drawing more cards than the library holds, paying or losing their last life) asks once first
  const [risky, setRisky] = useState<{ action: Action; text: string } | null>(null);
  useEffect(() => setRisky(null), [legal]);
  const doAction = (a: Action) => {
    const text = risky?.action === a ? null : loseWarning(view, d.player, a);
    if (text !== null) {
      setRisky({ action: a, text });
      return;
    }
    setRisky(null);
    act(a);
  };
  // A card's actions sit after all the chips: opened by keyboard, the focus goes to its first action; closed from there, back to its chip.
  const menuRef = useRef<HTMLDivElement>(null);
  const focusMenu = useRef(false);
  const chipClick = (id: string, byKeyboard: boolean) => {
    focusMenu.current = byKeyboard && open !== id;
    click(id);
  };
  const closeMenu = () => {
    const menu = menuRef.current;
    const chip = open !== null && menu?.contains(document.activeElement) ? menu.parentElement?.querySelector<HTMLElement>(`.prompt-chip[data-id="${open}"]`) : null;
    setOpen(null);
    chip?.focus();
  };
  useEffect(() => {
    if (open !== null && menuRef.current !== null) revealMenu(menuRef.current);
    if (!focusMenu.current) return;
    focusMenu.current = false;
    menuRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }, [open]);
  // Like Arena: a card clicked on the board with one thing to do does it at once (play the land, cast the spell, tap the land for mana;
  // casting can still be cancelled while targets and costs are chosen, CR 734.1); with several, its list of actions opens here. The chips below keep
  // the explicit list for the keyboard. A by-hand tool is never done by one click (the player reads the text first): its card always opens the menu. Nor
  // is an ability of a card in the hand (Otawara's channel once the land drop is used): the click meant to play the card.
  const inHand = (id: string) => view.objects[id]?.zone === 'hand';
  const handExplainable = unplayableHand(view, d.player, new Set(playable));
  const boardExplainable = useMemo(() => unusablePermanents(view, d.player, new Set(byObject.keys())), [view, d.player, legal]);
  const commandExplainable = unplayableCommanders(view, d.player, new Set(playable)); // CR 903.8: the player's own commander in the command zone that can't be cast now
  const topExplainable = unplayableTop(view, d.player, new Set(playable)); // CR 401.5, 601.3: the top card of the library an effect lets them cast, when it can't be cast now
  const explainable = [...new Set([...handExplainable, ...boardExplainable, ...commandExplainable, ...topExplainable, ...blockedWalkers(view, d.player, new Set(playable))])]; // CR 606.3, 606.4: a planeswalker with no loyalty ability usable now opens its greyed list
  const boardClick = (id: string) => {
    const list = byObject.get(id) ?? [];
    if (list.length === 1 && !isByHandKind(list[0]!.kind) && list[0]!.kind !== 'special' && !(list[0]!.kind === 'activate' && inHand(id))
      && halfHints(view, d.player, id, list).length === 0 && !discardsToActivate(list[0]!) && !sacrificesOtherToActivate(list[0]!)) { // a split or adventurer card with one half not offered opens its menu, which says why (CR 709.3, 715.3)
      setOpen(null);
      doAction(list[0]!.action);
      return;
    }
    // The table makes no generic click sound (GameBoard): opening the card's list of actions is heard here.
    gameSfx('ui.select');
    click(id);
  };
  const marks: Record<string, string> = { ...Object.fromEntries(manaOnly.map((id) => [id, 'mana'])), ...Object.fromEntries(byHandOnly.map((id) => [id, 'by hand'])) };
  usePrimary(pass);
  useEscape(() => {
    if (open === null) return false;
    closeMenu();
    return true;
  });
  usePublishSelection({ selectable: playable, selected: open !== null && byObject.has(open) ? [open] : [], marks, click: boardClick, explainable }); // a card clicked only for its reason is not drawn as chosen
  const actions = open !== null ? byObject.get(open) : undefined;
  const regular = actions?.filter((a) => !isByHandKind(a.kind) && a.kind !== 'special') ?? [];
  const special = actions?.filter((a) => a.kind === 'special') ?? [];
  const byHand = actions?.filter((a) => isByHandKind(a.kind)) ?? [];
  // a card in the hand that can't be played now: its click opens no menu, only the reason (CR 305.1, 305.2 for a land; CR 601.3, 117.1a, 601.2h for a spell)
  const landHint = open !== null && (actions !== undefined || explainable.includes(open)) ? landPlayHint(view, d.player, open, actions ?? []) ?? (actions === undefined ? castHint(view, d.player, open, []) : null) : null;
  const landLine = landPlaysLine(view, d.player);
  const manaLine = d.player === view.viewer ? floatingManaLine(view, d.player) : null;
  // a permanent of the player's own: why each of its activated abilities that isn't offered can't be used now (CR 602.2, 602.5, 302.6)
  const whyNotAll = open !== null && (actions !== undefined || boardExplainable.includes(open)) ? abilityHints(view, d.player, open) : [];
  const blocked = open !== null ? blockedLoyalty(view, d.player, open, actions ?? []) : [];
  const loyaltyLine = open !== null && actions ? loyaltyUsedLine(view, open, actions) : null;
  const blockedButtons = blocked.map((b, i) => (
    <button key={`blocked-${i}`} type="button" className="prompt-action-blocked" disabled title={b.reason}>
      {b.label}
      <span className="prompt-cost-note"> ({b.reason})</span>
    </button>
  ));
  const whyNot = blocked.length > 0 ? [] : whyNotAll; // a planeswalker's greyed loyalty buttons already give the reasons
  const handWhyNot = open !== null && (actions !== undefined || explainable.includes(open)) ? handHints(view, d.player, open, actions ?? [], actions !== undefined) : []; // a card in the hand: the cast and its hand abilities not offered now
  const halfWhyNot = open !== null && actions !== undefined ? halfHints(view, d.player, open, actions) : []; // CR 709.3, 715.3: the half of a split or adventurer card not offered now
  const actionButton = (a: LegalAction, i: number) => (
    <button
      key={i}
      type="button"
      disabled={busy}
      title={a.cost !== undefined && !a.label.includes(a.cost) ? `Costs ${a.cost}` : undefined}
      onClick={() => {
        setOpen(null);
        doAction(a.action);
      }}
    >
      {a.label}
      {/* CR 118.9: the price of an alternative way to cast the card (evoke, overload, flashback), when the label doesn't already say it */}
      {a.costNote === undefined && a.cost !== undefined && !a.label.includes(a.cost) && (
        <span className="prompt-action-cost" aria-hidden="true">
          {' '}
          <SymbolText text={a.cost} />
        </span>
      )}
      {/* CR 601.3, 118.9: what a cast from the graveyard costs (flashback, escape, retrace ...), beside the engine's label */}
      {/* the cost's {symbols} are drawn as glyphs, as beside the other ways to cast; the plain words stay for screen readers */}
      {a.costNote !== undefined && (
        <span className="prompt-cost-note">
          <span aria-hidden="true">
            {' ('}
            <SymbolText text={a.costNote} />
            {')'}
          </span>
          <span className="sr-only">{` (${a.costNote})`}</span>
        </span>
      )}
      {/* CR 606.4, 704.5i: the loyalty a minus ability leaves, and that the last counters put the planeswalker into the graveyard */}
      {loyaltyAfterNote(view, a) !== null && <span className="prompt-cost-note"> ({loyaltyAfterNote(view, a)})</span>}
      {/* CR 709.3, 715.3, 702.102c, 719.3b: the printed cost of the half (or fused halves, or prototype) this button casts */}
      {halfCostText(view, a) !== null && <span className="prompt-cost-note"> (<SymbolText text={halfCostText(view, a)!} />)</span>}
    </button>
  );
  const top = view.zones.stack[view.zones.stack.length - 1];
  const me = view.players.find((p) => p.id === d.player);
  const objectless = objectlessSpecials(legal);
  return (
    <>
      <PromptActions>
        <button type="button" className="button-primary" disabled={busy} onClick={pass} title="Space">
          Pass priority
          <span className="button-note" aria-hidden="true">{passNote(top !== undefined)}</span>
        </button>
        {top !== undefined && (
          <button type="button" className="resolve-all" disabled={busy} onClick={resolveAll}>
            Resolve all
            <span className="button-note" aria-hidden="true">{RESOLVE_ALL_NOTE}</span>
          </button>
        )}
        {/* the stops stay the controlled player's own (CR 724.5b): no hold-priority toggle while deciding for another player */}
        {me && d.player === view.viewer && <HoldPriority me={me} act={act} busy={busy} />}
        {objectless.map((a, i) => (
          <button
            key={`special-${i}`}
            type="button"
            className="special-action"
            disabled={busy}
            onClick={() => {
              gameSfx('ui.select');
              act(a.action);
            }}
          >
            {a.label}
          </button>
        ))}
        {manaOnly.length > 0 && (
          <button type="button" aria-expanded={showMana} onClick={() => setShowMana((v) => !v)}>
            Mana abilities ({manaOnly.length})
          </button>
        )}
        {byHandOnly.length > 0 && (
          <button type="button" aria-expanded={showByHand} onClick={() => setShowByHand((v) => !v)} title="Manual text the engine does not run: apply it by hand">
            By hand ({byHandOnly.length})
          </button>
        )}
        {repeatable.length > 0 && (
          <button
            type="button"
            aria-expanded={showRepeat}
            disabled={busy}
            onClick={() => {
              if (!showRepeat) gameSfx('ui.select');
              setShowRepeat((v) => !v);
            }}
            title="Repeat your last steps of this turn a number of times (a shortcut)"
          >
            Repeat…
          </button>
        )}
        {mayProposeDraw && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              gameSfx('ui.select');
              act({ type: 'proposeDraw', player: d.player });
            }}
            title="The game is in a loop that no player will stop: ask the other players to agree to a draw"
          >
            Propose a draw by loop
          </button>
        )}
      </PromptActions>
      {objectless.map((a, i) => (
        <p key={`special-note-${i}`} className="prompt-detail prompt-special-note">
          <SymbolText text={objectlessSpecialNote(a)} />
        </p>
      ))}
      {risky !== null && (
        <div className="prompt-lose-warning" role="alert">
          <p className="prompt-warning">{risky.text}</p>
          <button type="button" disabled={busy} onClick={() => doAction(risky.action)}>
            {risky.action.type === 'cast' ? 'Cast it anyway' : 'Activate it anyway'}
          </button>
          <button type="button" className="button-link" onClick={() => setRisky(null)}>
            Cancel
          </button>
        </div>
      )}
      {landLine !== null && <p className="prompt-detail prompt-land-plays">{landLine}</p>}
      {manaLine !== null && <p className="prompt-detail prompt-floating-mana"><SymbolText text={manaLine} /></p>}
      {ownAttackLine(view, d.player) !== null && <p className="prompt-detail prompt-own-attack">{ownAttackLine(view, d.player)}</p>}
      {top !== undefined && underTopText(view) !== null && <p className="prompt-detail prompt-stack-under">{underTopText(view)}</p>}
      {top !== undefined && splitSecondText(view) !== null && <p className="prompt-detail prompt-split-second">{splitSecondText(view)}</p>}
      {attackersLine(view, d.player) !== null && <p className="prompt-detail prompt-attackers">{attackersLine(view, d.player)}</p>}
      {blocksLine(view, d.player) !== null && <p className="prompt-detail prompt-blocks">{blocksLine(view, d.player)}</p>}
      {respondLine(view, d.player, cards.length > 0) !== null && <p className="prompt-detail prompt-respond">{respondLine(view, d.player, cards.length > 0)}</p>}
      {cards.length > 0 ? (
        <Chips view={view} ids={cards} selected={open ? [open] : []} onClick={chipClick} disabled={busy} label="Playable cards" />
      ) : (
        <p className="prompt-detail">
          Nothing to play right now{manaOnly.length > 0 ? ' except mana abilities' : ''}{byHandOnly.length > 0 ? `${manaOnly.length > 0 ? ' and' : ' except'} by-hand tools` : ''}.
        </p>
      )}
      {showMana && manaOnly.length > 0 && (
        <Chips view={view} ids={manaOnly} selected={open ? [open] : []} marks={marks} onClick={chipClick} disabled={busy} label="Mana abilities" />
      )}
      {showByHand && byHandOnly.length > 0 && (
        <Chips view={view} ids={byHandOnly} selected={open ? [open] : []} marks={marks} onClick={chipClick} disabled={busy} label="By-hand tools" />
      )}
      {showRepeat && repeatable.length > 0 && (
        <RepeatPanel player={d.player} repeatable={repeatable} initialSteps={defaultLoopSteps(view)} initialTimes={defaultShortcutTimes(view)} act={act} busy={busy} />
      )}
      {!actions && landHint !== null && <p className="prompt-hint">{landHint}</p>}
      {!actions && whyNot.map((t, i) => <p key={`why-${i}`} className="prompt-hint ability-why-not">{t}</p>)}
      {!actions && handWhyNot.map((t, i) => <p key={`hand-why-${i}`} className="prompt-hint ability-why-not">{t}</p>)}
      {!actions && open !== null && blocked.length > 0 && (
        <div ref={menuRef} className="prompt-menu" role="group" aria-label={`Actions of ${objectName(view, open)}`}>
          {blockedButtons}
          <button type="button" className="button-link" onClick={closeMenu}>
            Close
          </button>
        </div>
      )}
      {actions && open !== null && (
        <div ref={menuRef} className="prompt-menu" role="group" aria-label={`Actions of ${objectName(view, open)}`}>
          {landHint !== null && <p className="prompt-hint">{landHint}</p>}
          {regular.map(actionButton)}
          {whyNot.map((t, i) => <p key={`why-${i}`} className="prompt-hint ability-why-not">{t}</p>)}
          {handWhyNot.map((t, i) => <p key={`hand-why-${i}`} className="prompt-hint ability-why-not">{t}</p>)}
          {halfWhyNot.map((t, i) => <p key={`half-why-${i}`} className="prompt-hint ability-why-not">{t}</p>)}
          {loyaltyLine !== null && <p className="prompt-hint">{loyaltyLine}</p>}
          {blockedButtons}
          {special.length > 0 && (
            <div className="prompt-menu-special" role="group" aria-label={special.every(isPlot) ? 'Plot' : special.every((a) => isSpecialKind(a, 'turnFaceUp')) ? 'Turn face up' : 'Special action'}>
              <p className="prompt-hint">{specialHint(special)}</p>
              {special.map(actionButton)}
            </div>
          )}
          {byHand.length > 0 && (
            <div className="prompt-menu-byhand" role="group" aria-label="By hand">
              <p className="prompt-hint">By hand: the engine does not run this text. You apply its effect with manual adjustments; the log names the card and the text.</p>
              {byHand.map(actionButton)}
            </div>
          )}
          <button type="button" className="button-link" onClick={closeMenu}>
            Close
          </button>
        </div>
      )}
    </>
  );
}
