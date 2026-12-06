/**
 * The game board (docs/design/m8-client.md screen 6), laid out like MTG Arena: a table in perspective with the opponents at the top (hand of
 * backs, identity disc, piles, then their battlefield with lands at the far edge), a band with the turn and step across the middle, the viewer at the
 * bottom (battlefield, then piles and identity disc, the hand and the prompt's action buttons along the bottom edge), and a side rail with the stack drawn
 * as a pile of cards, the game log, reminders, the turn structure with the viewer's stops, and the prompt's question and choices.
 *
 * Pure rendering from props: the board reads a `GameView` (never a raw state) and the shown player's legal actions, and reports clicks, hovers and stop toggles
 * through `interaction`; it never calls the engine except the read-only characteristics helpers (model.ts). Local UI state (zoom, stack focus, the log filter,
 * open zone viewers) never reaches the game.
 *
 * Animations: with a `pacer` (the game screen's PacedConnection) the fx layer plays each change's events (attacks, spells, deaths ...) before
 * and after the board shows the new view; without one the board just shows each view.
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { CREATURE_TYPES, decidingPlayer, hasEveryCreatureType, type Chars, type GameObject, type GameView, type LegalAction, type ObjectId, type PlayerState } from '@openmtg/engine';
import type { BoardPacer } from '../connection/PacedConnection';
import { Logo3D } from '../branding/Logo3D';
import { RateLimit, gameSfx, soundClock } from '../game/sound';
import { resultWhy as gameResultWhy, yourLossReason } from '../game/labels';
import { stripRuleCitations } from '../cards/stripRules';
import { ArenaBackdrop } from './ArenaBackdrop';
import { Battlefield } from './Battlefield';
import { ArrivalTracker } from './arrivals';
import { BoardContext, PromptSlotsContext, useBoard, type BoardContextValue, type BoardInteraction } from './context';
import { BoardCredit } from './BoardCredit';
import { CardOverlay, hasOverlay, overlayLines, overlayOf } from './CardOverlay';
import { SymbolGlyph, cardSymbolsOf, type CardSymbolItem } from './cardSymbols';
import { defaultCardRenderer, levelOf, noArtist, type ArtistHook, type CardRenderer } from './cardRenderer';
import { FxLayer } from './fx/FxLayer';
import { TargetArrows } from './fx/TargetArrows';
import { GameLog, LogButton } from './GameLog';
import { LogAnnouncer } from './LogAnnouncer';
import { lastingMarkers } from './lasting';
import { HiddenHand, OtherHand, OwnHand } from './Hand';
import { targetMarkers, type Marker } from './Markers';
import { PartialWarning } from '../cards/AutomationBadge';
import { currentCharsLines, doubleFaced, mergedAbilityLines, faceDownHow, isFaceDownProfile, statusLines } from '../cards/objectStatus';
import { attachmentLines, meldResultOf } from '../cards/objectStatus';
import { creatureSourceLines, ptSourceLines } from '../cards/objectStatus';
import { conditionMarkers } from './conditions';
import { winMarkers } from './win-hints';
import { charsOf, copiedFaceOf, copyEffectText, defOf, isCopyingObject, isHidden, isKnownFaceDown, isTokenCopy, objectName, permanentInfo, playableObjects, playerName, seating, shownFace, stackItems, targetName, targetedBy } from './model';
import { CenterLine, PhaseBar } from './PhaseBar';
import { RailWidthHandle, railStyle } from './RailResize';
import { Piles, PlayerPanel } from './PlayerPanel';
import { OwnerSleeve, PlayerSleevesContext, type PlayerSleeves } from './sleeves';
import { StackItemDetails, TableStack } from './StackPanel';
import { useSettings } from '../settings/useSettings';
import { settingsStore, TABLE_LAYOUTS, type TableLayout } from '../settings/settings';
import { SharedTable, fitSeats, stripKey } from './table/SharedTable';
import { OpponentStrip } from './table/OpponentStrip';
import { autoFocus, boardLayout, focusedOpponent, type BoardLayout } from './table/layout';
import { placementLabel } from './table/seats';
import { prefersReducedMotion } from './table/useTableCamera';
import './board.css';
import './arena.css';
import './table/table.css';
import { TapExplain } from './TapExplain';

export interface GameBoardProps {
  view: GameView;
  /** The shown player's legal priority actions (`GameConnection.legalActions()`): cards and permanents they can use are highlighted (CR 117.1). */
  legalActions?: readonly LegalAction[];
  /** Highlights and callbacks driven by the prompts package. */
  interaction?: BoardInteraction;
  /** Draws one card image (the card component); defaults to the local text placeholder. */
  renderCard?: CardRenderer;
  /**
   * The artist of each picture `renderCard` draws: a hook, passed once for the board's whole
   * life. Thumbnails name the artist in their accessible name (the picture's tooltip too); the zoom, the stage and the zone viewers show "Illustrated by ..."
   * under the picture. Defaults to none (the board's own text frames).
   */
  useArtist?: ArtistHook;
  /** The current prompt and its buttons, shown at the bottom of the side rail. */
  prompt?: ReactNode;
  /** The game screen's pacing connection; the board animates each change for it. Without it nothing animates. */
  pacer?: BoardPacer;
  /** Animation time scale (Settings "Animation speed": fast < 1 < slow). */
  animationScale?: number;
  /**
   * Whether card pictures may overlap (the stack drawn as an overlapping pile). False while Scryfall images can be on screen: their rules forbid
   * covering any part of a card image, the artist line included (ARCHITECTURE.md "Card images").
   */
  cardsMayOverlap?: boolean;
  /** The players at this screen (both in hot-seat). The end screen says Victory or Defeat only when one player sits here; otherwise who won. */
  seats?: readonly string[];
  /**
   * M12-4a (m12 design 5.1, 5.2): how a game with three or four players is drawn (Settings.tableLayout): the shared table, every
   * opponent across the top, or one focused opponent. Absent: the page's settings (settings/settings.ts `settingsStore`). A two-player game is the same in
   * every layout.
   */
  tableLayout?: TableLayout;
  /** The table's own layout switch was used (M12-4b stores it in the game screen's settings). Absent: the page's settings store is updated. */
  onTableLayout?: (layout: TableLayout) => void;
  /**
   * M12-4a (5.1 "Reduced motion"; Settings "Camera follows the mouse"): false gives the shared table a static camera that frames
   * the whole table (zoom and pan by keys and buttons, without easing), as `prefers-reduced-motion` does. Default true.
   */
  cameraFollow?: boolean;
  /** Each player's deck sleeve for their card backs (board/sleeves.tsx). Absent: everyone has the classic DigiDice back. */
  sleeves?: PlayerSleeves;
  /** Each player's own arrangement of their hand (BoardContextValue.handOrders), kept by the screen so it outlives the board under a hot-seat pass cover. */
  handOrders?: Map<string, ObjectId[]>;
}

