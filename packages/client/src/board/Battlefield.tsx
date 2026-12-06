/**
 * One player's battlefield (CR 403), Arena-style: the main line holds only the creatures, each with the cards attached to it; the
 * row behind it holds the lands at the left and every other permanent (artifacts, enchantments, planeswalkers, battles) at the right. The top players'
 * battlefields are mirrored (that row at the far edge), so each player's creatures face the middle of the table.
 *
 * A row stays inside the battlefield's box: its cards shrink to share its width (`--units`: a tapped card is as wide as a card is tall; an attachment is
 * tucked under its host) down to a readable minimum, and past that the row scrolls sideways, with a hint at the end that holds hidden cards
 * (rowScroll.ts). Its padding leaves room above and below, so a lifted, attacking or animated card is not cut off.
 */
import type { CSSProperties, ReactNode } from 'react';
import type { PlayerId } from '@openmtg/engine';
import { useBoard } from './context';
import { CardSlot } from './CardSlot';
import { battlefieldRows, collapseTokenRuns, pileRuns, playerName, type PermanentInfo } from './model';
import { useRowScroll } from './rowScroll';

/** How many untapped card widths a row needs: tapped cards are turned sideways (CR 701.26a); attachments are tucked under their host (no extra width). */
export function rowUnits(cards: readonly PermanentInfo[]): number {
  let units = 0;
  for (const c of cards) units += c.obj.tapped ? 1.4 : 1;
  return Math.max(1, units);
}

/**
 * The lands and the other permanents draw identical neighbours as a pile (model.ts `pileRuns`): each card after the first covers most of the one before it,
 * which shows a strip (`PILE_STEP` of a card width), and the last shows the pile's size. The creatures are never piled.
 */
export const PILE_STEP = 0.4;

/** `rowUnits` of a row whose identical neighbours are piled: a tucked card adds only its strip. */
export function pileUnits(cards: readonly PermanentInfo[]): number {
  const runs = pileRuns(cards);
  let units = 0;
  cards.forEach((c, i) => (units += runs[i]!.tucked ? PILE_STEP : c.obj.tapped ? 1.4 : 1));
  return Math.max(1, units);
}

/**
 * Width in card units, item count per plane, and plane count (1 or 2) to pack `cards`'s piles onto at most two horizontal planes in the
 * right-hand support wing. Each contiguous pile is kept whole so a stacked pile never breaks across lines.
 */
export function twoPlaneUnits(cards: readonly PermanentInfo[]): { units: number; items: number; planes: 1 | 2 } {
  if (cards.length === 0) return { units: 0, items: 1, planes: 1 };
  const runs = pileRuns(cards);
  const runWidths: number[] = [];
  cards.forEach((c, i) => {
    if (runs[i]!.tucked) runWidths[runWidths.length - 1]! += PILE_STEP;
    else runWidths.push(c.obj.tapped ? 1.4 : 1);
  });
  if (runWidths.length <= 1) return { units: Math.max(1, runWidths[0] ?? 1), items: 1, planes: 1 };
  const total = runWidths.reduce((a, b) => a + b, 0);
  let bestU = total;
  let bestN = runWidths.length;
  let left = 0;
  for (let k = 1; k < runWidths.length; k++) {
    left += runWidths[k - 1]!;
    const u = Math.max(left, total - left);
    if (u < bestU - 1e-6) {
      bestU = u;
      bestN = Math.max(k, runWidths.length - k);
    }
  }
  return { units: Math.max(1, bestU), items: Math.max(1, bestN), planes: 2 };
}

