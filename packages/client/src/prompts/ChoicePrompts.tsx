/**
 * Choosing among offered things: objects (discard, sacrifice, put on the bottom, CR 701.9, 701.21, 103.5), targets (CR 601.2c, 115: only the legal targets
 * the engine offers can be clicked; players are buttons), modes and other options (CR 700.2), a number such as X (CR 107.3, 601.2b), and an order
 * (CR 603.3b). One component per decision kind.
 *
 * Sound: choosing a target locks on (card.target), picking objects and options selects (ui.select), stepping a number or an order ticks (ui.tick; the page's
 * generic sounds tick the slider); taking a choice back ticks. The submit buttons keep the page's generic confirm.
 */
import { useContext, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { HIDDEN_DEF, chooseObjectsLimitHolds, chooseObjectsTypesHold, parseManaCost, type GameView, type ManaCost, type ObjectId, type PlayerId, type TargetChoice } from '@openmtg/engine';
import { BoardContext } from '../board/context';
import { SymbolText } from '../cards';
import { ManaCostView } from '../board/ManaSymbols';
import { cardCount } from '../board/model';
import { gameSfx } from '../game/sound';
import { Chips } from './Chips';
import { usePrimary } from './keys';
import { xLifeWarning } from './loseWarning';
import { isPlayer, objectName, optionLabel, playerName, withSelfName } from './names';
import { usePublishSelection } from './selection';
import { PromptStage, StageCard, useStageOverlap } from './stage';
import type { PromptProps } from './types';
import { PromptActions } from './PromptActions';
import { optionPromptFor } from './PlayerChoicePrompts';

/** "Choose 2", "Choose 1 to 3", "Choose up to 2". */
export function countText(min: number, max: number): string {
  if (min === max) return `Choose ${min}`;
  if (min === 0) return `Choose up to ${max}`;
  return `Choose ${min} to ${max}`;
}

/** A total's comparison in words ("at most 3", not "<= 3"). */
const LIMIT_WORDS = { '<=': 'at most', '>=': 'at least', '==': 'exactly', '!=': 'anything but', '<': 'less than', '>': 'more than' } as const;

/** Toggle `id` in a selection of at most `max` (with `max` 1 a click replaces the selection). */
export function toggle(list: readonly string[], id: string, max: number): string[] {
  if (list.includes(id)) return list.filter((x) => x !== id);
  if (max === 1) return [id];
  return list.length >= max ? [...list] : [...list, id];
}

function OkButton({ label, ok, busy, onClick }: { label: string; ok: boolean; busy: boolean; onClick: () => void }) {
  return (
    <button type="button" className="button-primary" disabled={busy || !ok} onClick={onClick}>
      {label}
    </button>
  );
}

export function ChooseObjectsPrompt({ d, view, answer, busy }: PromptProps<'chooseObjects'>) {
  const [chosen, setChosen] = useState<string[]>([]);
  // The engine refuses a set that breaks the decision's total (CR 608.2d) or has too few card types among it (CR 205.2a): OK waits for one that keeps both.
  const limitHolds = chooseObjectsLimitHolds(d, chosen);
  const typesHold = chooseObjectsTypesHold(d, chosen);
  const ok = chosen.length >= d.min && chosen.length <= d.max && limitHolds && typesHold;
  const submit = () => answer({ kind: 'chooseObjects', ids: chosen });
  const click = (id: string) => {
    gameSfx(chosen.includes(id) ? 'ui.tick' : 'ui.select');
    setChosen((c) => toggle(c, id, d.max));
  };
  const split = isPileSplit(d.prompt);
  const marks = d.ordered ? Object.fromEntries(chosen.map((id, i) => [id, String(i + 1)])) : split ? Object.fromEntries(d.options.map((id) => [id, chosen.includes(id) ? 'Pile 1' : 'Pile 2'])) : {};
  // each option's own share of the total (a creature's power as it crews or saddles, CR 702.122a, 702.171a: "as though its power were 2 greater"), on its button
  const statWord = d.limit?.stat === 'manaValue' ? 'mana value' : d.limit?.stat;
  const chipMarks = d.limit === undefined ? marks : Object.fromEntries(d.options.map((id) => [id, [marks[id], `${statWord} ${d.limit!.values[id] ?? 0}`].filter(Boolean).join(' · ')]));
  usePrimary(submit, ok);
  usePublishSelection({ selectable: d.options, selected: chosen, marks, click });
  const library = searchedLibrary(view, d.options.length > 0 ? d.options : d.looked ?? []);
  const search = library !== null && isLibrarySearch(d);
  const hand = library === null ? revealedHand(view, d.options) : null;
  const mulligan = library === null && hand === null && isMulliganBottom(view, d);
  return (
    <>
      <p className="prompt-detail">
        {countText(d.min, d.max)} ({chosen.length} chosen){d.ordered ? '; the order you click them in is the order used.' : '.'}
      </p>
      {d.limit !== undefined && (
        <p className="prompt-detail" data-limit-holds={limitHolds}>
          Total {d.limit.stat === 'manaValue' ? 'mana value' : d.limit.stat}: {chosen.reduce((n, id) => n + (d.limit!.values[id] ?? 0), 0)} (must be {LIMIT_WORDS[d.limit.op]} {d.limit.value}).
        </p>
      )}
      {split && <p className="prompt-detail" data-piles="">{pilesText(view, d.options, chosen)}</p>}
      {d.typesAtLeast !== undefined && !typesHold && (
        <p className="prompt-detail">At least {d.typesAtLeast.n} card types are needed among the cards chosen (or choose none).</p>
      )}
      <Chips view={view} ids={search ? searchOrder(view, d.options) : d.options} selected={chosen} marks={chipMarks} onClick={click} disabled={busy} label="Choices" />
      {library !== null && (
        <LibrarySearchStage view={view} owner={library} options={d.options} looked={d.looked} min={d.min} max={d.max} chosen={chosen} marks={marks} busy={busy} onClick={click} search={search} sought={search ? searchSought(d.prompt) : null} purpose={search ? null : lookPurpose(d.prompt)} why={search ? null : d.prompt} piles={split ? pilesText(view, d.options, chosen) : undefined} />
      )}
      {hand !== null && <RevealedHandStage view={view} owner={hand} options={d.options} min={d.min} max={d.max} chosen={chosen} marks={marks} busy={busy} onClick={click} />}
      {mulligan && <MulliganBottomStage view={view} player={d.player} options={d.options} count={d.min} chosen={chosen} busy={busy} onClick={click} />}
      <PromptActions>
        <OkButton label={mulligan ? 'Put on the bottom' : 'OK'} ok={ok} busy={busy} onClick={submit} />
        <button type="button" disabled={busy || chosen.length === 0} onClick={() => setChosen([])}>
          Clear
        </button>
      </PromptActions>
    </>
  );
}

/** A choice that separates cards into two piles (CR 608.2d, 700.3a; Fact or Fiction): the chosen cards are the first pile, the others the second. */
export function isPileSplit(prompt: string): boolean {
  return /\bseparate these cards into two (face-down )?piles: choose the cards of the first pile\b/i.test(prompt);
}

/** The two piles of a pile split as they stand: "Pile 1: A, B. Pile 2: C." (a pile may be empty). */
export function pilesText(view: GameView, options: readonly ObjectId[], chosen: readonly string[]): string {
  const names = (ids: readonly ObjectId[]): string => (ids.length === 0 ? 'no cards' : ids.map((id) => objectName(view, id)).join(', '));
  return `Pile 1: ${names(options.filter((id) => chosen.includes(id)))}. Pile 2: ${names(options.filter((id) => !chosen.includes(id)))}.`;
}

/**
 * The library a choice searches (CR 701.23a): every option is a card in the same player's library, which the engine showed to the searcher; null otherwise
 * (discards, sacrifices, cards already looked at in other zones).
 */
export function searchedLibrary(view: GameView, options: readonly ObjectId[]): PlayerId | null {
  let owner: PlayerId | null = null;
  for (const id of options) {
    const o = view.objects[id];
    if (!o || o.zone !== 'library' || (owner !== null && o.owner !== owner)) return null;
    owner = o.owner;
  }
  return owner;
}

/**
 * Is a choice among library cards a search (CR 701.23a: the engine asks "Search ..." and cites 701.23), rather than a choice among cards the player looks at
 * (Gonti, Lord of Luxury: "look at the top four cards ... exile one of them", CR 701.20; not a search)?
 */
export function isLibrarySearch(d: { prompt: string; rules?: readonly string[] }): boolean {
  return /^search\b/i.test(d.prompt) || (d.rules ?? []).some((r) => /^CR 701\.23/.test(r));
}

/**
 * The number of top cards of the library the choice is about: the run of top cards the viewer sees (revealed or looked at, CR 701.20a) when the options are among them and
 * fewer (Satyr Wayfinder: the lands of the four cards revealed); else the options when they are exactly the top cards (as many as there are options; all of it when it
 * has no more); null otherwise.
 */
export function topOfLibrary(view: GameView, owner: PlayerId, options: readonly ObjectId[]): number | null {
  const library = view.zones.library[owner] ?? [];
  const n = options.length;
  if (n === 0 || n > library.length) return null;
  const objects = (view as { objects?: GameView['objects'] }).objects;
  let seen = 0;
  if (objects !== undefined) while (seen < library.length && objects[library[seen]!] !== undefined && objects[library[seen]!]!.defId !== HIDDEN_DEF) seen++;
  // a whole library seen is a search's (Cultivate's second step chooses among the cards it found), not a run of top cards
  if (seen > n && seen < library.length && options.every((id) => library.slice(0, seen).includes(id))) return seen;
  const top = new Set(library.slice(0, n));
  return options.every((id) => top.has(id)) ? n : null;
}

/**
 * The cards of a searched library the viewer looks at (CR 701.23a: every card of it, also those that can't be found): the engine's `looked` when it gives them, else
 * the options and the library's cards the viewer sees.
 */
export function searchedCards(view: GameView, owner: PlayerId, options: readonly ObjectId[], looked?: readonly ObjectId[]): ObjectId[] {
  const seen = looked ?? (view.zones.library[owner] ?? []).filter((id) => { const o = view.objects[id]; return o !== undefined && o.defId !== HIDDEN_DEF; });
  return [...new Set([...options, ...seen])];
}

/** What a search looks for, from the engine's prompt ("Search your library for a basic land card (0 to 1)." gives "a basic land card"); null when it doesn't say. */
export function searchSought(prompt: string): string | null {
  const m = /^Search .*?\blibrary for (.+?)(?: \([^()]*\)\.?|: nothing in it can be taken\.)$/.exec(prompt);
  return m ? m[1]! : null;
}

/**
 * Where the chosen cards of a scry, surveil or fateseal go (CR 701.22a, 701.25a, 701.29a), from the engine's prompt ("Scry 2: choose the cards to put on the
 * bottom of your library, in order ..." gives "The cards you choose go on the bottom of your library; the others stay on top."); null for any other prompt.
 */
export function lookPurpose(prompt: string): string | null {
  const m = /^(?:Scry|Surveil|Fateseal) \d+(?: \([^)]*\))?: choose the cards to put (.+?)(?:, in order\b.*|\.)$/.exec(prompt);
  return m ? `The cards you choose go ${m[1]!}; the others stay on top.` : null;
}

