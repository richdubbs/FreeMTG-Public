/**
 * The stack (CR 405), drawn like Arena's: a pile of cards whose top object (the next to resolve, CR 405.2) sits in front at the bottom, just above the prompt,
 * with the older objects peeking out behind it. Each entry keeps its controller, X, its text and its targets (CR 601.2c); pointing at an entry emphasizes its
 * targets on the board (the fx layer draws arrows to them), and every target also carries a "Target of ..." marker while the spell or ability is on the
 * stack. Spells show their card; activated and triggered abilities show their source's card with a "Trigger" or "Ability" band (AbilityTile).
 *
 * The entries overlap only when card pictures may overlap (`data-overlap="yes"` on the board: our own frames and uploaded images); while Scryfall images can
 * be on screen they stand one under another, so no picture is ever covered (ARCHITECTURE.md "Card images").
 *
 * When a prompt lets the player choose a spell or ability on the stack ("target spell", CR 115.1), the whole entry is the click target and carries the
 * highlight; the first such entry is scrolled into view when the prompt opens.
 */
import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import type { GameView } from '@openmtg/engine';
import { useBoard } from './context';
import { CardSlot } from './CardSlot';
import { MarkerStrip, layoutMarkers, stackAutomationMarkers } from './Markers';
import { stackConditionMarkers } from './conditions';
import { stackCountMarkers } from './counts';
import { charsOf, defOf, playerName, shownFace, stackItems, targetName, type StackItem } from './model';
import { isPlayer, objectLabel } from '../prompts/names';
import { OwnerSleeve } from './sleeves';
import { distinctLabels } from '../prompts/names';
import { defenderName } from '../prompts/names';
import { objectName } from './model';
import { lastKnownChars } from './model';

/** A target as the target chips name it: a player by name, an object with whose it is and where ("Counterspell (Bob's, on the stack)"), so twins read apart. */
export function stackTargetLabel(view: GameView, id: string): string {
  return isPlayer(view, id) ? playerName(view, id) : objectLabel(view, id);
}

const KIND_LABEL = { spell: 'Spell', activated: 'Activated ability', triggered: 'Triggered ability' } as const;
/** CR 707.10: a copy of a spell is a spell; a copy of an ability is an ability of the same kind. */
const COPY_LABEL = { spell: 'Copy of a spell', activated: 'Copy of an activated ability', triggered: 'Copy of a triggered ability' } as const;

/**
 * An ability on the stack: the card it comes from (its source's picture, drawn by the card renderer) with a "Trigger" or "Ability" band, so the player sees
 * which card it is at a glance; on the table's pile, where it is as large as a card, the ability's own text sits along the bottom of the card (board.css).
 * An ability with no card to show (an emblem's, or a source the view has no definition for) is a tile of our own: its source's name and its text.
 */
function AbilityTile({ item }: { item: StackItem }) {
  const { view, renderCard } = useBoard();
  const o = view.objects[item.id];
  const def = o ? defOf(view, o) : null;
  const card = def !== null && def.layout !== 'emblem' && !o?.faceDown && def.faces.length > 0;
  const face = card && o ? Math.min(o.stack?.abilityRef?.face ?? o.face ?? 0, def.faces.length - 1) : 0;
  const kind = item.kind === 'triggered' ? 'Trigger' : 'Ability';
  // a source that has left is drawn as it last existed (its counters and pumps, CR 608.2h), which is what "its power" reads
  const gone = lastKnownChars(view, o?.stack?.sourceId) ?? null;
  if (card) {
    return (
      <div className={`ability-tile ability-${item.kind} has-card`} aria-hidden="true">
        <div className="ability-card-picture">{renderCard({ def, face, chars: gone, size: 'normal', faceDown: false, ...(o ? { owner: o.owner } : {}) })}</div>
        <span className="ability-band">
          {item.kind === 'triggered' ? '✦' : '⚡︎'} {kind}
        </span>
        {item.text && <span className="ability-card-text">{item.text}</span>}
      </div>
    );
  }
  return (
    <div className={`ability-tile ability-${item.kind}`} aria-hidden="true">
      <span className="ability-emblem">{item.kind === 'triggered' ? '✦' : '⚡︎'}</span>
      <span className="ability-kind">{kind}</span>
      <span className="ability-source">{item.name}</span>
      {item.text && <span className="ability-text">{item.text}</span>}
    </div>
  );
}

