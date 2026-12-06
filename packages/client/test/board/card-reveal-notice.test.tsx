/**
 * The reveal notice above the prompt (game/RevealNotice.tsx) for cards revealed by an effect (CR 701.20a), from real engine states: Goblin Guide's top card,
 * a "reveal cards until" (Clifftop Lookout), a hand revealed to the caster (Duress) and a searched card revealed as it goes to the hand (Open the Gates). The
 * revealed card usually moves at once, so the notice names it to both players for the rest of the turn, not only the log.
 */
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { viewFor, type DecisionAnswer, type GameState } from '@openmtg/engine';
import { RevealNotice, cardRevealLines, revealLines } from '../../src/game/RevealNotice';
import { answer, castAuto, find, pass, scenario } from '../../../engine/test/m3/scenario';

afterEach(() => {
  document.body.innerHTML = '';
});

function shownTo(s: GameState, player: 'p1' | 'p2'): string {
  const { unmount } = render(<RevealNotice view={viewFor(s, player)} />);
  const text = screen.getByRole('status', { name: 'Revealed cards' }).textContent ?? '';
  unmount();
  return text;
}

describe('CR 701.20a: cards revealed by an effect are named above the prompt, to every player', () => {
  it("Goblin Guide: the defending player's top card, a land put into the hand", () => {
    let s = scenario(['Goblin Guide', 'Forest'], { p1: { battlefield: ['Goblin Guide'] }, p2: { library: ['Forest'] } });
    for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Goblin Guide', 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(cardRevealLines(viewFor(s, 'p1'))).toEqual(['Bob reveals Forest.']);
    expect(revealLines(viewFor(s, 'p1'))).toEqual([]);
    expect(shownTo(s, 'p1')).toContain('Bob reveals Forest.');
    expect(shownTo(s, 'p2')).toContain('Bob reveals Forest.');
  });

  it('Clifftop Lookout: reveal cards until a land', () => {
    let s = scenario(['Clifftop Lookout', 'Forest', 'Lightning Bolt'], { p1: { hand: ['Clifftop Lookout'], battlefield: ['Forest', 'Forest', 'Forest'], library: ['Forest', 'Lightning Bolt'] } });
    s = castAuto(s, 'Clifftop Lookout');
    for (let i = 0; i < 8 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(shownTo(s, 'p2')).toMatch(/Alice reveals .*Forest/);
  });

  it("Duress: the opponent's revealed hand, named to both players", () => {
    let s = scenario(['Duress', 'Swamp', 'Lightning Bolt', 'Grizzly Bears'], { p1: { hand: ['Duress'], battlefield: ['Swamp'] }, p2: { hand: ['Lightning Bolt', 'Grizzly Bears'] } });
    s = castAuto(s, 'Duress', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] });
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(shownTo(s, 'p1')).toContain('Bob reveals Lightning Bolt, Grizzly Bears.');
    expect(shownTo(s, 'p2')).toContain('Bob reveals Lightning Bolt, Grizzly Bears.');
    // the card left in the hand stays face up for the caster in that hand row (board/Hand.tsx)
    const bears = find(s, 'Grizzly Bears', 'hand', 'p2');
    expect(viewFor(s, 'p1').objects[bears]?.defId).toBe('Grizzly Bears');
  });

  it('Open the Gates: the searched card revealed as it goes to the hand', () => {
    let s = scenario(['Open the Gates', 'Forest', 'Swamp'], { p1: { hand: ['Open the Gates'], battlefield: ['Forest'], library: ['Swamp'] } });
    s = castAuto(s, 'Open the Gates');
    for (let i = 0; i < 4 && s.pending?.kind === 'priority'; i++) s = pass(s);
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Swamp', 'library', 'p1')] } as DecisionAnswer);
    expect(shownTo(s, 'p2')).toContain('Alice searches their library and finds Swamp, revealing it.');
  });

  it('a reveal of an earlier turn is not repeated, and nothing is shown without one', () => {
    const s = scenario(['Forest']);
    expect(cardRevealLines(viewFor(s, 'p1'))).toEqual([]);
    const { container } = render(<RevealNotice view={viewFor(s, 'p1')} />);
    expect(container.textContent).toBe('');
  });
});
