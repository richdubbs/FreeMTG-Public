/**
 * The prompt's action row (Pass priority, Hold priority, Mana abilities ...) is pinned at the bottom edge of the prompt when it stands in the prompt
 * (prompts.css `.prompt-actions`, position: sticky): what scrolls under it is covered. A card's list of actions opened in the prompt (Cast, Transmute,
 * Cycling) sits after the chips and could open under that row, its last buttons hidden. This scrolls the prompt just enough for the list to end above it.
 */

const GAP = 8;

function pinnedRow(menu: HTMLElement): HTMLElement | null {
  const bar = menu.closest('.prompt-bar') ?? menu.parentElement;
  for (const row of bar?.querySelectorAll<HTMLElement>('.prompt-actions') ?? []) {
    if (row.classList.contains('prompt-on-table') || row.classList.contains('prompt-on-stage')) continue;
    if (getComputedStyle(row).position === 'sticky') return row;
  }
  return null;
}

function scroller(e: HTMLElement): HTMLElement | null {
  for (let p = e.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}

/** Scroll the prompt so `menu` ends above the pinned action row; nothing when it already does or nothing is pinned. */
export function revealAbovePinned(menu: HTMLElement): void {
  const row = pinnedRow(menu);
  if (row === null) return;
  const over = menu.getBoundingClientRect().bottom - row.getBoundingClientRect().top + GAP;
  if (over <= GAP) return;
  const box = scroller(menu);
  if (box !== null) box.scrollTop += over;
}

/**
 * A card's list of actions opens after every chip, at the foot of the prompt. When the prompt scrolls (a short rail: the stack panel takes the rest of a
 * laptop-height screen), that spot can be below the visible part, or under the row of main actions pinned at the prompt's bottom edge (.prompt-actions,
 * position: sticky), where the buttons can be seen through the row's backdrop but not clicked. This scrolls the nearest scrolling box just enough to
 * bring the list above that row, keeping its top in sight when it is taller than the room left.
 */
export function revealMenu(menu: HTMLElement): void {
  let box: HTMLElement | null = menu.parentElement;
  while (box !== null) {
    const y = getComputedStyle(box).overflowY;
    if (y === 'auto' || y === 'scroll') break;
    box = box.parentElement;
  }
  if (box === null) return;
  const area = box.getBoundingClientRect();
  const pinned = box.querySelector<HTMLElement>('.prompt-actions');
  const pinnedTop = pinned !== null && !menu.contains(pinned) ? pinned.getBoundingClientRect().top : Infinity;
  // the pinned row counts only when it sits inside the visible part of the box (on a phone it is drawn on the table instead)
  const bottom = pinnedTop > area.top && pinnedTop < area.bottom ? pinnedTop : area.bottom;
  const m = menu.getBoundingClientRect();
  if (m.top < area.top) box.scrollTop -= area.top - m.top;
  else if (m.bottom > bottom) box.scrollTop += Math.min(m.bottom - bottom, m.top - area.top);
}
