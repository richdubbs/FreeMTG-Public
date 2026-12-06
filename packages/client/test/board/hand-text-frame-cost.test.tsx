/**
 * Card mana costs on hand cards stay in their natural top-right corner of the title bar (cards.css .frame-title),
 * never repositioned to the bottom-left under the name bar.
 */
import { render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CardFrame } from '../../src/cards/CardFrame';
import { modelFromDef } from '../../src/cards/model';
import { def } from '../card-fixtures';
import { injectBoardCss } from './css';

function costIn(overlap: 'yes' | 'no', name: string, where: 'hand-card' | 'board-card' = 'hand-card') {
  const { container } = render(
    <div className="game-board" data-overlap={overlap}>
      <div className={where}>
        <CardFrame card={modelFromDef(def(name))} />
      </div>
    </div>,
  );
  return [...container.querySelectorAll<HTMLElement>('.frame-title > .mana-cost')].map((m) => getComputedStyle(m).position);
}

describe('hand card mana cost stays in the top-right corner of the title bar', () => {
  beforeAll(() => injectBoardCss());
  afterEach(() => document.body.replaceChildren());

  it('keeps the mana cost in the title bar on hand cards (both overlapping and non-overlapping) and battlefield cards', () => {
    expect(costIn('yes', 'Llanowar Elves')).not.toContain('absolute');
    expect(costIn('no', 'Llanowar Elves')).not.toContain('absolute');
    expect(costIn('yes', 'Llanowar Elves', 'board-card')).not.toContain('absolute');
  });

  it('keeps split card mana costs in their own name bars', () => {
    expect(costIn('yes', 'Fire // Ice')).not.toContain('absolute');
  });
});
