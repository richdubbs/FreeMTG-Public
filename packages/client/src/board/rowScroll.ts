/**
 * A battlefield row that stays inside its battlefield's box: its cards shrink to share its width down to a readable minimum (board.css `--cw-min`),
 * and past that the row scrolls sideways instead of wrapping onto more lines. This hook marks a row that has more cards than it can show
 * (`data-scroll`), with which ends hold hidden cards (`data-more-start`, `data-more-end`, for the scroll hints), and lets a mouse wheel scroll it.
 */
import { useLayoutEffect, useRef, type RefObject } from 'react';

function mark(row: HTMLElement): void {
  const over = row.scrollWidth > row.clientWidth + 1;
  const set = (name: string, on: boolean) => {
    if (on) row.setAttribute(name, '');
    else row.removeAttribute(name);
  };
  set('data-scroll', over);
  set('data-more-start', over && row.scrollLeft > 1);
  set('data-more-end', over && row.scrollLeft + row.clientWidth < row.scrollWidth - 1);
  // how many cards each end hides (more than half out of view), shown in its hint: a row of 40 tokens says how many are off to the side
  const [before, after] = over ? hiddenCounts(row) : [0, 0];
  const count = (name: string, n: number) => {
    if (n > 0) row.setAttribute(name, String(n));
    else row.removeAttribute(name);
  };
  count('data-more-start-n', before);
  count('data-more-end-n', after);
}

/** The row's cards whose middle is left of its box, and those whose middle is right of it. */
export function hiddenCounts(row: HTMLElement): [number, number] {
  const box = row.getBoundingClientRect();
  let before = 0;
  let after = 0;
  for (const child of Array.from(row.children)) {
    const r = child.getBoundingClientRect();
    if (r.width === 0) continue;
    const mid = (r.left + r.right) / 2;
    if (mid < box.left) before++;
    else if (mid > box.right) after++;
  }
  return [before, after];
}

/** `deps`: what changes the row's content width (its card count and units); the row's own size is watched. */
export function useRowScroll(deps: readonly unknown[]): RefObject<HTMLDivElement> {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const row = ref.current;
    if (row === null) return;
    mark(row);
    const update = () => mark(row);
    // A vertical wheel scrolls a crowded row sideways while the row can move that way; at its end the wheel goes on to the page. On the shared 3D
    // table the wheel zooms the camera (useTableCamera.ts), and a pinch (ctrl + wheel) always zooms, so neither is taken here.
    const wheel = (e: WheelEvent) => {
      if (!row.hasAttribute('data-scroll') || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      if (row.closest('.table-plane') !== null) return;
      const room = e.deltaY > 0 ? row.scrollWidth - row.clientWidth - row.scrollLeft : row.scrollLeft;
      if (room <= 1) return;
      e.preventDefault();
      row.scrollLeft += e.deltaY;
    };
    row.addEventListener('scroll', update, { passive: true });
    row.addEventListener('wheel', wheel, { passive: false });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    ro?.observe(row);
    for (const child of Array.from(row.children)) ro?.observe(child);
    return () => {
      row.removeEventListener('scroll', update);
      row.removeEventListener('wheel', wheel);
      ro?.disconnect();
    };
  }, deps);
  return ref;
}
