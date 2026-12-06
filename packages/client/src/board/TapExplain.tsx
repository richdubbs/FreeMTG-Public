/**
 * Tap to explain: the player badges (life, poison, monarch, initiative, speed, the Ring, commander damage, counters, dungeon), the mana pool, the
 * commander tax and the turn-structure bar (the steps, day and night, extra turns) say what they mean only in their hover text, and the app takes every
 * hover text off the page (app/noHoverText.ts keeps it as `data-hint`). A tap or click on one of them shows that text as a small note beside it, worded
 * for players (rule numbers left out) and read out by screen readers; a second tap on it, a tap anywhere else or Escape closes it, and so does the badge going away. The note
 * is placed on the side of the badge where it covers no card. From the keyboard each such badge takes the focus (Tab) and Enter or Space opens or closes its note.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** The elements whose hover text is their only explanation. Buttons, cards and the "Enchanted by" names (they open the card zoom) are left out. */
export const EXPLAIN_SELECTOR = [
  '.player-panel .stat:not(button):not([data-object-id])',
  '.player-panel .badge',
  '.player-panel .pool-unit',
  '.player-panel .mana-pool',
  '.commander-tax',
  '.phase-head > span',
  '.phase-step',
  '.stop-label',
].join(', ');

const CARD_SELECTOR = '[data-object-id], [data-table-stack-id], [data-stage-id], .board-card, .hand-card, .card-slot';
const GAP = 6;

/** The explanation of an element: its hover text (or the copy kept when the hover text was taken off), without the rule numbers. */
export function explanationOf(el: Element): string | null {
  const raw = el.getAttribute('title') ?? el.getAttribute('data-hint');
  if (raw === null) return null;
  const text = plainWords(raw);
  return text === '' ? null : text;
}