function Row({ cards, kind, label }: { cards: PermanentInfo[]; kind: 'creatures' | 'lands' | 'others'; label: string }) {
  const { arrived, selected, selectable, playable, targeted, interaction } = useBoard();
  const stacked = collapseTokenRuns(cards, { selected, selectable, playable, targeted, marks: interaction.marks });
  const visibleCards = stacked.map((s) => s.card);
  const piled = kind !== 'creatures';
  const rawRuns = piled ? pileRuns(visibleCards) : null;
  // Never tuck a collapsed token stack into an adjacent non-token pile; keep its own count badge intact.
  const runs = rawRuns
    ? rawRuns.map((r, i) => (stacked[i]!.stackCount > 1 ? { tucked: false, count: 1 } : r))
    : null;
  const twoRows = kind === 'creatures' && visibleCards.length >= 9;
  const rawUnits = piled ? pileUnits(visibleCards) : rowUnits(visibleCards);
  const units = (twoRows ? Math.max(1, rawUnits / 2) : rawUnits).toFixed(2);
  const shown = runs ? runs.filter((r) => !r.tucked).length : twoRows ? Math.ceil(visibleCards.length / 2) : visibleCards.length;
  const wing = kind === 'others' ? twoPlaneUnits(visibleCards) : null;
  const style = {
    '--n': Math.max(1, shown),
    '--units': units,
    ...(wing ? { '--plane-u': wing.units.toFixed(2), '--plane-n': wing.items, '--planes': wing.planes } : {}),
  } as CSSProperties;
  const ref = useRowScroll([visibleCards.length, units]);
  const renderSlot = (i: number) => {
    const entry = stacked[i]!;
    const p = entry.card;
    const isStack = entry.stackCount > 1;
    const stackNew = isStack && entry.ids.some((id) => arrived?.has(id));
    const pileCount = runs ? runs[i]!.count : 1;
    return (
      <div
        role="listitem"
        className={`bf-slot${isStack ? ' is-token-stack' : ''}${runs?.[i]!.tucked ? ' is-piled' : ''}${runs?.[i]!.tucked && p.obj.tapped ? ' is-piled-tapped' : ''}`}
        data-stack-count={isStack ? entry.stackCount : undefined}
        key={p.id}
      >
        <CardSlot id={p.id} size="small" />
        {isStack ? (
          <span
            className={`bf-pile-count bf-token-stack-count${stackNew ? ' is-new' : ''}`}
            title={`${entry.stackCount} identical ${p.name} tokens`}
            aria-label={`${entry.stackCount} identical ${p.name} tokens`}
          >
            {`\u00d7${entry.stackCount}${stackNew ? ' New' : ''}`}
          </span>
        ) : pileCount > 1 ? (
          // A pile whose top card is new says so on its count: on a small card the count would cover the card's own "New" tag.
          <span className={`bf-pile-count${arrived?.has(p.id) ? ' is-new' : ''}`} aria-hidden="true">
            {`\u00d7${pileCount}${arrived?.has(p.id) ? ' New' : ''}`}
          </span>
        ) : null}
      </div>
    );
  };
  // In `.bf-others`, wrap multi-card piles in `.bf-run` so wrapping across planes never splits a pile in half; single cards stay direct children.
  const children: ReactNode[] = [];
  if (kind === 'others' && runs) {
    let i = 0;
    while (i < visibleCards.length) {
      let end = i + 1;
      while (end < visibleCards.length && runs[end]!.tucked) end++;
      if (end - i > 1) {
        children.push(
          <div className="bf-run" role="presentation" key={visibleCards[i]!.id}>
            {visibleCards.slice(i, end).map((_, k) => renderSlot(i + k))}
          </div>,
        );
      } else {
        children.push(renderSlot(i));
      }
      i = end;
    }
  } else {
    visibleCards.forEach((_, i) => children.push(renderSlot(i)));
  }
  return (
    <div
      ref={ref}
      className={`bf-row bf-${kind}${visibleCards.length === 0 ? ' is-empty' : ''}`}
      data-rows={twoRows ? '2' : undefined}
      role="list"
      aria-label={label}
      style={style}
    >
      {children}
    </div>
  );
}

export function Battlefield({ player, mirrored }: { player: PlayerId; mirrored: boolean }) {
  const { view } = useBoard();
  const { creatures, lands, others } = battlefieldRows(view, player);
  const name = playerName(view, player);
  const mainLine = <Row key="creatures" cards={creatures} kind="creatures" label={`${name}'s creatures`} />;
  const supportStyle = {
    '--lands-u': pileUnits(lands).toFixed(2),
    '--others-u': (others.length === 0 ? 0 : pileUnits(others)).toFixed(2),
  } as CSSProperties;
  const support = (
    <div key="support" className="bf-support" style={supportStyle}>
      <Row cards={lands} kind="lands" label={`${name}'s lands`} />
      <Row cards={others} kind="others" label={`${name}'s other permanents`} />
    </div>
  );
  return (
    <section className={`battlefield ${mirrored ? 'bf-far' : 'bf-near'}`} aria-label={`${name}'s battlefield`} data-player-id={player}>
      {mirrored ? [support, mainLine] : [mainLine, support]}
    </section>
  );
}
