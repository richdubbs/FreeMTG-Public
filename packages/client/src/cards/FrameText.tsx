/**
 * The rules text box of our placeholder frame: symbols as our own glyphs, manual text painted (design 10.5, engine `spansOf`), and the structured
 * lines of planeswalkers (CR 606), sagas (CR 715), classes (CR 717) and levelers (CR 711).
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { CardDef } from '@openmtg/engine';
import { textLenOf } from './artSeed';
import { ManaCost, SymbolText } from './ManaGlyph';
import type { CardFaceModel } from './model';
import { classLevel, faceSpans, isPtLine, levelBand, linesOf, loyaltyCost, runsOf, sagaChapters, type Line, type Run } from './text';

/** The smallest share of its class's type size the zoom's text may shrink to. */
const FIT_MIN_SCALE = 0.6;

/**
 * Shrinks a rules text box's type, in steps of 4%, until its text fits the box (down to FIT_MIN_SCALE of its class's size): the large zoom is where a
 * player reads the whole card, and a creature's or planeswalker's plate takes room the longest texts need. Only for the zoom (one card, measured once
 * per render); the small cards on the table keep their class's size.
 */
export function fitTextToBox(el: HTMLElement): void {
  el.style.fontSize = '';
  if (el.scrollHeight <= el.clientHeight) return;
  const parent = el.parentElement;
  const own = parseFloat(getComputedStyle(el).fontSize);
  const outer = parent ? parseFloat(getComputedStyle(parent).fontSize) : NaN;
  if (!(own > 0) || !(outer > 0)) return;
  const classEm = own / outer;
  for (let scale = 1 - 0.04; scale >= FIT_MIN_SCALE - 1e-9; scale -= 0.04) {
    el.style.fontSize = `${Math.round(classEm * scale * 1000) / 1000}em`;
    if (el.scrollHeight <= el.clientHeight) return;
  }
}

function RunView({ run }: { run: Run }) {
  const body = <SymbolText text={run.text} />;
  switch (run.status) {
    case 'manual':
      return (
        <span className="text-manual" data-status="manual" title={`Resolved by hand${run.reason ? `: ${run.reason}` : ''}`}>
          {body}
        </span>
      );
    case 'reminder':
      return (
        <span className="text-reminder" data-status="reminder">
          {body}
        </span>
      );
    case 'label':
      return (
        <em className="text-label" data-status="label">
          {body}
        </em>
      );
    default:
      return <span data-status={run.status}>{body}</span>;
  }
}

/** Whether a leveler band ("2-6", "7+") holds `level` (CR 711.2a). */
function bandHolds(band: string, level: number): boolean {
  const [lo, hi] = band.split('-');
  const min = Number(lo!.replace('+', ''));
  return level >= min && (band.endsWith('+') || level <= Number(hi));
}

/** The marks of a level line or band that is not in effect (dimmed, cards.css `.frame-locked`). */
const LOCKED_MARK = { 'data-locked': '', title: 'Not in effect at its current level' } as const;

export function FrameText({
  face,
  faceIndex,
  def,
  layout,
  level,
}: {
  face: CardFaceModel;
  faceIndex: number;
  def?: CardDef | undefined;
  layout: string;
  /** The level a Class or leveler on the battlefield has reached (CR 717, 711): the lines of the other levels are dimmed. Unset: none dimmed. */
  level?: number | undefined;
}) {
  const text = face.oracleText;
  const fitRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = fitRef.current;
    if (el && el.closest('.zoom') !== null) fitTextToBox(el);
  });
  // Spans are ranges in the definition's own text; use them only when it is the text shown.
  const spans = def && def.faces[faceIndex]?.oracleText === text ? faceSpans(def, faceIndex) : [];
  const runs = (a: number, b: number) => runsOf(text, spans, a, b).map((r, i) => <RunView key={i} run={r} />);
  const lines = linesOf(text);
  const plain = (l: Line) => (
    <p key={l.start} className="frame-line">
      {runs(l.start, l.end)}
    </p>
  );

  let body: ReactNode[];
  if (/\bPlaneswalker\b/.test(face.typeLine)) {
    body = lines.map((l) => {
      const c = loyaltyCost(l.text);
      if (!c) return plain(l);
      return (
        <p key={l.start} className="frame-line loyalty-line">
          <span className="loyalty-cost" aria-label={`Loyalty ${c.cost}`}>
            {c.cost}
          </span>
          <span>{runs(l.start + c.rest, l.end)}</span>
        </p>
      );
    });
  } else if (layout === 'saga' || /\bSaga\b/.test(face.typeLine)) {
    body = lines.map((l) => {
      const c = sagaChapters(l.text);
      if (!c) return plain(l);
      return (
        <p key={l.start} className="frame-line saga-chapter">
          <span className="saga-marks" aria-label={`Chapter ${c.chapters.join(', ')}`}>
            {c.chapters.map((n) => (
              <span key={n} className="saga-mark">
                {n}
              </span>
            ))}
          </span>
          <span>{runs(l.start + c.rest, l.end)}</span>
        </p>
      );
    });
  } else if (layout === 'class' || /\bClass\b/.test(face.typeLine)) {
    // CR 717.2: the text above the first level line is level 1's; each level line starts the next level's text.
    let section = 1;
    body = lines.map((l) => {
      const c = classLevel(l.text);
      if (c) section = c.level;
      const locked = level !== undefined && section > level;
      const mark = locked ? LOCKED_MARK : {};
      if (!c)
        return locked ? (
          <p key={l.start} className="frame-line frame-locked" {...mark}>
            {runs(l.start, l.end)}
          </p>
        ) : (
          plain(l)
        );
      return (
        <p key={l.start} className={`frame-line class-level${locked ? ' frame-locked' : ''}`} aria-label={`Level ${c.level}${locked ? ' (not in effect)' : ''}`} {...mark}>
          <span className="class-level-name">Level {c.level}</span>
          <ManaCost cost={c.cost} />
        </p>
      );
    });
  } else if (layout === 'leveler') {
    // CR 711.2a: a band's lines apply only while the leveler's level counters are in its range; the text above the first band always applies.
    let inBand: string | null = null;
    body = lines.map((l) => {
      const band = levelBand(l.text);
      if (band) inBand = band;
      const locked = level !== undefined && inBand !== null && !bandHolds(inBand, level);
      const mark = locked ? LOCKED_MARK : {};
      const cls = locked ? ' frame-locked' : '';
      if (band)
        return (
          <p key={l.start} className={`frame-line level-band${cls}`} aria-label={`Level ${band}${locked ? ' (not in effect)' : ''}`} {...mark}>
            Level {band}
          </p>
        );
      if (isPtLine(l.text))
        return (
          <p key={l.start} className={`frame-line level-pt${cls}`} {...mark}>
            {l.text.trim()}
          </p>
        );
      return locked ? (
        <p key={l.start} className={`frame-line${cls}`} {...mark}>
          {runs(l.start, l.end)}
        </p>
      ) : (
        plain(l)
      );
    });
  } else {
    body = lines.map(plain);
  }
  return (
    <div className="frame-text" data-len={textLenOf(text)} ref={fitRef}>
      {body}
    </div>
  );
}