/** The cards a search can find, by name (then id, so equal cards keep one order): the library's own order is not part of what the search shows. */
export function searchOrder(view: GameView, options: readonly ObjectId[]): ObjectId[] {
  return [...options].sort((a, b) => objectName(view, a).localeCompare(objectName(view, b)) || (a < b ? -1 : a > b ? 1 : 0));
}

/** The most cards a search or look lays out in one overlapping row: more (a 53-card library, a Commander deck's 99) leave each card a sliver, so they sit apart in rows that scroll. */
export const MAX_OVERLAPPING_CARDS = 30;

/** Whether `n` cards on the stage sit apart (in rows that wrap and scroll) rather than overlapping in one row. */
export function searchCardsApart(overlap: boolean, n: number): boolean {
  return !overlap || n > MAX_OVERLAPPING_CARDS;
}

interface LibrarySearchStageProps {
  view: GameView;
  owner: PlayerId;
  options: readonly ObjectId[];
  /** Every card of the library the search looks at (the engine's `looked`), when it gives them. */
  looked?: readonly ObjectId[];
  min: number;
  max: number;
  chosen: readonly string[];
  marks: Record<string, string>;
  busy: boolean;
  onClick: (id: string) => void;
  /** A search (the default) or a choice among library cards the player looks at (isLibrarySearch). */
  search?: boolean;
  /** What the search looks for (searchSought), when the engine says. */
  sought?: string | null;
  /** Where the chosen cards go, for a scry, surveil or fateseal (lookPurpose). */
  purpose?: string | null;
  /** The question itself, shown on a choice among library cards that are not the top ones (Cultivate: which found land goes onto the battlefield). */
  why?: string | null;
  /** Separating the cards into two piles (isPileSplit): the piles as they stand (pilesText); every card shows its pile. */
  piles?: string;
}