const EMPTY: readonly string[] = [];
const NO_ACTIONS: readonly LegalAction[] = [];
const NO_SLEEVES: PlayerSleeves = {};

/**
 * Spells and abilities the animator stands on the stack for a moment although the view on screen (`base`) no longer has them there: they were
 * cast or activated and resolved inside one change (every player passed at once). The board draws them on top of `base`'s stack, on the table and in the
 * rail, so another player's spell is always seen on the stack with its targets before it resolves. Only while `base` is the
 * view on screen: the next view drops them.
 */
export interface StagedStack {
  base: GameView;
  /** The objects as they were on the stack (last known information), in the order they were put there. */
  objects: readonly GameObject[];
  defs: GameView['defs'];
}

export function withStaged(view: GameView, staged: StagedStack | null): GameView {
  if (!staged || staged.base !== view || staged.objects.length === 0) return view;
  const objects = { ...view.objects };
  for (const o of staged.objects) objects[o.id] = { ...o, zone: 'stack' };
  const ids = staged.objects.map((o) => o.id).filter((id) => !view.zones.stack.includes(id));
  return { ...view, objects, defs: { ...staged.defs, ...view.defs }, zones: { ...view.zones, stack: [...view.zones.stack, ...ids] } };
}
/** At most one zoom sound this often (ms). */
export const ZOOM_SOUND_MS = 120;

// The two sides are memoized: they read what changed from the board's context, so a draw of the board that changed nothing they show
// (the prompt's text, a status line) does not draw every card again.
const TopSide = memo(function TopSide({ player }: { player: PlayerState }) {
  return (
    <div className={`side side-top${player.hasLost ? ' is-out' : ''}`} data-player-id={player.id}>
      {player.hasLost && <OutLabel player={player} />}
      <div className="side-bar seat-hud">
        <OtherHand player={player.id} />
        <div className="seat-cluster">
          <PlayerPanel player={player} position="top" />
          <Piles player={player} />
        </div>
      </div>
      <Battlefield player={player.id} mirrored />
    </div>
  );
});

/**
 * `actionsSlot` receives the element the prompt's action buttons are drawn in (bottom right of the table). `own`: the hand is drawn face up, the viewer's
 * own (or, in a replay's open view, the bottom seat's: every hand is face up there, Hand.tsx).
 */
const BottomSide = memo(function BottomSide({ player, own, actionsSlot }: { player: PlayerState; own: boolean; actionsSlot: (el: HTMLDivElement | null) => void }) {
  return (
    <div className={`side side-bottom${own ? ' is-own' : ''}`} data-player-id={player.id}>
      <Battlefield player={player.id} mirrored={false} />
      <div className="side-bar seat-hud">
        <div className="seat-cluster">
          <Piles player={player} />
          <PlayerPanel player={player} position="bottom" />
        </div>
        {own ? <OwnHand player={player.id} /> : <HiddenHand player={player.id} />}
        <div className="table-actions" ref={actionsSlot} role="group" aria-label="Prompt actions" />
      </div>
    </div>
  );
});

/** M12-4a: a player who left a multiplayer game (CR 104.5, 800.4a): their place and how they lost, over their empty side. */
function OutLabel({ player }: { player: PlayerState }) {
  const { view } = useBoard();
  const label = placementLabel(view, player.id);
  return label ? (
    <div className="seat-out-label" title="Left the game">
      {player.name}: {label}
    </div>
  ) : null;
}

const LAYOUT_LABEL: Record<TableLayout, string> = { shared: 'Shared table', acrossTop: 'Across the top', focused: 'Focused' };

/** M12-4a (5.2): the table's own layout switch (also in Settings), on the table, never in the rail. */
function LayoutSwitch({ layout, onChange }: { layout: TableLayout; onChange: (l: TableLayout) => void }) {
  return (
    <div className="table-layout-switch" role="group" aria-label="Table layout">
      {TABLE_LAYOUTS.map((l) => (
        <button key={l} type="button" className="table-chip" aria-pressed={l === layout} onClick={() => onChange(l)}>
          {LAYOUT_LABEL[l]}
        </button>
      ))}
    </div>
  );
}

interface ZoomState {
  id: ObjectId;
  /** Which edge of the table the zoom sits at: away from the card it shows. */
  side: 'left' | 'right';
}

/**
 * The side of the table away from `anchor` (the zoom must not cover the card under the pointer). Cards in the player's own hand always zoom on the right
 * (sweeping along the hand must not make the zoom jump from side to side); the zoom hangs from the top of the table, clear of the
 * hand at the bottom.
 */
function zoomSide(anchor: Element | null | undefined): 'left' | 'right' {
  if (anchor?.closest('.hand-own')) return 'right';
  const main = anchor?.closest('.game-board')?.querySelector('.board-main');
  if (!anchor || !main) return 'right';
  const a = anchor.getBoundingClientRect();
  const m = main.getBoundingClientRect();
  return a.left + a.width / 2 > m.left + m.width / 2 ? 'left' : 'right';
}

/**
 * The card zoom: an overlay over the table (never over the side rail, so the stack with its controller and targets stays readable, CR 405, 601.2c).
 * A face-down card the viewer may look at (CR 708.5) shows its face here only, labelled outside the image.
 */