/** A target's name; a permanent that shares its label with another is numbered in battlefield order ("Spellskite #2", prompts/names.ts), as the target chooser numbers it when every one of them was a legal target. */
function stackTargetName(view: Parameters<typeof targetName>[0], id: string): string {
  const o = view.objects[id];
  // a spell or ability on the stack that reads like another one there says where it is ("2nd from the top"), as in the target question (CR 601.2c)
  if (o?.zone === 'stack') return distinctLabels(view, view.zones.stack)[id] ?? stackTargetLabel(view, id);
  // a target that has left is named as it last existed with whose it was and where it no longer is (CR 400.7, 608.2b), never only by a name another object may share
  if (o?.zone !== 'battlefield') return o || view.lki[id] !== undefined ? stackTargetLabel(view, id) : targetName(view, id);
  return distinctLabels(view, view.zones.battlefield)[id] ?? targetName(view, id);
}

/** The tag on the entry that resolves next (CR 405.2, the top of the stack). */
export const TOP_BADGE = 'Resolves next';
/** What "the top of the stack" means, in plain words, under the Stack title while anything waits on it (CR 405.2, 608.1). */
export const STACK_ORDER_HINT = 'The last one added is the top of the stack: it resolves first, then the one added before it.';

export function StackPanel() {
  const board = useBoard();
  const { view, setFocusStack, focusStack, interaction } = board;
  const items = stackItems(view);
  const list = useRef<HTMLOListElement>(null);
  const firstChoosable = items.find((item) => board.selectable.has(item.id))?.id ?? null;
  const topId = items[0]?.id ?? null;
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    if (firstChoosable !== null) {
      el.querySelector<HTMLElement>(`[data-stack-id="${firstChoosable}"]`)?.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    // Nothing on the stack to choose: bring the next to resolve back into view when it changes or a choice deeper in the stack ends. The list's start is
    // the top of the stack in every layout (column-reverse beside the table, column under it), so scrolling to 0 shows it without moving the rail.
    el.scrollTop = 0;
    // An entry taller than the list (a long ability text, a "no longer on the battlefield" line) shows its upper edge: its "Resolves next" tag and name.
    const top = el.querySelector<HTMLElement>('.stack-item.is-top');
    if (!top) return;
    const above = top.getBoundingClientRect().top - el.getBoundingClientRect().top;
    if (above < 0) el.scrollTop += above;
  }, [firstChoosable, topId]);
  return (
    <section className={`stack-panel${items.length === 0 ? ' is-empty' : ''}`} aria-label={`Stack (${items.length})`} data-fx="stack">
      <h2 className="panel-title">
        Stack <span className="count">{items.length}</span>
      </h2>
      {items.length > 0 && <p className="stack-order-hint">{STACK_ORDER_HINT}</p>}
      {items.length === 0 ? (
        <p className="muted stack-empty">Empty</p>
      ) : (
        <>
        <ol className="stack-list" ref={list} style={{ '--stack-n': items.length } as CSSProperties}>
          {items.map((item, i) => {
            const selected = board.selected.has(item.id);
            const choosable = interaction.onObjectClick !== undefined && (board.selectable.has(item.id) || selected);
            const choose = () => interaction.onObjectClick?.(item.id);
            const onKey = (e: KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                choose();
              }
            };
            const hl = selected ? ' hl-selected' : choosable ? ' hl-selectable' : '';
            const mine = item.controller === view.viewer;
            return (
              <li
                key={item.id}
                className={`stack-item stack-${item.kind}${i === 0 ? ' is-top' : ''}${mine ? ' is-mine' : ' is-theirs'}${focusStack === item.id ? ' is-focus' : ''}${hl}${choosable ? ' is-clickable' : ''}`}
                data-stack-id={item.id}
                style={{ '--i': i, zIndex: items.length - i } as CSSProperties}
                tabIndex={0}
                {...(choosable ? { role: 'button', onClick: choose, onKeyDown: onKey, 'aria-pressed': selected, 'aria-label': `${item.name} (${playerName(view, item.controller)})` } : {})}
                onMouseEnter={() => setFocusStack(item.id)}
                onMouseLeave={() => setFocusStack(null)}
                onFocus={() => setFocusStack(item.id)}
                onBlur={() => setFocusStack(null)}
              >
                <div className="stack-card">
                  {item.kind === 'spell' ? <CardSlot id={item.id} size="normal" markers={false} clickable={!choosable} /> : <AbilityTile item={item} />}
                </div>
                <StackItemDetails item={item} top={i === 0} />
              </li>
            );
          })}
        </ol>
        </>
      )}
      <div className="stack-anchor" data-fx="stack-anchor" aria-hidden="true" />
    </section>
  );
}