/**
 * Searching a library on the board's stage: the search opens by itself and shows every card of the library the searcher looks at (CR 701.23a), the cards it
 * can find (the engine's options, CR 701.23b) chosen by a click and the others shown as not choosable, all at once, left to right, by name. They overlap to fit with the rightmost card on top, and the card under the pointer comes up above the
 * others so it can be read. While Scryfall pictures can be on screen no picture is covered: the cards sit apart and shrink to fit instead (useStageOverlap).
 */
function LibrarySearchStage({ view, owner, options, looked, min, max, chosen, marks, busy, onClick, search = true, sought = null, purpose = null, why = null, piles }: LibrarySearchStageProps) {
  const overlap = useStageOverlap();
  // a search shows the cards it can find first, then the others, each by name; cards looked at (a scry, the top N) keep the library's order
  const cards = search ? searchOrder(view, searchedCards(view, owner, options, looked)).sort((a, b) => Number(!options.includes(a)) - Number(!options.includes(b))) : [...(looked ?? options)];
  const size = view.zones.library[owner]?.length ?? cards.length;
  const whose = owner === view.viewer ? 'your library' : `${playerName(view, owner)}'s library`;
  const top = search ? null : topOfLibrary(view, owner, looked ?? options);
  const title = search ? `Search ${whose}` : top !== null ? `Look at the top ${cardCount(top)} of ${whose}` : `Cards from ${whose}`;
  // CR 701.23a, 614.1a: a search limited to part of the library (Aven Mindcensor: "searches the top four cards of that library instead") shows only those cards
  const part = search && cards.length < size;
  const seek = sought !== null ? `Looking for ${sought}. ` : '';
  const subtitle = search
    ? options.length === 0
      ? `${seek}Nothing can be taken from ${whose}: ${part ? `these are the ${cardCount(cards.length)} searched of its ${size}` : `these are its ${cardCount(cards.length)}`}.`
      : `${seek}${countText(min, max)} (${chosen.length} chosen). ${options.length} of the ${part ? `${cardCount(cards.length)} searched (of ${size})` : `${size} card${size === 1 ? '' : 's'}`} in ${whose} can be chosen.`
    : options.length === 0
      ? `None of these ${cardCount(cards.length)} can be chosen.`
      : `${top === null && why ? `${why.replace(/\.$/, '')}. ` : ''}${countText(min, max)} (${chosen.length} chosen) from ${top !== null ? 'these cards' : `these ${cardCount(cards.length)}`}.${purpose !== null ? ` ${purpose}` : ''}`;
  const pick = (id: string) => {
    if (!busy && options.includes(id)) onClick(id);
  };
  const key = (e: KeyboardEvent, id: string) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    pick(id);
  };
  return (
    <PromptStage
      title={piles !== undefined ? 'Separate these cards into two piles' : title}
      subtitle={piles !== undefined ? `Click a card to move it between pile 1 (raised) and pile 2. ${piles}` : subtitle}
    >
      <div
        className={`prompt-search${searchCardsApart(overlap, cards.length) ? ' is-apart' : ''}`}
        role="group"
        aria-label={search ? `The cards in ${whose}` : 'Cards you can choose'}
        style={{ '--search-n': cards.length, '--search-rows': Math.max(1, Math.ceil(cards.length / 3)) } as CSSProperties}
      >
        {cards.map((id) => {
          const on = chosen.includes(id);
          const can = options.includes(id);
          return (
            <div
              key={id}
              className={`prompt-search-slot${on ? ' is-selected' : ''}${can ? '' : ' is-unavailable'}`}
              role="button"
              tabIndex={busy || !can ? -1 : 0}
              aria-pressed={on}
              aria-disabled={busy || !can}
              aria-label={can ? objectName(view, id) : `${objectName(view, id)} (can't be chosen)`}
              onClick={() => pick(id)}
              onKeyDown={(e) => key(e, id)}
            >
              <StageCard id={id}>{(on || (piles !== undefined && can)) && <span className={`prompt-search-mark${on ? '' : ' is-other-pile'}`}>{marks[id] ?? 'Chosen'}</span>}</StageCard>
            </div>
          );
        })}
      </div>
    </PromptStage>
  );
}

/**
 * Another player's hand a choice picks from (Thoughtseize, Duress: "you choose a nonland card from it", CR 701.20b): every option is a card in the same other
 * player's hand; null otherwise.
 */
export function revealedHand(view: GameView, options: readonly ObjectId[]): PlayerId | null {
  let owner: PlayerId | null = null;
  for (const id of options) {
    const o = view.objects[id];
    if (!o || o.zone !== 'hand' || o.owner === view.viewer || (owner !== null && o.owner !== owner)) return null;
    owner = o.owner;
  }
  return owner;
}

/**
 * Choosing from another player's revealed hand on the stage: the whole hand the viewer can see, not only the cards the choice allows, so the player reads
 * every revealed card; the ones that can't be chosen are dimmed and say so. The cards stay face up in that player's hand row afterwards (Hand.tsx).
 */
function RevealedHandStage({ view, owner, options, min, max, chosen, marks, busy, onClick }: LibrarySearchStageProps) {
  const overlap = useStageOverlap();
  const cards = (view.zones.hand[owner] ?? []).filter((id) => {
    const o = view.objects[id];
    return o !== undefined && o.defId !== HIDDEN_DEF;
  });
  const can = new Set(options);
  const pick = (id: string) => {
    if (!busy && can.has(id)) onClick(id);
  };
  const key = (e: KeyboardEvent, id: string) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    pick(id);
  };
  return (
    <PromptStage
      title={`${playerName(view, owner)}'s hand`}
      subtitle={`${countText(min, max)} (${chosen.length} chosen). ${options.length} of the ${cards.length} revealed card${cards.length === 1 ? '' : 's'} can be chosen.`}
    >
      <div className={`prompt-search${overlap ? '' : ' is-apart'}`} role="group" aria-label="Revealed cards" style={{ '--search-n': cards.length, '--search-rows': Math.max(1, Math.ceil(cards.length / 3)) } as CSSProperties}>
        {cards.map((id) => {
          const on = chosen.includes(id);
          const choosable = can.has(id);
          return (
            <div
              key={id}
              className={`prompt-search-slot${on ? ' is-selected' : ''}${choosable ? '' : ' is-unchoosable'}`}
              role="button"
              tabIndex={busy || !choosable ? -1 : 0}
              aria-pressed={on}
              aria-disabled={busy || !choosable}
              aria-label={`${objectName(view, id)}${choosable ? '' : " (can't be chosen)"}`}
              onClick={() => pick(id)}
              onKeyDown={(e) => key(e, id)}
            >
              <StageCard id={id}>
                {on && <span className="prompt-search-mark">{marks[id] ?? 'Chosen'}</span>}
                {!choosable && <span className="prompt-search-note">Can't be chosen</span>}
              </StageCard>
            </div>
          );
        })}
      </div>
    </PromptStage>
  );
}

