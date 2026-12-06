/**
 * Every kind of counter on a crowded table: a board card draws up to four kinds and folds the rest into an "N more" chip that names them (the zoom shows
 * them all), and a card too narrow for more than one badge (a phone table) keeps the first kind, marks "…" for the others and writes +1/+1 and -1/-1 as
 * "+3" / "−2". Driven with the real engine: counters put on a creature of each player (CR 122.1), the board drawn for p1.
 */
import { render } from '@testing-library/react';
import type { CardDef, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { CardOverlay, MAX_BOARD_COUNTERS, overlayOf } from '../../src/board/CardOverlay';
import { cssRules } from './css';
import { find, pass, scenario } from '../../../engine/test/m3/scenario';

const DEFS: CardDef[] = [compileCard({ name: 'Test Bear', layout: 'normal', mana_cost: '{1}{G}', type_line: 'Creature — Bear', oracle_text: '', colors: [], keywords: [], power: '2', toughness: '2' } as OracleCard)];

function board(): { s: GameState; mine: string; theirs: string } {
  let s = scenario([], { p1: { battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  const mine = find(s, 'Test Bear', 'battlefield', 'p1');
  const theirs = find(s, 'Test Bear', 'battlefield', 'p2');
  s = structuredClone(s);
  for (const id of [mine, theirs]) s.objects[id]!.counters = { '+1/+1': 1, shield: 1, stun: 2, oil: 4, charge: 11, time: 3 };
  return { s, mine, theirs };
}

const slot = (c: HTMLElement, id: string) => c.querySelector(`[data-object-id="${id}"]`) ?? c.querySelector(`[data-id="${id}"]`);

describe('counters on small cards', () => {
  it('a board card with six kinds draws three and "3 more" naming the rest, on both sides; the zoom overlay draws all six', () => {
    const { s, mine, theirs } = board();
    const { container } = render(<GameBoard view={viewFor(s, 'p1')} />);
    for (const id of [mine, theirs]) {
      const card = slot(container, id) as HTMLElement;
      expect(card, `slot for ${id}`).not.toBeNull();
      const list = card.querySelector('.card-counters')!;
      expect([...list.querySelectorAll('.card-counter:not(.card-counter-more)')].map((li) => li.getAttribute('data-counter'))).toEqual(['+1/+1', 'shield', 'stun']);
      const more = list.querySelector('[data-more="cap"]')!;
      expect(more.textContent).toContain('3 more');
      expect(more.getAttribute('title')).toContain('4 oil counters, 11 charge counters, 3 time counters');
    }
    const overlay = overlayOf(s.objects[mine]!, DEFS[0]!, 0, null, false);
    const zoom = render(<CardOverlay overlay={overlay} maxSymbols={99} />).container;
    expect(zoom.querySelectorAll('.card-counter').length).toBe(6);
    expect(zoom.querySelector('[data-more="cap"]')).toBeNull();
    expect(MAX_BOARD_COUNTERS).toBe(4);
  });

  it('a narrow card has the screen-reader list of the others and short +N / −N counts for +1/+1 and -1/-1', () => {
    const { s, mine } = board();
    s.objects[mine]!.counters = { '-1/-1': 2, shield: 1 };
    const overlay = overlayOf(s.objects[mine]!, DEFS[0]!, 0, null, false);
    const c = render(<CardOverlay overlay={overlay} maxCounters={MAX_BOARD_COUNTERS} />).container;
    expect(c.querySelector('[data-counter="-1/-1"] .card-counter-short')!.textContent).toBe('−2');
    expect(c.querySelector('[data-more="narrow"]')!.textContent).toBe('1 more kind of counter: 1 shield counter (point at the card or hold it to see them all)');
  });

  it('the stylesheet hides the narrow extras on wide cards and shows them under a card narrower than 54px', () => {
    const rules = cssRules();
    const base = rules.find((r) => !r.media && r.selectors.includes('.card-counter-short'))!;
    expect(base.decls.display).toBe('none');
    const narrow = rules.filter((r) => r.media?.includes('width < 54px'));
    expect(narrow.some((r) => r.selectors.includes('.card-counters > .card-counter:not(:first-child)') && r.decls.display === 'none')).toBe(true);
    expect(narrow.some((r) => r.selectors.includes('.card-counter-short') && r.decls.display === 'inline')).toBe(true);
  });
});
