/**
 * The stack's details as a player reads them: the table's pile shows the cards, and pointing at one opens the card zoom with that spell's or ability's
 * details (board/StackPanel.tsx StackItemDetails in board/GameBoard.tsx Zoom).
 */
import { fireEvent } from '@testing-library/react';

/** The pile's cards, the top of the stack first. */
export function pileCards(root: ParentNode = document): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('.table-stack-item')].reverse();
}

/** Points at the pile's card of `id` (the top of the stack by default) and leaves the pointer there; returns the zoom's details. */
export function pointAtStack(id?: string, root: ParentNode = document): HTMLElement {
  const card = id === undefined ? pileCards(root)[0] : root.querySelector<HTMLElement>(`.table-stack-item[data-table-stack-id="${id}"]`);
  if (!card) throw new Error(`no card on the stack pile${id === undefined ? '' : ` for ${id}`}`);
  fireEvent.mouseEnter(card);
  const shown = root.querySelector<HTMLElement>('.zoom:not(.zoom-empty) .zoom-stack');
  if (!shown) throw new Error(`no stack details in the zoom of ${card.dataset.tableStackId}`);
  return shown;
}

/** Every pile card's details, the top of the stack first: each one pointed at in turn and copied (with its object id in `data-stack-id`). */
export function stackDetails(root: ParentNode = document): HTMLElement[] {
  return pileCards(root).map((card) => {
    const shown = pointAtStack(card.dataset.tableStackId, root);
    const copy = shown.cloneNode(true) as HTMLElement;
    copy.dataset.stackId = card.dataset.tableStackId;
    fireEvent.mouseLeave(card);
    return copy;
  });
}

/** The elements matching `selector` in every pile card's details, the top of the stack first. */
export function inStack(selector: string, root: ParentNode = document): HTMLElement[] {
  return stackDetails(root).flatMap((d) => [...d.querySelectorAll<HTMLElement>(selector)]);
}