/** The current type line of a permanent ("Land — Mountain") when it is not the printed one, else null. */
export function changedTypeLine(chars: Chars | null, printed: string | undefined): string | null {
  if (!chars || printed === undefined) return null;
  const head = [...chars.supertypes, ...chars.types].join(' ');
  // a token's printed type line starts with the word "Token" ("Token Artifact — Treasure"), which is no type (CR 111.4, 205.2a): not a change
  const norm = (t: string): string => t.replace(/\s+[—-]\s+/g, ' — ').replace(/^Token\s+/, '').trim();
  // a permanent with every creature type (changeling, CR 702.73a) is said so, and its creature types are not compared with the printed ones
  if (hasEveryCreatureType(chars.subtypes)) {
    const creature = new Set(CREATURE_TYPES);
    const rest = chars.subtypes.filter((t) => !creature.has(t));
    const [pHead, pSubs = ''] = norm(printed).split(' — ');
    const printedRest = pSubs.split(' ').filter((t) => t !== '' && !creature.has(t));
    if (norm(head) === pHead && rest.join(' ') === printedRest.join(' ')) return null;
    return `${head} — every creature type${rest.length > 0 ? ` ${rest.join(' ')}` : ''}`;
  }
  const now = head + (chars.subtypes.length > 0 ? ` — ${chars.subtypes.join(' ')}` : '');
  return norm(now) === norm(printed) ? null : now;
}

/** The zoom's status lines: the "Now: <types>" line is left out when the zoom already shows the current type line under the picture. */
export function zoomStatusLines<L extends { key: string }>(lines: readonly L[], currentTypes: string | null): L[] {
  return currentTypes === null ? [...lines] : lines.filter((l) => l.key !== 'types');
}

/** What a permanent that copies another object is now (CR 707.2): its name (none for a copy of a face-down permanent, CR 708.2), type line and P/T. */
function copyLine(c: { name: string; supertypes: readonly string[]; types: readonly string[]; subtypes: readonly string[]; power?: string; toughness?: string }): string {
  const typeLine = [...c.supertypes, ...c.types].join(' ') + (c.subtypes.length ? ` — ${c.subtypes.join(' ')}` : '');
  const pt = c.power !== undefined && c.toughness !== undefined ? ` ${c.power}/${c.toughness}` : '';
  return `Is now: ${c.name === '' ? 'no name' : c.name}, ${typeLine || 'no type'}${pt}`;
}

/** A copy effect applies to the permanent (CR 707.2, 613.2a). */
function isCopying(view: GameView, id: ObjectId): boolean {
  return isCopyingObject(view, id);
}