/**
 * The cards a mulligan puts on the bottom of the library (CR 103.5): a choice from the deciding player's own new hand before the first turn, cited to
 * CR 103.5, which only the mulligan asks (engine core/start.ts).
 */
export function isMulliganBottom(view: GameView, d: { player: PlayerId; options: readonly ObjectId[]; rules?: readonly string[] }): boolean {
  if (view.turn.number > 0 || d.rules?.includes('CR 103.5') !== true || d.options.length === 0) return false;
  return d.options.every((id) => {
    const o = view.objects[id];
    return o !== undefined && o.zone === 'hand' && o.owner === d.player;
  });
}

interface MulliganBottomStageProps {
  view: GameView;
  player: PlayerId;
  options: readonly ObjectId[];
  /** How many go on the bottom. */
  count: number;
  chosen: readonly string[];
  busy: boolean;
  onClick: (id: string) => void;
}

/**
 * The new hand after a mulligan, on the stage like the opening hand (SimplePrompts.tsx MulliganPrompt) and fanned the same way: a click on a card picks it
 * for the bottom of the library (CR 103.5) and drops it a little with a "Bottom" tag; a second click takes it back. With more than one, the first card
 * picked goes on the bottom first, so the last one picked ends up at the very bottom (the engine's order: each goes under the ones before it).
 */
function MulliganBottomStage({ view, player, options, count, chosen, busy, onClick }: MulliganBottomStageProps) {
  const overlap = useStageOverlap();
  const hand = (view.zones.hand[player] ?? []).filter((id) => options.includes(id));
  const taken = view.players.find((p) => p.id === player)?.mulligans ?? 0;
  const pick = (id: string) => {
    if (!busy) onClick(id);
  };
  const key = (e: KeyboardEvent, id: string) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    pick(id);
  };
  const cards = `${count} card${count === 1 ? '' : 's'}`;
  return (
    <PromptStage
      title={`Put ${cards} on the bottom`}
      subtitle={
        `Your new hand after ${taken === 1 ? 'a mulligan' : `${taken} mulligans`}: click ${count === 1 ? 'the card' : `the ${cards}`} to put on the bottom of ` +
        `your library (${chosen.length} of ${count} chosen).${count > 1 ? ' They go under your library in the order you pick them: the last one you pick ends up at the very bottom.' : ''}` +
        ' This is part of taking the mulligan; then you choose to keep the rest or take another mulligan.'
      }
    >
      <div className={`prompt-fan${overlap ? '' : ' is-apart'}`} role="group" aria-label="Your new hand" style={{ '--fan-n': Math.max(1, hand.length) } as CSSProperties}>
        {hand.map((id, i) => {
          const at = chosen.indexOf(id);
          const on = at >= 0;
          return (
            <div
              key={id}
              className={`prompt-fan-slot prompt-fan-pick${on ? ' is-selected' : ''}`}
              style={{ '--fan-i': i - (hand.length - 1) / 2 } as CSSProperties}
              role="button"
              tabIndex={busy ? -1 : 0}
              aria-pressed={on}
              aria-disabled={busy}
              aria-label={`${objectName(view, id)}${on ? ': to the bottom' : ''}`}
              onClick={() => pick(id)}
              onKeyDown={(e) => key(e, id)}
            >
              <StageCard id={id}>{on && <span className="prompt-search-mark">{count > 1 ? `Bottom ${at + 1}` : 'Bottom'}</span>}</StageCard>
            </div>
          );
        })}
      </div>
    </PromptStage>
  );
}

/** A player offered as a target, with the public counts that tell players apart: "Carol (17 life, 2 cards in hand)", "Alice (you, 20 life, 7 cards in hand)". */
export function targetPlayerLabel(view: GameView, id: PlayerId): string {
  const p = view.players.find((x) => x.id === id);
  const hand = view.zones.hand[id];
  const bits = [...(id === view.viewer ? ['you'] : []), ...(p && Number.isFinite(p.life) ? [`${p.life} life`] : []), ...(hand ? [`${cardCount(hand.length)} in hand`] : [])];
  return `${playerName(view, id)}${bits.length ? ` (${bits.join(', ')})` : ''}`;
}

export function ChooseTargetsPrompt({ d, view, answer, busy }: PromptProps<'chooseTargets'>) {
  const [chosen, setChosen] = useState<string[]>([]);
  const ok = chosen.length >= d.min && chosen.length <= d.max;
  const toChoice = (id: string): TargetChoice => (d.players.includes(id) && isPlayer(view, id) ? { kind: 'player', id } : { kind: 'object', id });
  const submit = () => answer({ kind: 'chooseTargets', targets: chosen.map(toChoice) });
  // A target chosen on the board, as a chip or as a player locks on (CR 601.2c); taken back, it ticks.
  const click = (id: string) => {
    gameSfx(chosen.includes(id) ? 'ui.tick' : 'card.target');
    setChosen((c) => toggle(c, id, d.max));
  };
  usePrimary(submit, ok);
  // Each chosen target carries a mark on the table, the open pile and its player's disc, so a pick reads apart from a mere candidate; once the most are
  // chosen the other candidates stop glowing (a click on one does nothing until a chosen one is taken back).
  const marks = Object.fromEntries(chosen.map((id, i) => [id, d.max > 1 ? `Chosen target ${i + 1} of ${d.max}` : 'Chosen target']));
  const full = d.max > 1 && chosen.length >= d.max;
  usePublishSelection({ selectable: full ? chosen : [...d.objects, ...d.players], selected: chosen, marks, click });
  const none = d.objects.length === 0 && d.players.length === 0;
  const tally = d.max > 1 ? ` ${chosen.length} of ${d.max} chosen${chosen.length >= d.max ? ': click a chosen one to take it back first' : ''}.` : '';
  return (
    <>
      <p className="prompt-detail">
        {countText(d.min, d.max)}: {d.targetText}. {none ? 'Nothing can be targeted.' : 'Only legal targets can be chosen.'}{tally}
      </p>
      {(d.chosenEarlier?.length ?? 0) > 0 && (
        <p className="prompt-detail" aria-label="Chosen already">
          Chosen already: {d.chosenEarlier!.map((e) => `${e.targets.map((t) => (t.kind === 'player' ? playerName(view, t.id) : objectName(view, t.id))).join(', ')} (${e.text})`).join('; ')}.
        </p>
      )}
      {(d.untargetable?.length ?? 0) > 0 && (
        <p className="prompt-detail" aria-label="Can't be chosen">
          Can't be chosen: {d.untargetable!.map((u) => `${isPlayer(view, u.id) ? playerName(view, u.id) : objectName(view, u.id)} (${u.why})`).join(', ')}.
        </p>
      )}
      {(d.targetCosts?.length ?? 0) > 0 && (
        <p className="prompt-detail" aria-label="Costs extra to target">
          Costs extra to target: {d.targetCosts!.map((u) => `${objectName(view, u.id)} (${u.why})`).join(', ')}.
        </p>
      )}
      {(d.targetCounters?.length ?? 0) > 0 && (
        <p className="prompt-detail" aria-label="Counters the first spell or ability that targets it each turn">
          Counters the first spell or ability that targets it each turn: {[...new Set(d.targetCounters!.map((u) => u.why))].map((why) => `${d.targetCounters!.filter((u) => u.why === why).map((u) => objectName(view, u.id)).join(', ')} (${why})`).join('; ')}.
        </p>
      )}
      {d.players.length > 0 && (
        <div className="prompt-chips" role="group" aria-label="Players">
          {d.players.map((p) => (
            <button key={p} type="button" className={chosen.includes(p) ? 'prompt-chip is-selected' : 'prompt-chip'} aria-pressed={chosen.includes(p)} disabled={busy} onClick={() => click(p)}>
              {targetPlayerLabel(view, p)}
            </button>
          ))}
        </div>
      )}
      {d.objects.length > 0 && <Chips view={view} ids={d.objects} selected={chosen} onClick={click} disabled={busy} label="Targets" />}
      <PromptActions>
        <OkButton label={chosen.length === 0 && d.min === 0 ? 'No targets' : 'Choose targets'} ok={ok} busy={busy} onClick={submit} />
      </PromptActions>
    </>
  );
}

