/**
 * Graveyard, exile and command zone viewers (CR 404, 406, 408): a button with the card count that opens a list of the cards, top first. These zones are public
 * (CR 400.2), except face-down exiled cards, which only their controller may look at (CR 406.3, 708): `CardSlot` draws whatever the view hides as a back.
 * RPL-2: in a replay's open view, where nothing is hidden, every library is one too, its cards in order (board/PlayerPanel.tsx, replays design 6).
 *
 * The button also says when the zone holds cards the player can use now (flashback, escape, unearth, foretell ...: CR 117.1, 702.34) or pick in the current
 * decision (targets in a graveyard, CR 115.1), so they are found without opening it. In the viewer's own graveyard, a card with a way to be cast or used from
 * there that can't be used right now (a flashback sorcery during combat, unearth "only as a sorcery", a cost that can't be paid) says why under the card
 * (engine `graveyardWaits`, CR 307.1, 602.5d), so it is not taken for a card the game forgot; the viewer's own exile does the same for a card foretold or
 * plotted this turn, or one an effect lets them cast whose time or cost doesn't allow it now (engine `exileWaits`, CR 702.143a, 702.170d). The viewer is a modal dialog: one at a time (the open one is board
 * state), focus stays inside, Escape or the backdrop closes it, and focus returns to its button. Opening and closing it are heard (ui.open, ui.close).
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { exileWaits, graveyardWaits, type GameView, type ObjectId, type PlayerId } from '@openmtg/engine';
import { gameSfx } from '../game/sound';
import { useBoard } from './context';
import { CardSlot } from './CardSlot';
import { cardCount, charsOf, defOf, isHidden, isKnownFaceDown, playerName, shownFace, objectName } from './model';
import { exileStatusLines, exiledCastableBy, preparedCopyOf } from '../cards/objectStatus';
import { exilePermitLines } from './ExilePlayNotice';

export interface ZoneViewerProps {
  /** "Graveyard", "Exile", "Command", or "Library" (a replay's open view only). */
  title: string;
  ownerName: string;
  /** Cards top first. */
  ids: readonly ObjectId[];
  rule: string;
  /** Unique on the board (the open viewer is remembered by it). */
  zoneKey: string;
  /** Draw the button as a pile of cards with the top card (the fx layer flies cards into it). */
  pile?: 'graveyard' | 'exile' | 'command' | 'library';
  playerId?: string;
}

/** Short pile labels (the full name is in the button's accessible name and tooltip). */
const SHORT: Record<string, string> = { Graveyard: 'Grave', Exile: 'Exile', Command: 'Cmd', Library: 'Lib' };

/**
 * The top card of a public pile as a small picture inside the pile button (only a picture: the button is the control). Also the top card of the
 * viewer's library while they may look at it (CR 401.5, board/PlayerPanel.tsx#Piles); a card the view hides is drawn as a back.
 */
export function PileTop({ id }: { id: ObjectId | undefined }) {
  const { view, renderCard } = useBoard();
  const o = id ? view.objects[id] : undefined;
  if (!o)
    return (
      <span className="pile-art is-empty" aria-hidden="true">
        <span className="pile-empty" />
      </span>
    );
  const hidden = isHidden(o) || isKnownFaceDown(o);
  const def = hidden ? null : defOf(view, o);
  return (
    <span className="pile-art" aria-hidden="true">
      {renderCard({ def, face: def ? shownFace(def, o) : 0, chars: hidden ? null : charsOf(view, o), size: 'small', faceDown: o.faceDown === true, owner: o.owner })}
    </span>
  );
}

/** Zones whose order a player may need to know, listed top first. */
const ORDERED: ReadonlySet<string> = new Set(['Graveyard', 'Library']);

/** Keywords that let a card be cast or used from a graveyard (CR 702.34a, 702.138a, 702.81a, 702.133a, 702.84a, 702.128a, 702.129a, 702.146a, 702.141a). */
const GAINED_WAYS: ReadonlySet<string> = new Set(['flashback', 'escape', 'retrace', 'jump-start', 'unearth', 'embalm', 'eternalize', 'disturb', 'encore', 'mayhem']);
/** From this many cards a viewer has a find box (a big graveyard runs over several rows). */
export const FIND_FROM = 8;

