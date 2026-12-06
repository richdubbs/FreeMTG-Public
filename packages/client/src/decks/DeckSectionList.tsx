/**
 * One deck section (commander, companion, main deck, sideboard): one banner per card, tinted by the card's color, with "3x", the name, the mana cost and
 * (on hover or focus) − / + / move buttons; drag and drop between sections; and each card's validation problems shown inline under its banner.
 */
import { useState, type DragEvent } from 'react';
import type { CardSummary, DeckProblem } from '@openmtg/server/api';
import { AutomationBadge, ManaCost } from '../cards';
import { toneOf } from './look';
import { shownRules } from './formats';
import { printingLabel, SECTION_LABEL, type DeckEntry, type DeckSection } from './model';

const DRAG_TYPE = 'application/x-openmtg-deck-card';

export interface SectionHandlers {
  onChange: (section: DeckSection, name: string, delta: number) => void;
  onMove: (from: DeckSection, to: DeckSection, name: string) => void;
  onPreview: (name: string) => void;
  /** Open the printing picker for a card. */
  onPrinting?: (name: string) => void;
  /** A card of this deck is being dragged (its name), or the drag ended (null). */
  onDrag?: (name: string | null) => void;
}

export function DeckSectionList({
  section,
  entries,
  cards,
  missing,
  problems,
  handlers,
  accepts,
}: {
  section: DeckSection;
  entries: readonly DeckEntry[];
  cards: ReadonlyMap<string, CardSummary>;
  missing: ReadonlyMap<string, 'unknown' | 'unavailable'>;
  /** Problems by card name. */
  problems: ReadonlyMap<string, DeckProblem[]>;
  handlers: SectionHandlers;
  /**
   * May the card being dragged (`null`: not known) be dropped here? The Commander section takes only a card that may be a commander now
   * (useCommanderChoices); absent: every card.
   */
  accepts?: (name: string | null) => boolean;
}) {
  const [over, setOver] = useState(false);
  const total = entries.reduce((n, e) => n + e.count, 0);
  const headingId = `deck-section-${section}`;
  const other: DeckSection = section === 'main' ? 'sideboard' : 'main';

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const raw = e.dataTransfer.getData(DRAG_TYPE);
    if (!raw) return;
    const { from, name } = JSON.parse(raw) as { from: DeckSection; name: string };
    if (from !== section && (!accepts || accepts(name))) handlers.onMove(from, section, name);
  };

  return (
    <section
      className={`deck-section${over ? ' drop-target' : ''}`}
      aria-labelledby={headingId}
      data-section={section}
      onDragOver={(e) => {
        // The dragged card's name is not readable during the drag (only on drop): `accepts` reads the name the deckbuilder was told at drag start.
        if (e.dataTransfer.types.includes(DRAG_TYPE) && (!accepts || accepts(null))) {
          e.preventDefault();
          setOver(true);
        }
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      <h2 id={headingId} tabIndex={-1}>
        {SECTION_LABEL[section]} <span className="count">({total})</span>
      </h2>
      {entries.length === 0 ? (
        <p className="muted empty-section">{section === 'commander' || section === 'companion' ? 'Empty' : 'No cards yet. Tap or click a search result to add it, or move a card here from another section.'}</p>
      ) : (
        <ul className="deck-cards">
          {entries.map((e) => {
            const card = cards.get(e.name);
            const cardProblems = problems.get(e.name) ?? [];
            return (
              <li
                key={e.name}
                className={`deck-card${cardProblems.length ? ' has-problem' : ''}`}
                data-tone={toneOf(card)}
                aria-label={`${e.count} ${e.name}`}
                data-card={e.name}
                draggable
                onDragStart={(ev) => {
                  ev.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ from: section, name: e.name }));
                  ev.dataTransfer.effectAllowed = 'move';
                  handlers.onDrag?.(e.name);
                }}
                onDragEnd={() => handlers.onDrag?.(null)}
              >
                <div className="deck-card-line">
                  <span className="deck-card-count">{e.count}x</span>
                  <button type="button" className="button-link card-name" title={e.name} onClick={() => handlers.onPreview(e.name)}>
                    {e.name}
                  </button>
                  {missing.get(e.name) === 'unknown' && <span className="deck-flag deck-error">Unknown card</span>}
                  {missing.get(e.name) === 'unavailable' && <span className="deck-flag">Card data unavailable</span>}
                  {e.printing && (
                    <span className="deck-card-printing" title={`Printing ${printingLabel(e.printing)}`}>
                      {printingLabel(e.printing)}
                    </span>
                  )}
                  <span className="deck-card-meta">
                    {card && <ManaCost cost={card.faces[0]?.manaCost ?? null} />}
                    {card && <AutomationBadge level={card.automation} />}
                  </span>
                  <span className="deck-card-actions">
                    {handlers.onPrinting && (
                      <button
                        type="button"
                        className="icon-button"
                        data-control="printing"
                        onClick={() => handlers.onPrinting!(e.name)}
                        aria-label={`Choose the printing of ${e.name}`}
                        title="Choose printing (art)"
                      >
                        Art
                      </button>
                    )}
                    <button type="button" className="icon-button" data-control="remove" onClick={() => handlers.onChange(section, e.name, -1)} aria-label={`Remove one ${e.name}`} title="Remove one">
                      −
                    </button>
                    <button type="button" className="icon-button" data-control="add" onClick={() => handlers.onChange(section, e.name, 1)} aria-label={`Add one ${e.name}`} title="Add one">
                      +
                    </button>
                    <button
                      type="button"
                      className="icon-button deck-move"
                      data-control="move"
                      onClick={() => handlers.onMove(section, other, e.name)}
                      aria-label={`Move ${e.name} to ${SECTION_LABEL[other].toLowerCase()}`}
                      title={`Move to ${SECTION_LABEL[other].toLowerCase()}`}
                    >
                      {other === 'sideboard' ? '→ SB' : '→ Main'}
                    </button>
                  </span>
                </div>
                {cardProblems.map((p, i) => (
                  <p key={i} className="inline-problem" role="note">
                    {p.message}{shownRules(p.rules).length > 0 && <> <span className="rule">({shownRules(p.rules).join(', ')})</span></>}
                  </p>
                ))}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