/**
 * The stack on the table, as in Arena. The spells and abilities waiting to resolve stand as a pile at the table's right edge, on its middle line:
 * the next to resolve (CR 405.2) in front and largest, each older one a step higher behind it, and its count above. Casts fly onto this pile and resolutions start from it (the fx layer).
 * Pointing at a card shows it large and its targets' arrows; when the prompt lets the player choose a spell or ability on the stack, clicking it chooses it;
 * while it lets the player choose other objects, the pile steps aside (faint, and the pointer goes through it) so no choice sits under it.
 * Pointing at a card, or focusing it with the keyboard, opens its zoom with the entry's details (StackItemDetails). It is always on the table while anything
 * is on the stack, creature spells included. While card pictures may
 * not overlap (Scryfall images can be on screen) it shows only the next object to resolve, with the count above, so no picture is ever covered
 * (ARCHITECTURE.md "Card images").
 */
export function TableStack({ overlap = true }: { overlap?: boolean }) {
  const board = useBoard();
  const { view, setFocusStack, setZoom, interaction, renderCard } = board;
  const items = stackItems(view);
  const shown = items.slice(0, overlap ? 4 : 1);
  // While a decision other than priority lets the player choose objects that are not on the stack (targets on the battlefield, a creature to sacrifice), the pile steps aside:
  // faint and let through to the cards under it, but for a spell or ability it may choose.
  const aside = view.pending !== null && view.pending.kind !== 'priority' && interaction.onObjectClick !== undefined && [...board.selectable].some((id) => !items.some((i) => i.id === id));
  return (
    <div className={`table-stack${items.length === 0 ? ' is-empty' : ''}${aside ? ' is-aside' : ''}`} role="region" aria-label={`Stack (${items.length})`} style={{ '--n': shown.length } as CSSProperties}>
      <span className="table-stack-anchor" data-fx="table-stack-anchor" />
      {items.length > 0 && <span className="table-stack-count">Stack {items.length}</span>}
      {[...shown].reverse().map((item) => {
        const depth = items.indexOf(item);
        const o = view.objects[item.id];
        const def = o ? view.defs[o.defId] ?? null : null;
        const chars = o ? charsOf(view, o) : null;
        const selected = board.selected.has(item.id);
        const choosable = interaction.onObjectClick !== undefined && (board.selectable.has(item.id) || selected);
        const choose = () => interaction.onObjectClick?.(item.id);
        const onKey = (e: KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            choose();
          }
        };
        const mine = item.controller === view.viewer;
        return (
          <div
            key={item.id}
            className={`table-stack-item${depth === 0 ? ' is-top' : ''}${mine ? ' is-mine' : ' is-theirs'}${selected ? ' hl-selected' : choosable ? ' hl-selectable' : ''}`}
            data-table-stack-id={item.id}
            style={{ '--d': depth } as CSSProperties}
            onMouseEnter={(e) => {
              setFocusStack(item.id);
              setZoom(item.id, e.currentTarget);
            }}
            onMouseLeave={() => {
              setFocusStack(null);
              setZoom(null);
            }}
            onFocus={(e) => {
              setFocusStack(item.id);
              setZoom(item.id, e.currentTarget);
            }}
            onBlur={() => {
              setFocusStack(null);
              setZoom(null);
            }}
            tabIndex={0}
            aria-label={`${item.name} (${playerName(view, item.controller)})`}
            {...(choosable ? { role: 'button', 'aria-pressed': selected, onClick: choose, onKeyDown: onKey } : {})}
          >
            {item.kind === 'spell' && def ? (
              // M6-11, CR 708.4: a face-down spell is the card back on the table, whoever looks (its controller sees its card in the zoom)
              <div className="board-card-image">
                {o?.faceDown ? <OwnerSleeve owner={o.owner}>{renderCard({ def: null, face: 0, chars: null, size: 'normal', faceDown: true })}</OwnerSleeve> : renderCard({ def, face: o ? shownFace(def, o) : 0, chars, size: 'normal', faceDown: false, ...(o ? { owner: o.owner } : {}) })}
              </div>
            ) : (
              <AbilityTile item={item} />
            )}
            {/* a copy of a spell is drawn as the card it copies; this tag tells it from that spell on the pile (CR 707.10) */}
            {item.isCopy && <span className="table-stack-copy">Copy</span>}
          </div>
        );
      })}
    </div>
  );
}