/** The words a card is found by in the viewer: its name and its type line (supertypes, card types, subtypes); a hidden card only by its placeholder name. */
function findWords(view: ReturnType<typeof useBoard>['view'], id: ObjectId): string {
  const o = view.objects[id];
  const c = o && !isHidden(o) && !isKnownFaceDown(o) ? charsOf(view, o) : null;
  return [objectName(view, id), ...(c?.supertypes ?? []), ...(c?.types ?? []), ...(c?.subtypes ?? [])].join(' ').toLowerCase();
}

const FOCUSABLE = 'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * The players who may still cast cards of another player's exile pile, with how many each (CR 702.143e, 702.170d, 716.3d, 702.185a, 701.65a, 723.3c,
 * 611.2a): an effect's permission counts for the player it names (`permit:<player>` lines), the other lines for the pile's owner, an adventure for the player
 * who cast it. The viewer is "you"; a card the viewer can play now is already counted as playable.
 */
function exileCasterCounts(view: GameView, ids: readonly ObjectId[], owner: PlayerId, playable: ReadonlySet<ObjectId>): [string, number][] {
  const counts = new Map<PlayerId, number>();
  for (const id of ids) {
    const o = view.objects[id];
    if (!o) continue;
    const who = new Set<PlayerId>();
    for (const line of exileStatusLines(view, o, isHidden(o))) {
      if (line.key.startsWith('permit:')) who.add(line.key.slice('permit:'.length) as PlayerId);
      else if (line.key === 'adventure') who.add(typeof (o.chosen as Record<string, unknown> | undefined)?.['adventurer'] === 'string' ? ((o.chosen as Record<string, unknown>)['adventurer'] as PlayerId) : owner);
      else who.add(owner);
    }
    if (who.size === 0 && preparedCopyOf(view, o) !== null) who.add(owner);
    for (const p of who) if (!(p === view.viewer && playable.has(id))) counts.set(p, (counts.get(p) ?? 0) + 1);
  }
  return [...counts].map(([p, n]): [string, number] => [p === view.viewer ? 'you' : playerName(view, p), n]);
}