/** "The monarch (CR 726): at the beginning ..." reads "The monarch: at the beginning ..."; a cite inside other brackets keeps the rest of them. */
export function plainWords(text: string): string {
  return text
    .replace(/\(CR \d[\d.a-z]*(?:,\s*\d[\d.a-z]*)*:\s*/g, '(')
    .replace(/\s*\((?:CR [^()]*)\)/g, '')
    .replace(/\bCR \d[\d.a-z]*(?:,\s*\d[\d.a-z]*)*(?::\s*|;\s*)?/g, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** The badge a click lands on, or null: none, or the tap belongs to a choice (a player to choose, a button). */
function explained(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest(EXPLAIN_SELECTOR);
  if (el === null || el.closest('button, a, input, select, label, [role="button"], [role="dialog"]') !== null) return null;
  // A player the prompt asks to choose: a tap on their disc picks them (PlayerPanel), so it explains nothing.
  if (el.closest('.player-panel')?.querySelector('.player-id.is-clickable') != null) return null;
  return explanationOf(el) === null ? null : el;
}

/** Marks the badges given a keyboard focus here, so one that stops being explained (a player to choose) loses it again. */
const FOCUS_MARK = 'data-explain-focus';

/** Every explained badge on the page takes the keyboard focus; the ones marked earlier that no longer explain anything give it back. */
export function makeBadgesFocusable(root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>(`[${FOCUS_MARK}]`)) {
    if (explained(el) === el) continue;
    el.removeAttribute(FOCUS_MARK);
    el.removeAttribute('tabindex');
  }
  for (const el of root.querySelectorAll<HTMLElement>(EXPLAIN_SELECTOR)) {
    if (el.hasAttribute(FOCUS_MARK) || el.hasAttribute('tabindex') || explained(el) !== el) continue;
    el.setAttribute(FOCUS_MARK, '');
    el.tabIndex = 0;
  }
}

interface Shown {
  el: Element;
  text: string;
}

function overlap(a: DOMRect | { left: number; top: number; right: number; bottom: number }, b: DOMRect): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Where the note goes: below, above, right of or left of the badge, the first spot that covers no card and fits on the screen. On a crowded small screen
 * where none of those is free, the free spot nearest the badge (a phone's turn band, the gap between the two battlefields); only when the screen has no
 * free spot at all, the one that covers the least.
 */
export function placeNote(badge: DOMRect, size: { width: number; height: number }, cardRects: readonly DOMRect[], screen: { width: number; height: number }): { left: number; top: number } {
  // The badge itself stays in sight, as a card does.
  const cards = [...cardRects, badge];
  const clampX = (x: number) => Math.max(GAP, Math.min(x, screen.width - size.width - GAP));
  const clampY = (y: number) => Math.max(GAP, Math.min(y, screen.height - size.height - GAP));
  const fits = (s: { left: number; top: number }) => s.left >= 0 && s.top >= 0 && s.left + size.width <= screen.width && s.top + size.height <= screen.height;
  const cover = (s: { left: number; top: number }) => cards.reduce((n, c) => n + overlap({ left: s.left, top: s.top, right: s.left + size.width, bottom: s.top + size.height }, c), 0);
  const beside = [
    { left: clampX(badge.left), top: badge.bottom + GAP },
    { left: clampX(badge.left), top: badge.top - GAP - size.height },
    { left: badge.right + GAP, top: clampY(badge.top) },
    { left: badge.left - GAP - size.width, top: clampY(badge.top) },
  ].filter(fits);
  const free = beside.find((s) => cover(s) === 0);
  if (free) return free;
  const xs = [...new Set([clampX(badge.left), GAP, clampX(screen.width - size.width - GAP)])];
  const scan: { left: number; top: number }[] = [];
  for (let top = GAP; top + size.height <= screen.height - GAP; top += 4) for (const left of xs) scan.push({ left, top });
  const away = (s: { left: number; top: number }) => Math.abs(s.top - badge.bottom) + Math.abs(s.left - badge.left);
  let best = beside[0] ?? { left: clampX(badge.left), top: clampY(badge.bottom + GAP) };
  let bestCover = cover(best);
  let bestAway = away(best);
  for (const s of [...beside, ...scan]) {
    const c = cover(s);
    const a = away(s);
    if (c < bestCover || (c === bestCover && a < bestAway)) {
      best = s;
      bestCover = c;
      bestAway = a;
    }
  }
  return best;
}

export function TapExplain({ view }: { view?: unknown }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const shownRef = useRef<Shown | null>(null);
  shownRef.current = shown;

  useEffect(() => {
    const doc = document;
    const onClick = (e: MouseEvent) => {
      if (noteRef.current?.contains(e.target as Node)) return setShown(null);
      const el = explained(e.target);
      const open = shownRef.current;
      if (el === null) {
        if (open !== null) setShown(null);
        return;
      }
      if (open?.el === el) return setShown(null);
      setShown({ el, text: explanationOf(el)! });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && shownRef.current !== null) {
        e.preventDefault(); // closing the note is all Escape does here: the prompt's own Escape (cancel) is left alone
        setShown(null);
        return;
      }
      if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || !(e.target instanceof HTMLElement) || !e.target.hasAttribute(FOCUS_MARK)) return;
      const el = explained(e.target);
      if (el !== e.target) return;
      e.preventDefault(); // Enter or Space on a badge opens its note, not the prompt's main button
      setShown(shownRef.current?.el === el ? null : { el, text: explanationOf(el)! });
    };
    doc.addEventListener('click', onClick);
    doc.addEventListener('keydown', onKey);
    return () => {
      doc.removeEventListener('click', onClick);
      doc.removeEventListener('keydown', onKey);
    };
  }, []);

  // The badges on screen change with the game and the prompt (a player to choose): each one there now takes the keyboard focus.
  useEffect(() => {
    makeBadgesFocusable();
    let frame: number | null = null;
    const observer = new MutationObserver(() => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        makeBadgesFocusable();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'title', 'data-hint'] });
    return () => {
      observer.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);

  // When the game moves on, the note follows its badge: closed when the badge is gone, the new words when they changed.
  useEffect(() => {
    const open = shownRef.current;
    if (open === null) return;
    const text = open.el.isConnected ? explanationOf(open.el) : null;
    if (text === null) setShown(null);
    else if (text !== open.text) setShown({ el: open.el, text });
  }, [view]);

  useLayoutEffect(() => {
    const note = noteRef.current;
    if (shown === null || note === null) return setPos(null);
    if (!shown.el.isConnected) return setShown(null);
    const cards = [...document.querySelectorAll(CARD_SELECTOR)].filter((c) => !c.closest('.player-panel')).map((c) => c.getBoundingClientRect());
    const r = note.getBoundingClientRect();
    setPos(placeNote(shown.el.getBoundingClientRect(), { width: r.width, height: r.height }, cards, { width: window.innerWidth, height: window.innerHeight }));
  }, [shown]);

  return (
    <div className="tap-explain-live" role="status" aria-live="polite">
      {shown !== null && (
        <div ref={noteRef} className="tap-explain" data-tap-explain="" style={pos === null ? { visibility: 'hidden', left: 0, top: 0 } : { left: pos.left, top: pos.top }}>
          {shown.text}
        </div>
      )}
    </div>
  );
}