function ZoomSymbols({ symbols }: { symbols: readonly CardSymbolItem[] }) {
  if (symbols.length === 0) return null;
  return (
    <ul className="zoom-symbols" aria-label="Card symbols">
      {symbols.map((s) => (
        <li key={s.key} className="zoom-symbol-item" data-symbol={s.symbolId} data-tone={s.tone}>
          <span className={`overlay-badge zoom-symbol-badge${s.badgeText ? ' has-num' : ''}`} data-symbol={s.symbolId} data-tone={s.tone} aria-hidden="true">
            <SymbolGlyph id={s.symbolId} />
            {s.badgeText && <span className="overlay-badge-num">{s.badgeText}</span>}
          </span>
          <span className="zoom-symbol-copy">
            <span className="zoom-symbol-title">{s.title}</span>
            <span className="zoom-symbol-desc">{s.meaning}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Zoom({ zoom }: { zoom: ZoomState | null }) {
  const ctx = useBoard();
  const o = zoom ? ctx.view.objects[zoom.id] : undefined;
  if (!zoom || !o || isHidden(o)) return <div className="zoom zoom-empty" aria-hidden="true" />;
  const view = ctx.view;
  const def = defOf(view, o);
  const faceDown = isKnownFaceDown(o);
  const info = o.zone === 'battlefield' ? permanentInfo(view, o) : null;
  const tMarks = targetMarkers(view, ctx.targeted.get(o.id) ?? []);
  const pendingText = ctx.interaction.marks?.[o.id];
  const pMark: Marker[] = pendingText ? [{ key: 'prompt', kind: 'pending', text: pendingText, rule: 'Your choice in the current decision, not made yet' }] : [];
  const nameOf = (id: string) => targetName(view, id);
  // M6-11 (CR 708.5): another player's face-down permanent or spell has only the engine's pseudo-definition: the zoom shows the card back and what is public
  // (a 2/2 creature, how it came to be face down: CR 708.6), never a blank frame that looks like a card.
  if (faceDown && isFaceDownProfile(o)) {
    const chars = charsOf(view, o);
    const symbols = cardSymbolsOf({ view, obj: o, chars, info, nameOf, targetMarkers: tMarks, promptMark: pMark, hideRealFace: true });
    const overlay = info ? { ...overlayOf(o, null, 0, chars, info.isCreature), symbols } : null;
    const pt = chars?.power !== undefined && chars.toughness !== undefined ? ` It is a ${chars.power}/${chars.toughness} creature${chars.keywords.some((k) => k.keyword === 'ward') ? ' with ward {2}' : ''}.` : '';
    return (
      <div className={`zoom zoom-${zoom.side}`} aria-label="Card zoom">
        <div className="zoom-body">
          <div className="zoom-col">
            <div className="zoom-label">{objectName(view, o.id)}</div>
            <div className="zoom-card">
              <OwnerSleeve owner={o.owner}>{ctx.renderCard({ def: null, face: 0, chars: null, size: 'large', faceDown: true })}</OwnerSleeve>
              {hasOverlay(overlay) && <CardOverlay overlay={overlay} maxSymbols={99} />}
            </div>
            <div className="zoom-note">Face down: only {playerName(view, o.controller)} may look at it.{pt}</div>
          </div>
          <ZoomSymbols symbols={symbols} />
        </div>
      </div>
    );
  }
  const face = def ? shownFace(def, o) : 0;
  const own = o.controller === view.viewer;
  const how = faceDownHow(o);
  const chars = faceDown ? null : charsOf(view, o);
  const publicChars = faceDown ? charsOf(view, o) : chars;
  const symbols = cardSymbolsOf({ view, obj: o, chars: publicChars, info, nameOf, targetMarkers: tMarks, promptMark: pMark, hideRealFace: faceDown });
  const shownSymbolTitles = new Set(symbols.map((s) => s.title));
  const allLines = [...statusLines(view, o).filter((l) => !shownSymbolTitles.has(l.text)), ...currentCharsLines(o, def, chars, view.chars?.[o.id], copiedFaceOf(view, o)), ...mergedAbilityLines(view, o, chars), ...attachmentLines(view, o)];
  // What lasts on it ("+3/+3 until end of turn (Giant Growth)", "Can't block until end of turn"): the battlefield's marker strip is for screen readers only
  if (!faceDown && (o.zone === 'battlefield' || o.zone === 'exile')) allLines.push(...lastingMarkers(view, o).map((m) => ({ key: m.key, text: m.text, rule: m.rule ?? '' })));
  // where its static power/toughness bonus comes from (anthems, lords; CR 613.4c)
  if (!faceDown) allLines.push(...creatureSourceLines(view, o), ...ptSourceLines(view, o));
  // how close its "you win the game" condition is (CR 104.2a) and whether an ability word's condition is met (CR 207.2c): on the battlefield the marker
  // strip is for screen readers only, and a card in hand shows only its top edge, so the close-up shows them
  if (!faceDown && (o.zone === 'battlefield' || o.zone === 'hand')) allLines.push(...[...conditionMarkers(view, o), ...winMarkers(view, o)].map((m) => ({ key: m.key, text: `${m.icon ? `${m.icon} ` : ''}${m.text}`, rule: m.rule ?? '' })));
  // The picture shows the printed card: a permanent's current values go on it as on the battlefield (CR 208.3, 306.5b, 310.4b, 613.4), so a 0/0 Germ
  // token equipped to 12/12 reads 12/12 here too. Not on a face-down card's real face, whose values are the 2/2's (CR 708.2a).
  // CR 707.2, 708.2: the picture is the printed card; a permanent that copies another object (a face-down one too: no name, no subtypes) says what it is now
  const copied = o.zone === 'battlefield' && chars !== null && isCopying(view, o.id) ? copyLine(chars) : null;
  // Off the battlefield only the counters, as on the board's card (CR 122.1: counters are public; time counters on a suspended card in exile, CR 702.62a)
  const overlay = o.zone === 'battlefield' && !faceDown ? { ...overlayOf(o, def, face, chars, chars?.types.includes('Creature') === true, isCopying(view, o.id)), symbols } : o.zone !== 'battlefield' && Object.values(o.counters ?? {}).some((n) => n > 0) ? overlayOf(o, def, face, null, false) : null;
  const copyOf = copied ? copyEffectText(view, o) : null;
  const currentTypes = o.zone === 'battlefield' && !faceDown ? changedTypeLine(chars, copiedFaceOf(view, o)?.typeLine ?? def?.faces[face]?.typeLine) : null;
  allLines.push(...overlayLines(overlay));
  const lines = zoomStatusLines(allLines, currentTypes);
  const meld = meldResultOf(view, o, def);
  // a spell or ability on the stack: what it does, to whom, and what it counts (the pile on the table shows only the cards)
  const onStack = o.zone === 'stack' ? stackItems(view) : [];
  const stackAt = onStack.findIndex((i) => i.id === o.id);
  return (
    <div className={`zoom zoom-${zoom.side}`} aria-label="Card zoom">
      <div className="zoom-body">
        <div className="zoom-col">
          {!faceDown && isTokenCopy(o, def) && <div className="zoom-label zoom-token">Token copy of {def?.name ?? 'a card'}</div>}
          {copied && <div className="zoom-label zoom-copy">{copied}</div>}
          {copied && copyOf !== null && <div className="zoom-label zoom-copy-of">{copyOf}</div>}
          {faceDown && (
            <div className="zoom-label">
              {/* CR 708.5: its controller may look at it, and a player an effect lets look at it; CR 708.9: everybody sees it once it is revealed (the end of the game); a replay's open view shows it */}
              {own ? 'Face down (only you can see it)' : view.open === true ? 'Face down (shown in the open view)' : view.result ? 'Face down, revealed' : 'Face down (you may look at it)'}
              {how ? ` (${how})` : ''}: {def?.name ?? 'a card'}
            </div>
          )}
          <div className="zoom-card">
            <OwnerSleeve owner={o.owner}>{ctx.renderCard({ def, face, chars, size: 'large', faceDown: o.faceDown === true, owner: o.owner, ...levelOf(def, o) })}</OwnerSleeve>
            {hasOverlay(overlay) && <CardOverlay overlay={overlay} maxSymbols={99} />}
          </div>
          {/* The Scryfall picture's artist, under the picture, never on it */}
          <BoardCredit def={def} face={face} className="zoom-credit" owner={o.owner} />
          {/* The picture shows the printed type line: a permanent whose types an effect changed (CR 205.1, 305.7, 613.1d) shows its current ones */}
          {currentTypes !== null && <div className="zoom-note zoom-types">Now: {currentTypes}</div>}
          {/* A partly automated card, in any zone (the battlefield too): it may not work as written */}
          <PartialWarning level={faceDown ? null : def?.automation.level} className="zoom-warning" />
          {stackAt >= 0 && (
            <div className="zoom-stack" aria-label="On the stack">
              <StackItemDetails item={onStack[stackAt]!} top={stackAt === 0} />
            </div>
          )}
          {lines.length > 0 && (
            <ul className="zoom-status" aria-label="Status">
              {lines.map((l) => {
                const cleanRule = stripRuleCitations(l.rule);
                return (
                  <li key={l.key} title={cleanRule || undefined}>
                    {l.text}
                    {/* The rule note on screen: hover text never shows (app/noHoverText.ts) */}
                    {cleanRule !== '' && <span className="zoom-status-rule">{cleanRule}</span>}
                  </li>
                );
              })}
            </ul>
          )}
          {/* M6-11 (CR 712.1, 712.8): a double-faced card shows its other face too, so a player can read the face that is not up */}
          {def && !faceDown && doubleFaced(view, o, def) && (
            <div className="zoom-other" aria-label={`Other face: ${def.faces[1 - face]?.name ?? ''}`}>
              <div className="zoom-other-label">{face === 1 ? 'Front face' : 'Back face'}</div>
              <div className="zoom-card zoom-card-other">{ctx.renderCard({ def, face: 1 - face, chars: null, size: 'large', faceDown: false, owner: o.owner })}</div>
              {/* The other face's own artist */}
              <BoardCredit def={def} face={1 - face} className="zoom-credit" owner={o.owner} />
            </div>
          )}
          {/* CR 712.4, 701.42a: a meld card's back is half of the card it melds into with its partner: the zoom shows that card */}
          {meld && (
            <div className="zoom-other zoom-meld" aria-label={`Melds into: ${meld.result.name}`}>
              <div className="zoom-other-label">With {meld.partner}, melds into {meld.result.name}</div>
              <div className="zoom-card zoom-card-other">{ctx.renderCard({ def: meld.result, face: 0, chars: null, size: 'large', faceDown: false, owner: o.owner })}</div>
              <BoardCredit def={meld.result} face={0} className="zoom-credit" owner={o.owner} />
            </div>
          )}
        </div>
        <ZoomSymbols symbols={symbols} />
      </div>
    </div>
  );
}

/**
 * A hand card's zoom opened by keyboard focus must not stay over the board once the pointer moves away: while a
 * zoom is shown it closes when the pointer moves anywhere but its card (also when it was opened by focus, or when the card's element went away with
 * a re-render, so no mouseleave came), on Escape, and on a press anywhere else. Escape is not consumed: it keeps its meaning for the prompt (cancel,
 * CR 734.1) and the zone viewer. Window capture listeners, so a handler that stops the event on its way down cannot keep a zoom open.
 */
function useZoomDismiss(shown: boolean, anchor: { readonly current: Element | null }, close: () => void): void {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!shown) return;
    const away = (e: Event) => {
      const a = anchor.current;
      if (!a || !a.isConnected || !(e.target instanceof Node)) {
        closeRef.current();
        return;
      }
      if (a.contains(e.target)) return;
      // OwnHand manages hover/zoom across overlapping hand cards directly; don't let capture-phase dismiss kill zoom while the pointer stays inside the same hand.
      const ownHand = a.closest('.hand-own');
      if (ownHand && e.type !== 'pointerdown' && e.type !== 'mousedown' && ownHand.contains(e.target)) return;
      closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    const events = ['pointermove', 'mousemove', 'pointerdown', 'mousedown'] as const;
    for (const type of events) window.addEventListener(type, away, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      for (const type of events) window.removeEventListener(type, away, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [shown, anchor]);
}

interface TouchZoom {
  /** The last pointer was a finger (a mouse, a pen or a key ends it). */
  active: boolean;
  /** A finger is on the screen. */
  down: boolean;
  timer: number;
  /** This touch opened a zoom: the click the browser sends when it lifts is not a tap on the card. */
  held?: boolean;
  /** Where the finger went down. */
  x?: number;
  y?: number;
}

/** How far a finger may move before it is a drag, not a hold. */
const TOUCH_SLOP_PX = 8;

/** How long a finger stays on a card before its zoom opens. */
export const TOUCH_ZOOM_MS = 350;

/** The card a finger is on: a card on the table, in a hand, on the stack or on a stage, or a prompt chip or a log line's card name naming one. */
function touchedCard(target: EventTarget | null, view: GameView): { id: string; el: Element } | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest('[data-object-id], [data-table-stack-id], [data-stage-id], .prompt-chip[data-id], .log-card[data-log-object-id]');
  if (!(el instanceof HTMLElement) || el.dataset.face === 'down') return null;
  const id = el.dataset.objectId ?? el.dataset.tableStackId ?? el.dataset.stageId ?? el.dataset.id ?? el.dataset.logObjectId;
  const o = id ? view.objects[id] : undefined;
  // a card back (another player's hand, a hidden card) has nothing to show large, as with the mouse
  return id && o && !isHidden(o) ? { id, el } : null;
}

/**
 * The zoom on a touch screen: a tap is an action (choose, cast, attack), never a zoom, so no zoom is left over the table and the prompt's buttons after it;
 * a finger held on a card shows the card large until it lifts or moves off the card.
 */
function useTouchZoom(
  touch: { current: TouchZoom },
  board: { current: HTMLElement | null },
  setZoom: (id: ObjectId | null, anchor?: Element | null) => void,
  store: ZoomStore,
  view: { current: GameView },
): void {
  useEffect(() => {
    const t = touch.current;
    const stop = () => {
      window.clearTimeout(t.timer);
      t.down = false;
    };
    const down = (e: PointerEvent) => {
      t.held = false;
      if (e.pointerType !== 'touch') {
        t.active = false;
        return;
      }
      t.active = true;
      t.down = true;
      t.x = e.clientX;
      t.y = e.clientY;
      window.clearTimeout(t.timer);
      if (store.get() !== null) setZoom(null);
      const hit = board.current && e.target instanceof Node && board.current.contains(e.target) ? touchedCard(e.target, view.current) : null;
      if (!hit) return;
      t.timer = window.setTimeout(() => {
        if (!t.down || !hit.el.isConnected) return;
        t.held = true;
        setZoom(hit.id, hit.el);
      }, TOUCH_ZOOM_MS);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      stop();
      if (store.get() !== null) setZoom(null);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
        t.active = false;
        return;
      }
      // a finger that moves is a drag (a hand card being moved, a scroll), not a hold
      if (e.pointerType === 'touch' && t.down && Math.hypot(e.clientX - (t.x ?? e.clientX), e.clientY - (t.y ?? e.clientY)) > TOUCH_SLOP_PX) {
        window.clearTimeout(t.timer);
        t.held = false;
        if (store.get() !== null) setZoom(null);
      }
    };
    // Lifting a finger that held a card to read it is not a tap on it: the click it sends does nothing (no card played, chosen or cast).
    const click = (e: MouseEvent) => {
      if (!t.held) return;
      t.held = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const key = () => {
      t.active = false;
    };
    // A held finger shows the zoom, not the browser's own long-press menu.
    const menu = (e: Event) => {
      if (t.down && store.get() !== null) e.preventDefault();
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    window.addEventListener('pointermove', move, true);
    window.addEventListener('keydown', key, true);
    window.addEventListener('contextmenu', menu, true);
    window.addEventListener('click', click, true);
    return () => {
      stop();
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('contextmenu', menu, true);
      window.removeEventListener('click', click, true);
    };
  }, [touch, board, setZoom, store, view]);
}

/** The zoom's state, outside the board's React state: only `ZoomHost` subscribes to it. */
class ZoomStore {
  private value: ZoomState | null = null;
  private readonly listeners = new Set<() => void>();
  readonly get = (): ZoomState | null => this.value;
  readonly subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  set(next: ZoomState | null): void {
    this.value = next;
    for (const l of [...this.listeners]) l();
  }
}

/** Shows the zoom and closes it when the pointer goes elsewhere; the only part of the board that draws again as the pointer moves over cards. */
function ZoomHost({ store, anchor, shown }: { store: ZoomStore; anchor: { current: Element | null }; shown: { current: ObjectId | null } }) {
  const ctx = useBoard();
  const zoom = useSyncExternalStore(store.subscribe, store.get);
  const o = zoom ? ctx.view.objects[zoom.id] : undefined;
  useZoomDismiss(o !== undefined && !isHidden(o), anchor, () => {
    anchor.current = null;
    shown.current = null;
    store.set(null);
    ctx.interaction.onObjectHover?.(null);
  });
  return <Zoom zoom={zoom} />;
}

function Reminders({ view }: { view: GameView }) {
  if (view.reminders.length === 0) return null;
  return (
    <section className="reminders" aria-label="Reminders">
      <h2 className="panel-title">Reminders</h2>
      <p className="muted reminders-note">The game does not do these: apply them by hand.</p>
      <ul>
        {view.reminders.map((r) => (
          <li key={r.id} className="reminder">
            <strong>{r.sourceName}</strong> ({playerName(view, r.controller)}): {r.text}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ResultBanner({ view }: { view: GameView }) {
  if (!view.result) return null;
  const w = view.result.winner;
  return (
    <div className="result-banner" role="status">
      {w === null ? 'The game is a draw' : `${playerName(view, w)} wins`} ({gameResultWhy(view, view.result)})
    </div>
  );
}

/**
 * The reason under Victory or Defeat: the engine's (the last player remaining, an effect that wins), except that the one player at the screen who lost is
 * told how (CR 104.3a: "You conceded"; CR 704.5a-c, 704.6c: the loss reason), since the engine's reason names only the winner. Pure.
 */
export function resultWhy(view: Pick<GameView, 'players' | 'result'>, loser: string | null): string {
  const reason = view.result?.reason ?? '';
  const me = loser === null ? undefined : view.players.find((p) => p.id === loser);
  if (!me) return reason;
  if (me.conceded) return 'You conceded';
  if (me.lostReason && !/won the game$/.test(me.lostReason)) return `You lost: ${yourLossReason(me.lostReason)}`;
  return reason;
}

/**
 * The end of the game (CR 104), Arena style: the result crosses the whole table in big 3D letters (Victory or Defeat for the player at the screen) over a
 * dimmed board. It is decoration (the result banner and the game-over panel say it to screen readers) and takes no clicks; folding the game-over panel
 * ("Show the board", which marks itself `data-result="folded"`) clears it so the final position can be studied.
 *
 * It sounds once as it appears: victory or defeat for the one player at this screen, otherwise (a draw, or a hot-seat game where both sit here) the
 * neutral end. After the final blow it waits for that blow's crash to land (the animator shows the screen about 0.7 s after it already).
 */
function ResultScreen({ view, seats }: { view: GameView; seats: readonly string[] | undefined }) {
  const w = view.result?.winner ?? null;
  // The one player at this screen (against the computer, or online); in hot-seat both sit here, so the screen names the winner instead.
  const me = seats ? (seats.length === 1 ? seats[0]! : null) : view.viewer;
  const tone = w === null ? 'draw' : me === null ? 'neutral' : w === me ? 'win' : 'lose';
  const over = view.result !== null;
  const heard = useRef(false);
  useEffect(() => {
    if (!over || heard.current) return;
    heard.current = true;
    const blow = soundClock.since('game.finalBlow');
    gameSfx(tone === 'win' ? 'game.victory' : tone === 'lose' ? 'game.defeat' : 'game.drawn', blow < 700 ? { delay: (700 - Math.max(0, blow)) / 1000 } : {});
  }, [over, tone]);
  if (!view.result) return null;
  const title = w === null ? 'Draw' : me === null ? `${playerName(view, w)} wins` : w === me ? 'Victory' : 'Defeat';
  return (
    <div className={`result-screen result-${tone}`} aria-hidden="true">
      <div className="result-hero">
        <Logo3D size={72} track="window" />
        <span className="result-word">{title}</span>
        <span className="result-sub">
          {tone === 'neutral' ? gameResultWhy(view, view.result) : `${w === null ? 'The game is a draw' : `${playerName(view, w)} wins`} · ${tone === 'lose' ? resultWhy(view, me) : gameResultWhy(view, view.result)}`}
        </span>
      </div>
    </div>
  );
}

/**
 * A phone (held upright, up to 700px wide, where board.css puts the rail under the table; or sideways, a window under 500px high): the table is too short for a plate of
 * action buttons beside the piles, the hand under them and the viewer's battlefield above. There the prompt keeps its buttons (PromptActions.tsx draws
 * them in the prompt, pinned at the bottom of the rail, which ends at the window's bottom edge) and the table keeps its height for the cards.
 */
export const PHONE_ACTIONS_QUERY = '(max-width: 700px), (max-height: 500px)';
export const LAPTOP_ACTIONS_QUERY = '(max-height: 900px)';

function subscribeMedia(query: string) {
  return (onChange: () => void) => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
    const mq = window.matchMedia(query);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  };
}
const subscribePhone = subscribeMedia(PHONE_ACTIONS_QUERY);
const subscribeLaptop = subscribeMedia(LAPTOP_ACTIONS_QUERY);

function isPhone(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(PHONE_ACTIONS_QUERY).matches;
}

function isLaptop(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(LAPTOP_ACTIONS_QUERY).matches;
}

export function GameBoard({
  view: base, legalActions = NO_ACTIONS, interaction = {}, renderCard = defaultCardRenderer, useArtist = noArtist, prompt, pacer, animationScale = 1, cardsMayOverlap = false, seats,
  tableLayout, onTableLayout, cameraFollow = true, sleeves = NO_SLEEVES,
  handOrders: keptHandOrders,
}: GameBoardProps) {
  const [staged, setStaged] = useState<StagedStack | null>(null);
  const view = useMemo(() => withStaged(base, staged), [base, staged]);
  // The animator's stage() resolves once the staged objects are drawn (it measures them next).
  const stagedDrawn = useRef<(() => void) | null>(null);
  const stagedNow = useRef<StagedStack | null>(null);
  useLayoutEffect(() => {
    stagedDrawn.current?.();
    stagedDrawn.current = null;
  }, [staged]);
  const stage = useCallback(
    (s: StagedStack | null) =>
      new Promise<void>((resolve) => {
        if (stagedNow.current === s) return resolve();
        stagedNow.current = s;
        stagedDrawn.current?.();
        stagedDrawn.current = resolve;
        setStaged(s);
      }),
    [],
  );
  const [focusStack, setFocusStack] = useState<ObjectId | null>(null);
  // The zoom lives in its own store, read only by <ZoomHost>: pointing at a card must not draw the whole board again.
  const [zoomStore] = useState(() => new ZoomStore());
  const [openZone, setOpenZone] = useState<string | null>(null);
  const [zoneLayer, setZoneLayer] = useState<HTMLDivElement | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);
  const [stageSlot, setStageSlot] = useState<HTMLDivElement | null>(null);
  const phone = useSyncExternalStore(subscribePhone, isPhone, () => false);
  const shortTable = useSyncExternalStore(subscribeLaptop, isLaptop, () => false);
  const slots = useMemo(() => ({ actions: phone ? null : actionsSlot, stage: stageSlot, cardsMayOverlap, shortTable }), [phone, shortTable, actionsSlot, stageSlot, cardsMayOverlap]);
  const [ownHandOrders] = useState(() => new Map<string, ObjectId[]>());
  const handOrders = keptHandOrders ?? ownHandOrders;
  // The element the zoom belongs to (the card under the pointer or with the keyboard focus): outside the React state, the dismiss listeners only read it.
  const zoomAnchor = useRef<Element | null>(null);
  // A zoom opening on a new card is heard (softly; sweeping the pointer over a row of cards makes one sound per ZOOM_SOUND_MS, not one per card).
  const zoomSound = useRef(new RateLimit(ZOOM_SOUND_MS));
  const zoomedId = useRef<ObjectId | null>(null);
  const touch = useRef<TouchZoom>({ active: false, down: false, timer: 0 });
  const setZoom = useCallback((id: ObjectId | null, anchor?: Element | null) => {
    // A touch screen: the mouse events a browser sends after a tap never open the zoom; only a finger held on a card does (useTouchZoom).
    if (id !== null && touch.current.active && !touch.current.down) return;
    // While a finger holds a card open, the mouse events a browser makes up when the page under its last tap moves (a mouseleave) do not close it.
    if (id === null && touch.current.down && touch.current.held) return;
    zoomAnchor.current = id === null ? null : anchor ?? null;
    if (id !== null && id !== zoomedId.current && zoomSound.current.take()) gameSfx('card.zoom');
    zoomedId.current = id;
    zoomStore.set(id === null ? null : { id, side: zoomSide(anchor) });
  }, [zoomStore]);
  const viewNow = useRef(view);
  viewNow.current = view;
  useTouchZoom(touch, boardRef, setZoom, zoomStore, viewNow);
  const { playable, manaOnly, byHand } = useMemo(() => playableObjects(legalActions), [legalActions]);
  const selectable = useMemo(() => new Set(interaction.selectable ?? EMPTY), [interaction.selectable]);
  const selected = useMemo(() => new Set(interaction.selected ?? EMPTY), [interaction.selected]);
  const targeted = useMemo(() => targetedBy(view), [view]);
  // Nobody sits at this screen (a replay): the view's player is not the person watching.
  const watching = seats !== undefined && seats.length === 0;
  // The seat at the bottom stays put while a hot-seat hand-off plays out on the spectator view (the cover comes right after). Watching a view of no player
  // (a replay's Public or All cards view) from the start, the first seat sits at the bottom: the table does not turn around at every turn.
  const lastViewer = useRef<string | null>(null);
  if (view.viewer !== null) lastViewer.current = view.viewer;
  // The permanents that arrived since the player at this screen last made a choice (arrivals.ts): marked "New" on the table. None in a replay.
  const [arrivals] = useState(() => new ArrivalTracker());
  const me = watching ? null : lastViewer.current;
  const arrived = useMemo(() => arrivals.update(base, me), [arrivals, base, me]);
  // One context value per change of what it holds: a draw of the board for another reason does not make every card on it draw again.
  const ctx = useMemo<BoardContextValue>(
    () => ({ view, renderCard, useArtist, legalActions, playable, manaOnly, byHand, selectable, selected, targeted, focusStack, setFocusStack, setZoom, openZone, setOpenZone, zoneLayer, interaction, handOrders, watching, arrived }),
    [view, renderCard, useArtist, legalActions, playable, manaOnly, byHand, selectable, selected, targeted, focusStack, setZoom, openZone, zoneLayer, interaction, handOrders, watching, arrived],
  );
  const { bottom, top } = seating(view, lastViewer.current ?? (watching ? (view.players[0]?.id ?? null) : null));
  // M12-4a: the table's layout (a game with three or four players; a two-player game is always today's board).
  const settings = useSettings();
  const setting = tableLayout ?? settings.tableLayout;
  const layout: BoardLayout = boardLayout(view, setting);
  const changeLayout = useCallback((l: TableLayout) => (onTableLayout ? onTableLayout(l) : settingsStore().update({ tableLayout: l })), [onTableLayout]);
  const layoutSwitch = layout === 'duel' ? null : <LayoutSwitch layout={setting} onChange={changeLayout} />;
  const zoomOpen = useCallback(() => zoomStore.get() !== null, [zoomStore]);
  const [reducedMotion] = useState(prefersReducedMotion);
  // The "one focused opponent" layout (5.2): the focus follows the turn and whoever attacks or targets the viewer; a clicked strip holds it until that changes.
  const [picked, setPicked] = useState<{ player: string; over: string | null } | null>(null);
  const focused = layout === 'focused' ? focusedOpponent(view, bottom.id, picked) : null;
  const pickFocus = useCallback((id: string) => setPicked({ player: id, over: autoFocus(view, bottom.id) }), [view, bottom.id]);
  // The pacer waits for each new view to be on screen before the second half of its animation.
  useLayoutEffect(() => {
    pacer?.committed(base);
  }, [pacer, base]);
  // The table's emblem and beam sit on the band between the two sides (--midline), wherever the rows put it; top seat strips scale down if wider than their column.
  const mainRef = useRef<HTMLDivElement>(null);
  const strips = layout === 'shared' ? '' : stripKey(view, legalActions.length);
  useLayoutEffect(() => {
    if (layout === 'shared') return;
    fitSeats(mainRef.current);
  }, [layout, strips, top.length, focused]);
  useLayoutEffect(() => {
    const main = mainRef.current;
    const middle = main?.querySelector<HTMLElement>('.board-middle');
    if (!main || !middle) return;
    const place = () => {
      fitSeats(main);
      const m = main.getBoundingClientRect();
      const b = middle.getBoundingClientRect();
      if (m.height > 0) main.style.setProperty('--midline', `${Math.round(b.top - m.top + b.height / 2)}px`);
    };
    place();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(place);
    ro.observe(main);
    ro.observe(middle);
    const topEl = main.querySelector('.board-top');
    if (topEl) ro.observe(topEl);
    return () => ro.disconnect();
  }, [layout]);
  const started = view.turn.number > 0;
  return (
    <PlayerSleevesContext.Provider value={sleeves}>
      <BoardContext.Provider value={ctx}>
        <div
          className="game-board"
          ref={boardRef}
          style={railStyle(settings.railWidth, settings.railPromptShare)}
          data-viewer={view.viewer ?? 'spectator'}
          data-step={view.turn.step}
          data-active={started ? (view.turn.activePlayer === view.viewer ? 'me' : 'them') : 'none'}
          data-overlap={cardsMayOverlap ? 'yes' : 'no'}
          data-seats={top.length + 1}
          data-layout={layout}
          data-over={view.result ? '' : undefined}
          data-decision={view.pending && decidingPlayer(view.pending) === view.viewer ? view.pending.kind : undefined}
          data-zone={openZone ?? undefined}
        >
          {/* The table makes its own sounds (zoom, picks, piles, drag): the page's generic click and hover sounds stay out of it (audio/uiSounds.ts). */}
          <div className="board-main" ref={mainRef} data-sfx-scope="manual">
            <ArenaBackdrop />
            {layout === 'shared' ? (
              <SharedTable
                key={lastViewer.current ?? 'none'}
                viewer={lastViewer.current}
                actionsSlot={setActionsSlot}
                zoomOpen={zoomOpen}
                reduced={reducedMotion || !cameraFollow}
                banner={<ResultBanner view={view} />}
                overlap={cardsMayOverlap}
                layoutSwitch={layoutSwitch}
              />
            ) : (
              <div className="arena-stage" data-fx="arena">
                <canvas className="fx-under" data-fx="under" aria-hidden="true" />
                <TargetArrows />
                {layout === 'focused' ? (
                  <div className="board-top board-top-focused">
                    <div className="opponent-strips">
                      {top
                        .filter((p) => p.id !== focused)
                        .map((p) => (
                          <OpponentStrip key={p.id} player={p} onFocus={pickFocus} />
                        ))}
                    </div>
                    {top
                      .filter((p) => p.id === focused)
                      .map((p) => (
                        <TopSide key={p.id} player={p} />
                      ))}
                  </div>
                ) : (
                  <div className="board-top">
                    {top.map((p) => (
                      <TopSide key={p.id} player={p} />
                    ))}
                  </div>
                )}
                <div className="board-middle">
                  <ResultBanner view={view} />
                  <CenterLine />
                </div>
                <div className="board-bottom">
                  <BottomSide player={bottom} own={view.viewer === bottom.id || view.open === true} actionsSlot={setActionsSlot} />
                </div>
                <TableStack overlap={cardsMayOverlap} />
                {layoutSwitch && <div className="table-chips table-chips-flat">{layoutSwitch}</div>}
              </div>
            )}
            {/* A decision drawn large over the table (the opening hand, assigning combat damage): the prompt fills it (prompts/stage.tsx). */}
            <div className="decision-stage" ref={setStageSlot} />
            {/* The open graveyard, exile or command zone viewer (ZoneViewer.tsx), over the whole table: the result and the log below too (board.css) */}
            <div className="zone-layer" ref={setZoneLayer} />
            <ResultScreen view={view} seats={seats} />
            <ZoomHost store={zoomStore} anchor={zoomAnchor} shown={zoomedId} />
            <TapExplain view={view} />
            {logOpen && <GameLog onClose={() => setLogOpen(false)} />}
          </div>
          {/* Phase control sits at the very top of the rail, followed by the log button/reminders, and the prompt takes the rest. */}
          <aside className="board-side" aria-label="Turn controls and prompt">
            {/* The player sizes the rail's width at its left edge (RailResize.tsx) */}
            <RailWidthHandle board={boardRef} width={settings.railWidth} share={settings.railPromptShare} />
            <PhaseBar />
            <div className="rail-top">
              <LogButton open={logOpen} onToggle={() => setLogOpen((o) => !o)} />
              <Reminders view={view} />
              <LogAnnouncer view={view} />
            </div>
            <div className="board-prompt" {...(prompt !== undefined ? { role: 'region', 'aria-label': 'Prompt' } : {})}>
              <PromptSlotsContext.Provider value={slots}>{prompt}</PromptSlotsContext.Provider>
            </div>
          </aside>
          <FxLayer pacer={pacer} scale={animationScale} stage={stage} watching={watching} />
        </div>
      </BoardContext.Provider>
    </PlayerSleevesContext.Provider>
  );
}
