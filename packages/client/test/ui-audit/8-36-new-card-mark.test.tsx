/**
 * A permanent that arrives on the table is marked "New" (a tag and an outline, also its description for screen readers) until the player at this screen
 * makes their next choice, or at the latest until the turn after it arrived is over; for both players' cards, in a pile too. Driven with the real engine.
 */
import { render } from '@testing-library/react';
import type { CardDef, GameState, GameView, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { ArrivalTracker } from '../../src/board/arrivals';
import { act, find, findAll, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [card('Test Forest', 'Basic Land — Forest', '({T}: Add {G}.)'), card('Test Bear', 'Creature — Bear', '', ['2', '2'])];

const start = (): GameState =>
  scenario([], { p1: { battlefield: ['Test Forest', 'Test Forest', 'Test Forest'], hand: ['Test Forest', 'Test Bear'] }, p2: { battlefield: ['Test Forest'] }, defs: DEFS });

const marked = () => [...document.querySelectorAll('.board-card.is-new')].map((e) => e.getAttribute('data-object-id'));

describe('a card that arrives on the table is marked New', () => {
  it('until the player makes their next choice; a land joining a pile is the pile card that shows the tag', () => {
    let s = start();
    const { rerender } = render(<GameBoard view={viewFor(s, 'p1')} />);
    // nothing on the table when the board opens is new
    expect(marked()).toEqual([]);
    const land = find(s, 'Test Forest', 'hand', 'p1');
    s = act(s, { type: 'playLand', player: 'p1', card: land });
    rerender(<GameBoard view={viewFor(s, 'p1')} />);
    const played = findAll(s, 'Test Forest', 'battlefield', 'p1').at(-1)!;
    expect(marked()).toEqual([played]);
    const el = document.querySelector(`.board-card[data-object-id="${played}"]`)!;
    expect(el.querySelector('.new-tag')?.textContent).toBe('New');
    // said to screen readers too, as the card's description
    const tagId = el.querySelector('.new-tag')!.id;
    expect(el.getAttribute('aria-describedby')?.split(' ')).toContain(tagId);
    // the land joins the pile of Forests: it is the card shown whole, with the count
    const slot = el.closest('.bf-slot')!;
    expect(slot.classList.contains('is-piled')).toBe(true);
    // the pile's count says so too (on a small card the count would cover the card's own tag)
    expect(slot.querySelector('.bf-pile-count')?.textContent).toBe('×4 New');

    // the next choice (casting the Bear) ends the land's mark; the Bear is on the stack, not the table
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Bear', 'hand', 'p1') });
    while (s.pending?.kind === 'payCost') s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } });
    rerender(<GameBoard view={viewFor(s, 'p1')} />);
    expect(marked()).toEqual([]);
    expect(slot.querySelector('.bf-pile-count')?.textContent).toBe('×4');
    // both pass: it resolves and arrives, new until Alice's next choice
    while (s.zones.stack.length > 0) s = act(s, { type: 'pass', player: s.pending!.player });
    rerender(<GameBoard view={viewFor(s, 'p1')} />);
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    expect(marked()).toEqual([bear]);
    s = act(s, { type: 'pass', player: 'p1' });
    rerender(<GameBoard view={viewFor(s, 'p1')} />);
    expect(marked()).toEqual([]);
  });

  it('the opponent\'s card stays marked through turns the game passes for the player, and ends once the next turn is over', () => {
    const t = new ArrivalTracker();
    const v = (turn: number, onTable: string[], decider: string | null): GameView =>
      ({
        objects: Object.fromEntries(onTable.map((id) => [id, { id, zone: 'battlefield' }])),
        turn: { number: turn },
        pending: decider ? { player: decider } : null,
      }) as unknown as GameView;
    expect([...t.update(v(4, ['a'], 'p2'), 'p1')]).toEqual([]);
    // Bob's turn: his creature arrives; Alice's stops pass for her (Bob decides every time)
    expect([...t.update(v(5, ['a', 'b'], 'p2'), 'p1')]).toEqual(['b']);
    expect([...t.update(v(5, ['a', 'b'], 'p2'), 'p1')]).toEqual(['b']);
    // still new at the start of Alice's turn, until she acts
    expect([...t.update(v(6, ['a', 'b'], 'p1'), 'p1')]).toEqual(['b']);
    // Bob's own mark ended with his choices
    expect([...t.update(v(6, ['a', 'b'], 'p1'), 'p2')]).toEqual([]);
    // two turns later it is no longer new even with no choice of Alice's
    const u = new ArrivalTracker();
    u.update(v(4, ['a'], 'p2'), 'p1');
    u.update(v(5, ['a', 'b'], 'p2'), 'p1');
    expect([...u.update(v(7, ['a', 'b'], 'p2'), 'p1')]).toEqual([]);
    // Bob's creature leaves and comes back: a new object (CR 400.7), new again; Alice's choice before it does not end that mark
    expect([...t.update(v(6, ['a', 'c'], 'p1'), 'p1')]).toEqual(['c']);
    // Alice chose (the view before waited on her): only what arrived after it is new
    expect([...t.update(v(6, ['a', 'c', 'd'], 'p2'), 'p1')]).toEqual(['d']);
  });

  it('a replay marks nothing', () => {
    let s = start();
    const { rerender } = render(<GameBoard view={viewFor(s, 'p1')} seats={[]} />);
    s = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Test Forest', 'hand', 'p1') });
    rerender(<GameBoard view={viewFor(s, 'p1')} seats={[]} />);
    expect(marked()).toEqual([]);
  });
});