/** The card a mode choice is for: the engine's prompt ends "... modes for <name>." (actions/announce.ts chooseModes). */
export function modeSource(prompt: string): string | undefined {
  // the words that tell two permanents of one name apart ("(the one that has used mode 2)", announce.ts#withUsedModes) are not part of the name
  // nor the escalate note ("(escalate: pay {1} for each mode beyond the first)", announce.ts#escalateWords)
  return /\bmodes? for (.+?)(?: \(the one that has used [^)]*\))?(?: \(escalate: [^)]*\))?\.$/.exec(prompt)?.[1];
}

/** The escalate cost a mode question names ("(escalate: pay {1} for each mode beyond the first)", CR 702.120a), or null. */
export function escalateCost(prompt: string): ManaCost | null {
  const m = /\(escalate: pay ((?:\{[^}]+\})+) for each mode beyond the first\)/.exec(prompt);
  return m ? parseManaCost(m[1]) : null;
}

/** CR 702.120a: an escalate cost that is an action, not mana ("discard 1 card", Collective Brutality), as the question words it; null for a mana cost or none. */
export function escalateAction(prompt: string): string | null {
  const m = /\(escalate: (?!pay \{)([^()]+?) for each mode beyond the first\)/.exec(prompt);
  return m ? m[1]! : null;
}

/** The escalate action owed for `extra` modes beyond the first: "discard 1 card", "discard 1 card, 2 times". */
export function escalateActionText(action: string, extra: number): string {
  return extra === 1 ? action : `${action}, ${extra} times`;
}

/** Mana costs added together (CR 601.2f): the generic amounts summed into one symbol after any X, the other symbols kept in order. */
export function addManaCosts(costs: readonly ManaCost[]): ManaCost {
  const all = costs.flat();
  const generic = all.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : 0), 0);
  const variable = all.filter((m) => m.kind === 'variable');
  const rest = all.filter((m) => m.kind !== 'variable' && m.kind !== 'generic');
  return [...variable, ...(generic > 0 || (variable.length === 0 && rest.length === 0) ? [{ kind: 'generic' as const, amount: generic }] : []), ...rest];
}

/** "Elvish Visionary: When ~ enters, draw a card." -> the source before the colon stands for "~" (CR 201.5). */
export function itemLabel(label: string): string {
  const colon = label.indexOf(': ');
  return colon > 0 ? withSelfName(label, label.slice(0, colon)) : label;
}

/**
 * Options (CR 700.2 modes and other choices). M12-4b: a decision with a prompt of its own in OPTION_PROMPTS (PlayerChoicePrompts.tsx: the multiplayer
 * choices among players, CR 310.12a, 508.5a, 601.7a, 800.4g; votes, CR 701.38) is drawn by it; every other one by the option list below, as before.
 */
export function ChooseOptionPrompt(props: PromptProps<'chooseOption'>) {
  const special = optionPromptFor(props.d, props.view);
  return special ? <special.Prompt {...props} /> : <OptionListPrompt {...props} />;
}

/**
 * The object a mode choice is for, found in the view by the name in the engine's prompt: the spell or ability on the stack first (CR 601.2a: the card is
 * already on the stack while its modes are chosen), else any visible object with that name; null when none (the plain option list is shown then).
 */
export function modeObject(view: GameView, name: string | undefined): ObjectId | null {
  if (!name) return null;
  const named = (id: ObjectId) => {
    const o = view.objects[id];
    const def = o && o.defId !== HIDDEN_DEF ? view.defs[o.defId] : undefined;
    return def !== undefined && (def.name === name || def.faces.some((f) => f.name === name) || o!.stack?.sourceName === name);
  };
  const onStack = [...view.zones.stack].reverse().find(named);
  if (onStack) return onStack;
  return Object.keys(view.objects).find(named) ?? null;
}

/** The printed line of each mode ("• Deal 2 damage ...", "+ {1} — ..."), when the card prints one per option; else null. */
export function modeLines(view: GameView, id: ObjectId, count: number): string[] | null {
  const o = view.objects[id];
  const def = o ? view.defs[o.defId] : undefined;
  if (!o || !def) return null;
  const face = def.faces[o.stack?.face ?? o.face] ?? def.faces[0];
  const lines = (face?.oracleText ?? '').split('\n').map((l) => l.trim()).filter((l) => /^[•+]/.test(l));
  return lines.length === count ? lines : null;
}

/** The additional cost printed at the start of a mode's line ("+ {1} — ...", spree; "Label {2} — ...", tiered, CR 700.2h), or null. */
export function modeCost(line: string | undefined): ManaCost | null {
  const m = line ? /^[•+]?\s*\+?\s*(?:[^{—]*?\s)?((?:\{[^}]+\})+)\s*[—–-]/.exec(line) : null;
  return m ? parseManaCost(m[1]) : null;
}