/**
 * One entry's details (CR 405, 601.2c): the "Resolves next" tag on the top one, its name, "Copy", its kind, controller, X, how it was cast, its counts and
 * conditions, its text, a source that is gone, what was sacrificed to pay, what it is for, why it can't be countered, the chosen modes and its targets.
 * The card zoom shows them for the spell or ability pointed at on the table's pile (GameBoard.tsx Zoom).
 */
export function StackItemDetails({ item, top }: { item: StackItem; top: boolean }) {
  const { view } = useBoard();
  return (
    <div className="stack-info">
      <div className="stack-head">
        {/* once the game is over nothing resolves any more (CR 104.1): a spell that won the game as it resolved is not "next" */}
        {top && !view.result && <span className="badge badge-top">{TOP_BADGE}</span>}
        <span className="stack-name">{item.name}</span>
        {/* a copy of a spell or ability (CR 707.10) says so on its name line, which the compact list beside the pile keeps (its kind line is hidden there) */}
        {item.isCopy && <span className="badge badge-copy">Copy</span>}
        {/* Who cast it, on the name line when the rail is a compact list beside the pile on the table (board.css). */}
        <span className="stack-by" aria-hidden="true">
          {playerName(view, item.controller)}
        </span>
      </div>
      <span className="stack-kind">{item.isCopy ? COPY_LABEL[item.kind] : KIND_LABEL[item.kind]}</span>
      <div className="stack-meta">
        <span>Controller: {playerName(view, item.controller)}</span>
        {item.x !== undefined && <span>X = {item.x}</span>}
        {item.castWith !== undefined && <span className="stack-cast-with">{item.castWith}</span>}
        {item.stormCount !== undefined && (
          <span className="stack-storm-count">
            Storm count: {item.stormCount} ({item.stormCount} {item.stormCount === 1 ? 'copy' : 'copies'})
          </span>
        )}
        {item.chapter !== undefined && <span className="stack-chapter">{item.chapter}</span>}
        {item.extraTrigger !== undefined && <span className="stack-extra-trigger">{item.extraTrigger}</span>}
      </div>
      {/* Design 10.5: how much of it the engine resolves; manual resolution happens here, at resolution. */}
      <MarkerStrip markers={[...(view.objects[item.id] ? [...stackAutomationMarkers(view, view.objects[item.id]!), ...layoutMarkers(view, view.objects[item.id]!)] : []), ...stackConditionMarkers(view, item.text, item.controller, item.kind === 'triggered' ? { sourceId: item.sourceId } : item.kind === 'spell' ? { spellId: item.id } : {}), ...stackCountMarkers(view, item.text, item.controller)]} />
      {item.kind !== 'spell' && item.text && <p className="stack-text">{item.text}</p>}
      {item.sourceGone !== undefined && <p className="stack-source-gone">{item.sourceGone}</p>}
      {item.sourceWhere !== undefined && <p className="stack-source-where">{item.sourceWhere}</p>}
      {item.sacrificed !== undefined && <p className="stack-sacrificed">Sacrificed: {item.sacrificed.join(', ')}</p>}
      {item.attack && (
        <p className="stack-event">
          For: {objectName(view, item.attack.attacker)} attacking {item.attack.defender === view.viewer ? 'you' : defenderName(view, item.attack.defender)}
        </p>
      )}
      {item.thatMuch !== undefined && <p className="stack-event stack-that-much">That much: {item.thatMuch} damage was dealt</p>}
      {item.designation && (
        <p className="stack-event stack-designation">
          For: {item.designation.player === view.viewer ? `you ${youForm(item.designation.does)}` : `${playerName(view, item.designation.player)} ${item.designation.does}`}
        </p>
      )}
      {item.cantBeCountered !== undefined && <p className="stack-cant-counter">Can't be countered: {item.cantBeCountered}</p>}
      {item.chosenModes && (
        <p className="stack-modes">
          Chosen{item.modeChooser !== undefined ? ` by ${playerName(view, item.modeChooser)}` : ''}: {item.chosenModes.join(' / ')}
        </p>
      )}
      {item.targets.length > 0 && (
        <div className="stack-targets">
          Targets:{' '}
          {item.targets.map((t, j) => (
            <span key={`${t}-${j}`} className="target-chip" data-target-id={t}>
              {stackTargetName(view, t)}
              {item.amounts?.[j] !== undefined && <span className="target-amount"> ({item.amounts[j]})</span>}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** "becomes the monarch" said to the player it is for: "become the monarch". */
const youForm = (does: string): string => does.replace(/^becomes\b/, 'become').replace(/^takes\b/, 'take').replace(/^draws\b/, 'draw').replace(/^ventures\b/, 'venture');