export function ZoneViewer({ title, ownerName, ids, rule: _rule, zoneKey, pile, playerId }: ZoneViewerProps) {
  const board = useBoard();
  const open = board.openZone === zoneKey;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  /** Set while closing: returning focus to the button must not be pulled back into the dialog. */
  const closing = useRef(false);
  const label = `${ownerName}'s ${title.toLowerCase()}`;

  const playable = ids.filter((id) => board.playable.has(id) || board.manaOnly.has(id)).length;
  // a playable card is also clickable (selectable) while the player has priority: counted once, as playable, so no question seems to wait
  const choosable = ids.filter((id) => (board.selectable.has(id) || board.selected.has(id)) && !board.playable.has(id) && !board.manaOnly.has(id)).length;
  // another player's exile: how many of its cards that player (not the viewer or a third player: Praetor's Grasp, Gonti) may still cast from there (foretold, face down included, plotted, on an adventure, warped,
  // airbent, a prepare spell's copy: CR 702.143e, 702.170d, 716.3d, 702.185a, 701.65a, 723.3c), so a waiting card is seen without opening the pile
  // CR 611.2a: a card another player may cast because an effect lets them (Praetor's Grasp, Gonti) is counted for that player, not for the pile's owner
  // the viewer's own pile: only the cards another player may cast there are counted (the viewer's own are counted as playable)
  const own = playerId === board.view.viewer;
  const casters = title === 'Exile' && playerId !== undefined ? exileCasterCounts(board.view, ids, playerId as PlayerId, board.playable).filter(([who]) => !own || who !== 'you') : [];
  const flags = [playable > 0 ? `${playable} playable` : null, choosable > 0 ? `${choosable} to choose` : null, ...casters.map(([who, n]) => `${n} ${who} may cast`)].filter((x): x is string => x !== null);

  const { view } = board;
  const ownGraveyard = open && title === 'Graveyard' && playerId !== undefined && playerId === view.viewer && !view.result && view.pending !== null;
  const ownExile = open && title === 'Exile' && playerId !== undefined && playerId === view.viewer && !view.result && view.pending !== null; // foretold or plotted this turn, an adventure or a permitted card that waits (CR 702.143a, 702.170d)
  const waits = useMemo(() => {
    if (!ownGraveyard && !ownExile) return new Map<ObjectId, string>();
    try {
      if (ownExile) return exileWaits(view, playerId!);
      return graveyardWaits(view, playerId!);
    } catch {
      return new Map<ObjectId, string>();
    }
  }, [ownGraveyard, ownExile, view, playerId]);

  // a way to cast or use a card from the graveyard that an effect gave it (Snapcaster Mage, Past in Flames: CR 702.34a, 613.1f): the picture shows only the
  // printed text, so each player sees which cards in any graveyard can be cast from there now
  const gained = useMemo(() => {
    const out = new Map<ObjectId, string[]>();
    if (!open || title !== 'Graveyard') return out;
    for (const id of ids) {
      const o = view.objects[id];
      const def = o ? defOf(view, o) : null;
      const chars = o && def ? charsOf(view, o) : null;
      if (!o || !def || !chars) continue;
      const printed = new Set(def.faces.flatMap((f) => f.abilities.flatMap((a) => (a.kind === 'keyword' ? [a.keyword] : []))));
      const ways = [...new Set(chars.keywords.map((k) => k.keyword).filter((k) => GAINED_WAYS.has(k) && !printed.has(k)))];
      if (ways.length > 0) out.set(id, ways);
    }
    return out;
  }, [open, title, ids, view]);
  // A big pile: find a card by name or type, or show only the cards usable now
  const [find, setFind] = useState('');
  const [usableOnly, setUsableOnly] = useState(false);
  const findable = ids.length >= FIND_FROM;
  const usableIds = ids.filter((id) => board.playable.has(id) || board.manaOnly.has(id) || board.selectable.has(id) || board.selected.has(id));
  const query = find.trim().toLowerCase();
  const shown = !findable ? ids : ids.filter((id) => (!usableOnly || usableIds.includes(id)) && (query === '' || findWords(view, id).includes(query)));
  // a card the viewer may play from this exile for a time (impulse: "this turn", "until the end of your next turn"): said under the card, as the notice above
  // the prompt says it, since the open viewer covers that notice (CR 611.2c)
  const permits = useMemo(() => (open && title === 'Exile' ? exilePermitLines(view, view.viewer) : new Map<ObjectId, string>()), [open, title, view]);

  const { setOpenZone } = board;
  useEffect(() => {
    if (!open) return;
    setFind('');
    setUsableOnly(false);
    closing.current = false;
    closeRef.current?.focus();
    const button = buttonRef.current;
    const close = () => {
      closing.current = true;
      gameSfx('ui.close');
      setOpenZone(null);
      button?.focus();
    };
    // Capture phase: Escape closes the viewer from anywhere, and does not also reach the game screen's own Escape (cancel).
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    // Focus that leaves the dialog (a click or a script behind the backdrop) comes back to it.
    const onFocusIn = (e: FocusEvent) => {
      const d = dialogRef.current;
      if (!closing.current && d && e.target instanceof Node && !d.contains(e.target)) closeRef.current?.focus();
    };
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [open, setOpenZone]);

  const close = () => {
    closing.current = true;
    gameSfx('ui.close');
    setOpenZone(null);
    buttonRef.current?.focus();
  };

  // Casting or activating from the pile (CR 601.2, 602.2) goes on in the prompt (targets, payment, a menu of the card's actions): the viewer closes so the
  // prompt is not under it. A click that chooses the card for another decision keeps it open.
  const closeOnPlay = (e: { target: EventTarget }) => {
    const id = e.target instanceof Element ? e.target.closest('[data-object-id]')?.getAttribute('data-object-id') : null;
    if (!id || board.view.pending?.kind !== 'priority' || !(board.playable.has(id) || board.byHand.has(id))) return;
    closing.current = true;
    // after the click: closing now would take the card away before its own click handler plays it
    setTimeout(() => setOpenZone(null), 0);
  };

  // Tab and Shift+Tab cycle inside the dialog.
  const trapTab = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !dialogRef.current) return;
    const items = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (items.length === 0) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={`zone-button${pile ? ` pile pile-${pile}` : ''}${playable > 0 ? ' has-playable' : ''}${choosable > 0 ? ' has-selectable' : ''}`}
        onClick={() => {
          if (!open) gameSfx('ui.open');
          setOpenZone(zoneKey);
        }}
        aria-label={[`${label}: ${cardCount(ids.length)}`, ...flags].join(', ')}
        aria-haspopup="dialog"
        title={title}
        {...(pile ? { 'data-fx': 'pile', 'data-pile': pile, 'data-player-id': playerId } : {})}
      >
        {pile && <PileTop id={ids[0]} />}
        <span className="zone-title">{SHORT[title] ?? title}</span> <span className="count">{ids.length}</span>
        {flags.map((f) => (
          <span key={f} className="zone-flag">
            {f}
          </span>
        ))}
      </button>
      {open && withLayer(
        <>
          <div className="zone-backdrop" onClick={close} />
          <div ref={dialogRef} className="zone-viewer" role="dialog" aria-modal="true" aria-label={label} onKeyDown={trapTab}>
            <div className="zone-viewer-header">
              <h2>
                {label} ({cardCount(ids.length)})
              </h2>
              <button ref={closeRef} type="button" className="zone-close" onClick={close}>
                Close
              </button>
            </div>
            {ids.length > 1 && ORDERED.has(title) && (
              // CR 404.1, 401.1: the order of a graveyard and of a library matters ("the top card of your graveyard"); the list runs from the top card
              <p className="zone-order muted">Top card first.</p>
            )}
            {ids.length > 1 && title === 'Exile' && (
              // CR 406.3: exile is not ordered, but the list runs like the graveyard's, the card exiled last first
              <p className="zone-order muted">Most recently exiled first.</p>
            )}
            {findable && (
              <div className="zone-find">
                <input
                  type="search"
                  className="zone-find-input"
                  aria-label={`Find a card in ${label}`}
                  placeholder="Find a card by name or type…"
                  value={find}
                  onChange={(e) => setFind(e.target.value)}
                />
                {usableIds.length > 0 && (
                  <button type="button" className="zone-find-usable" aria-pressed={usableOnly} onClick={() => setUsableOnly(!usableOnly)}>
                    Only cards you can play or choose now ({usableIds.length})
                  </button>
                )}
                <span className="zone-find-count muted" aria-live="polite">
                  {shown.length === ids.length ? `All ${ids.length} cards shown.` : `Showing ${shown.length} of ${ids.length} cards.`}
                </span>
              </div>
            )}
            {ids.length === 0 ? (
              <p className="muted">No cards.</p>
            ) : shown.length === 0 ? (
              <p className="muted">No card here matches.</p>
            ) : (
              <div className="zone-viewer-cards" onClickCapture={closeOnPlay} onKeyDownCapture={(e) => (e.key === 'Enter' || e.key === ' ') && closeOnPlay(e)}>
                {shown.map((id) => {
                  // A Scryfall picture's artist under each card: the viewer shows them at a readable size
                  const wait = waits.get(id);
                  const ways = gained.get(id);
                  if (ways !== undefined) return (
                    <div key={id} className="zone-card-wait">
                      <CardSlot id={id} size="normal" credit />
                      <p className="zone-gained">Has {ways.join(' and ')} from an effect</p>
                      {wait !== undefined && <p className="zone-wait">Not now: {wait}</p>}
                    </div>
                  );
                  const permit = permits.get(id);
                  if (permit !== undefined)
                    return (
                      <div key={id} className="zone-card-wait">
                        <CardSlot id={id} size="normal" credit />
                        <p className="zone-permit">{permit}</p>
                        {wait !== undefined && <p className="zone-wait">Not now: {wait}</p>}
                      </div>
                    );
                  return wait === undefined ? (
                    <CardSlot key={id} id={id} size="normal" credit />
                  ) : (
                    <div key={id} className="zone-card-wait">
                      <CardSlot id={id} size="normal" credit />
                      <p className="zone-wait">Not now: {wait}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>,
        board.zoneLayer,
      )}
    </>
  );
}

/** The viewer in the board's zone layer (BoardContextValue.zoneLayer), or in place without one. */
function withLayer(node: ReactNode, layer: HTMLElement | null | undefined): ReactNode {
  return layer ? createPortal(node, layer) : node;
}