/** CR 700.2i: the pawprints of the chosen options (each instance counted), or null when the choice has no pawprint budget. */
export function pawprintsUsed(d: Pick<PromptProps<'chooseOption'>['d'], 'options' | 'pawprints'>, counts: Record<string, number>): number | null {
  if (d.pawprints === undefined) return null;
  return d.options.reduce((n, o, i) => n + (d.pawprints!.each[i] ?? 0) * (counts[o.id] ?? 0), 0);
}

/** CR 700.2i: true when choosing option `id` once more would go over the pawprint budget. */
export function overPawprints(d: Pick<PromptProps<'chooseOption'>['d'], 'options' | 'pawprints'>, counts: Record<string, number>, id: string): boolean {
  const used = pawprintsUsed(d, counts);
  if (used === null) return false;
  const i = d.options.findIndex((o) => o.id === id);
  return used + (d.pawprints!.each[i] ?? 0) > d.pawprints!.budget;
}

/**
 * A mode choice on the stage, as in Arena: the card once for each mode, each with that one mode written under it (and the mode's additional cost, CR
 * 700.2h), and the card's own mana cost in the subtitle. Clicking a card chooses (or un-chooses) its mode; a mode that can't be chosen is dimmed with why.
 */
function ModeStage({ view, id, d, counts, source, busy, onPick }: { view: GameView; id: ObjectId; d: PromptProps<'chooseOption'>['d']; counts: Record<string, number>; source: string | undefined; busy: boolean; onPick: (id: string) => void }) {
  const overlap = useStageOverlap();
  const o = view.objects[id];
  const def = o ? view.defs[o.defId] : undefined;
  const face = def?.faces[o?.stack?.face ?? o?.face ?? 0] ?? def?.faces[0];
  const lines = modeLines(view, id, d.options.length);
  const chosen = Object.values(counts).reduce((n, x) => n + x, 0);
  // CR 700.2h, 702.120a: the chosen modes' own costs (spree) and the escalate cost for each mode beyond the first, added to the card's cost
  const escalate = escalateCost(d.prompt);
  const added: ManaCost[] = [
    ...d.options.flatMap((opt, i) => { const c = modeCost(lines?.[i]); return c ? Array<ManaCost>(counts[opt.id] ?? 0).fill(c) : []; }),
    ...(escalate ? Array<ManaCost>(Math.max(0, chosen - 1)).fill(escalate) : []),
  ];
  const total = added.length > 0 ? addManaCosts([face?.manaCost ?? [], ...added]) : null;
  const action = escalateAction(d.prompt);
  return (
    <PromptStage
      title={`Choose ${d.max === 1 ? 'a mode' : 'modes'}: ${source ?? objectName(view, id)}`}
      subtitle={
        <>
          {countText(d.min, d.max)} ({chosen} chosen{pawprintsUsed(d, counts) !== null ? `, ${pawprintsUsed(d, counts)} of ${d.pawprints!.budget} {P}` : ''}).{face?.manaCost && face.manaCost.length > 0 ? <> Cost: <ManaCostView cost={face.manaCost} /></> : null}
          {total ? <> Total with the chosen modes: <ManaCostView cost={total} /></> : null}
          {action && chosen > 1 ? <> Escalate: also {escalateActionText(action, chosen - 1)}.</> : null}
        </>
      }
    >
      <div className={`prompt-search${overlap ? '' : ' is-apart'}`} role="group" aria-label="Modes" style={{ '--search-n': d.options.length, '--search-rows': Math.max(1, Math.ceil(d.options.length / 3)) } as CSSProperties}>
        {d.options.map((opt, i) => {
          const n = counts[opt.id] ?? 0;
          const off = busy || opt.disabled !== undefined || ((d.allowRepeat === true || n === 0) && overPawprints(d, counts, opt.id));
          const cost = modeCost(lines?.[i]);
          const label = withSelfName(opt.label, source);
          return (
            <div
              key={opt.id}
              className={`prompt-search-slot prompt-mode-slot${n > 0 ? ' is-selected' : ''}${opt.disabled !== undefined ? ' is-unchoosable' : ''}`}
              role="button"
              tabIndex={off ? -1 : 0}
              aria-pressed={n > 0}
              aria-disabled={off}
              aria-label={label}
              title={opt.disabled}
              onClick={() => {
                if (!off) onPick(opt.id);
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !off) {
                  e.preventDefault();
                  onPick(opt.id);
                }
              }}
            >
              <StageCard id={id}>
                <span className="prompt-mode-text">
                  {cost && (
                    <span className="prompt-option-cost">
                      +<ManaCostView cost={cost} />{' '}
                    </span>
                  )}
                  {label}
                  {d.allowRepeat && n > 0 ? ` x${n}` : ''}
                </span>
                {n > 0 && <span className="prompt-search-mark">Chosen</span>}
                {opt.disabled !== undefined && <span className="prompt-search-note">Not possible: {opt.disabled}</span>}
              </StageCard>
            </div>
          );
        })}
      </div>
    </PromptStage>
  );
}

/**
 * The options that stand for a permanent or a player on the board (engine option ids "object:<id>" and "player:<id>", as proliferate's, CR 701.34a): board id
 * -> option id, so those options are lit and clickable on the board and two permanents of one name are told apart there.
 */
export function boardOptions(view: GameView, options: readonly { id: string }[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const o of options) {
    const m = /^(object|player):(.+)$/.exec(o.id);
    if (!m) continue;
    const id = m[2]!;
    if (m[1] === 'object' ? view.objects[id]?.zone === 'battlefield' : view.players.some((p) => p.id === id)) out.set(id, o.id);
  }
  return out;
}

/** Every option is a pile of cards the viewer sees (the engine's `objects`, CR 608.2d: Fact or Fiction's "choose a pile"). */
export function pileOptions(view: GameView, options: PromptProps<'chooseOption'>['d']['options']): boolean {
  return options.length >= 2 && options.every((o) => o.objects !== undefined && o.objects.every((id) => view.objects[id] !== undefined && view.objects[id]!.defId !== HIDDEN_DEF));
}

/** Choosing a pile on the stage: each pile in a row of its own with its cards, so both piles can be read whole; clicking a pile (its name or a card) chooses it. */
function PileStage({ view, options, counts, busy, onPick }: { view: GameView; options: PromptProps<'chooseOption'>['d']['options']; counts: Record<string, number>; busy: boolean; onPick: (id: string) => void }) {
  return (
    <PromptStage title="Choose a pile" subtitle="Both piles are shown in full. Click a pile to choose it.">
      <div className="prompt-piles" role="group" aria-label="Piles">
        {options.map((o, i) => {
          const on = (counts[o.id] ?? 0) > 0;
          const cards = o.objects ?? [];
          const name = `Pile ${i + 1}: ${cards.length === 0 ? 'no cards' : `${cards.length} card${cards.length === 1 ? '' : 's'}`}`;
          return (
            <div key={o.id} className={`prompt-pile${on ? ' is-selected' : ''}`}>
              <button type="button" className={on ? 'prompt-chip is-selected' : 'prompt-chip'} aria-pressed={on} disabled={busy || o.disabled !== undefined} onClick={() => onPick(o.id)}>
                {name}
              </button>
              <div className="prompt-pile-cards" onClick={() => { if (!busy && o.disabled === undefined) onPick(o.id); }}>
                {cards.map((id) => <StageCard key={id} id={id} />)}
              </div>
            </div>
          );
        })}
      </div>
    </PromptStage>
  );
}

function OptionListPrompt({ d, view, answer, busy }: PromptProps<'chooseOption'>) {
  const source = modeSource(d.prompt);
  const modeCard = source !== undefined ? modeObject(view, source) : null;
  const [counts, setCounts] = useState<Record<string, number>>({});
  const ids = d.options.flatMap((o) => Array<string>(counts[o.id] ?? 0).fill(o.id));
  // "You may choose two" (`noneOrAll`, CR 700.2): no option or exactly `max`, never a number in between.
  const paws = pawprintsUsed(d, counts); // CR 700.2i
  const ok = ids.length >= d.min && ids.length <= d.max && (d.noneOrAll !== true || ids.length === 0 || ids.length === d.max) && (paws === null || paws <= d.pawprints!.budget);
  const submit = () => answer({ kind: 'chooseOption', ids });
  const change = (id: string, delta: number) => {
    gameSfx(delta > 0 && (d.allowRepeat || (counts[id] ?? 0) === 0) ? 'ui.select' : 'ui.tick');
    setCounts((c) => {
      const total = Object.values(c).reduce((n, x) => n + x, 0);
      const now = c[id] ?? 0;
      if (delta > 0 && !d.allowRepeat) {
        if (now > 0) return { ...c, [id]: 0 };
        if (d.max === 1) return { [id]: 1 };
      }
      if (delta > 0 && total >= d.max) return c;
      if (delta > 0 && overPawprints(d, c, id)) return c; // CR 700.2i: no more than the pawprint budget
      return { ...c, [id]: Math.max(0, now + delta) };
    });
  };
  usePrimary(submit, ok);
  const onBoard = boardOptions(view, d.options);
  usePublishSelection(
    onBoard.size > 0
      ? { selectable: [...onBoard.keys()], selected: [...onBoard].filter(([, id]) => (counts[id] ?? 0) > 0).map(([b]) => b), click: (b) => { const id = onBoard.get(b); if (id !== undefined) change(id, 1); } }
      : null,
  );
  return (
    <>
      <p className="prompt-detail">
        {d.noneOrAll === true ? `Choose none or exactly ${d.max}` : countText(d.min, d.max)}{d.allowRepeat ? ' (an option may be chosen more than once)' : ''}.
        {paws !== null ? ` ${paws} of ${d.pawprints!.budget} {P} used.` : ''}
      </p>
      {modeCard !== null && <ModeStage view={view} id={modeCard} d={d} counts={counts} source={source} busy={busy} onPick={(id) => change(id, 1)} />}
      {modeCard === null && pileOptions(view, d.options) && <PileStage view={view} options={d.options} counts={counts} busy={busy} onPick={(id) => change(id, 1)} />}
      <div className="prompt-options" role="group" aria-label="Options">
        {d.options.map((o) => {
          const n = counts[o.id] ?? 0;
          const label = withSelfName(optionLabel(view, d.player, o), source);
          return (
            <div key={o.id} className="prompt-option">
              <button
                type="button"
                className={n > 0 ? 'prompt-chip is-selected' : 'prompt-chip'}
                aria-pressed={n > 0}
                disabled={busy || o.disabled !== undefined || ((d.allowRepeat === true || n === 0) && overPawprints(d, counts, o.id))}
                title={o.disabled}
                onClick={() => change(o.id, 1)}
              >
                {label}
                {d.allowRepeat && n > 0 ? ` x${n}` : ''}
              </button>
              {d.allowRepeat && n > 0 && (
                <button type="button" className="prompt-button-small" aria-label={`One less: ${label}`} disabled={busy} onClick={() => change(o.id, -1)}>
                  -
                </button>
              )}
              {o.disabled !== undefined && <span className="prompt-disabled-reason">Not possible: {o.disabled}</span>}
              <OutsideCardText view={view} optionId={o.id} />
            </div>
          );
        })}
      </div>
      <PromptActions>
        <OkButton label="OK" ok={ok} busy={busy} onClick={submit} />
      </PromptActions>
    </>
  );
}

/**
 * The card an option brings in from outside the game (learn's "lesson:<definition id>" options, CR 701.48a, 400.11b): no copy of it is on the board to point
 * at, so its mana cost, type line and rules text are written under the option, the way the player would read the card before choosing it.
 */
export function OutsideCardText({ view, optionId }: { view: GameView; optionId: string }) {
  const m = /^lesson:(.+)$/.exec(optionId);
  const def = m ? view.defs[m[1]!] : undefined;
  const face = def?.faces[0];
  if (!face) return null;
  return (
    <span className="prompt-option-card" data-testid={`outside-card-${optionId}`}>
      <span className="prompt-option-card-head">
        <ManaCostView cost={face.manaCost} /> {face.typeLine}
      </span>
      {face.oracleText ? <span className="prompt-option-card-text">{face.oracleText}</span> : null}
    </span>
  );
}

export function ChooseNumberPrompt({ d, view, answer, busy }: PromptProps<'chooseNumber'>) {
  const [n, setN] = useState(d.min);
  const ok = Number.isInteger(n) && n >= d.min && n <= d.max;
  const submit = () => answer({ kind: 'chooseNumber', n });
  const clamp = (x: number) => Math.min(d.max, Math.max(d.min, Math.round(x)));
  // CR 601.2f: the X of a spell: the total cost with the value shown
  const cost = ok ? d.costs?.[n - d.min] : undefined;
  // CR 119.4, 704.5a: an X paid in life that takes the player to 0 life says so before they choose it
  const lifeWarning = xLifeWarning(view, d.player, cost);
  const step = (x: number) => {
    gameSfx('ui.tick');
    setN(x);
  };
  usePrimary(submit, ok);
  return (
    <>
      <div className="prompt-number">
        <button type="button" className="prompt-button-small" aria-label="Decrease" disabled={busy || n <= d.min} onClick={() => step(clamp(n - 1))}>
          -
        </button>
        <input
          type="number"
          inputMode="numeric"
          aria-label="Number"
          min={d.min}
          max={d.max}
          step={1}
          value={Number.isNaN(n) ? '' : n}
          onChange={(e) => setN(e.target.value === '' ? NaN : Number(e.target.value))}
          onKeyDown={(e) => {
            // Enter in the field is the OK, as in any form
            if (e.key !== 'Enter' || e.repeat) return;
            e.preventDefault();
            if (ok && !busy) submit();
          }}
        />
        <button type="button" className="prompt-button-small" aria-label="Increase" disabled={busy || n >= d.max} onClick={() => step(clamp(n + 1))}>
          +
        </button>
        {d.max > d.min && d.max - d.min <= 100 && (
          <input type="range" aria-label="Number slider" min={d.min} max={d.max} step={1} value={ok ? n : d.min} onChange={(e) => setN(Number(e.target.value))} />
        )}
        <span className="prompt-hint">
          {d.min} to {d.max}
        </span>
        {/* an X question (CR 107.3a): the largest X the player can pay is one click away */}
        {d.rules?.includes('CR 107.3a') === true && d.max > d.min + 1 && (
          <button type="button" className="prompt-button-small" aria-label={`Most you can pay: ${d.max}`} disabled={busy || n === d.max} onClick={() => step(d.max)}>
            Most ({d.max})
          </button>
        )}
      </div>
      {cost !== undefined && (
        <p className="prompt-detail prompt-number-cost" aria-live="polite">
          X = {n}: you pay <SymbolText text={cost} />
        </p>
      )}
      {lifeWarning !== null && (
        <p className="prompt-warning" role="alert">
          {lifeWarning}
        </p>
      )}
      <PromptActions>
        <OkButton label={`Choose ${ok ? n : ''}`.trim()} ok={ok} busy={busy} onClick={submit} />
      </PromptActions>
    </>
  );
}

/**
 * The cards an order is about when every item is a card of a library the viewer sees (the cards a scry or a surveil leaves on top, the rest of "look at the
 * top four" put on the bottom, CR 401.4): null otherwise (the order of triggered abilities, CR 603.3b, names no card).
 */
export function orderedLibraryCards(view: GameView, ids: readonly string[]): string[] | null {
  if (ids.length === 0) return null;
  return ids.every((id) => { const o = view.objects[id]; return o !== undefined && o.zone === 'library' && o.defId !== HIDDEN_DEF; }) ? [...ids] : null;
}

export function OrderPrompt({ d, view, answer, busy }: PromptProps<'order'>) {
  const [ids, setIds] = useState(() => d.items.map((i) => i.id));
  // The new place of the item just moved, said to screen readers (the list shows it to the eye).
  const [said, setSaid] = useState('');
  const board = useContext(BoardContext);
  const label = (id: string) => itemLabel(d.items.find((i) => i.id === id)?.label ?? id);
  const cards = orderedLibraryCards(view, ids);
  // Pointing at a card's name shows it large in the board's zoom, as the chips do; a triggered ability's row shows its source (CR 603.3b: "#1", "#2").
  const source = (id: string): string | null => {
    const src = d.items.find((i) => i.id === id)?.sourceId;
    const o = src === undefined ? undefined : view.objects[src];
    return o !== undefined && o.defId !== HIDDEN_DEF ? src! : null;
  };
  const zoom = (id: string, el: HTMLElement | null) => {
    const shown = cards !== null ? id : source(id);
    if (board !== null && shown !== null) board.setZoom(el === null ? null : shown, el ?? undefined);
  };
  const move = (i: number, delta: number) => {
    gameSfx('ui.tick');
    const j = i + delta;
    if (j >= 0 && j < ids.length) setSaid(`${label(ids[i]!)}: now ${j + 1} of ${ids.length}.`);
    setIds((list) => {
      const j = i + delta;
      if (j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });
  };
  const submit = () => answer({ kind: 'order', ids });
  usePrimary(submit);
  return (
    <>
      <ol className="prompt-order" aria-label="Order">
        {ids.map((id, i) => (
          <li key={id} onMouseEnter={(e) => zoom(id, e.currentTarget)} onMouseLeave={() => zoom(id, null)} onFocus={(e) => zoom(id, e.currentTarget)} onBlur={() => zoom(id, null)}>
            {/* Explicit positions: the list items are flex rows, which drop the <ol> numbers. What first and last mean is in the engine's prompt. */}
            <span className="prompt-order-pos">{i + 1}.</span>
            <span className="prompt-order-label">{label(id)}</span>
            {/* Small arrows one above the other, so a long ability text keeps most of the row's width (a narrow side panel showed one row at a time). */}
            <span className="prompt-order-moves is-stacked">
              <button type="button" className="prompt-button-small" title="Move up" aria-label={`Move up: ${label(id)}`} disabled={busy || i === 0} onClick={() => move(i, -1)}>
                ▲
              </button>
              <button type="button" className="prompt-button-small" title="Move down" aria-label={`Move down: ${label(id)}`} disabled={busy || i === ids.length - 1} onClick={() => move(i, 1)}>
                ▼
              </button>
            </span>
          </li>
        ))}
      </ol>
      <p className="sr-only" aria-live="polite" data-testid="order-said">
        {said}
      </p>
      {cards !== null && (
        <PromptStage title={`Put ${cardCount(cards.length)} in order`} subtitle={d.prompt}>
          <div className="prompt-search is-apart" role="list" aria-label="Cards in order" style={{ '--search-n': cards.length, '--search-rows': Math.max(1, Math.ceil(cards.length / 3)) } as CSSProperties}>
            {cards.map((id, i) => (
              <div key={id} className="prompt-search-slot" role="listitem" aria-label={`${i + 1}. ${objectName(view, id)}`}>
                <StageCard id={id}>
                  <span className="prompt-search-mark">{i + 1}</span>
                  <span className="prompt-order-moves">
                    <button type="button" className="prompt-button-small" aria-label={`Earlier: ${label(id)}`} disabled={busy || i === 0} onClick={() => move(i, -1)}>
                      <span aria-hidden="true">◀</span> Earlier
                    </button>
                    <button type="button" className="prompt-button-small" aria-label={`Later: ${label(id)}`} disabled={busy || i === cards.length - 1} onClick={() => move(i, 1)}>
                      Later <span aria-hidden="true">▶</span>
                    </button>
                  </span>
                </StageCard>
              </div>
            ))}
          </div>
        </PromptStage>
      )}
      <PromptActions>
        <OkButton label="OK" ok busy={busy} onClick={submit} />
      </PromptActions>
    </>
  );
}
