/**
 * Playing with cards revealed (CR 401.2, 401.5, 402.3): "Play with the top card of your library revealed" (Future Sight) shows the top card to every
 * player and says so on its owner's library too; "You may look at the top card of your library any time" (Lens of Clarity) shows it to its owner only;
 * "Your opponents play with their hands revealed" (Telepathy) shows the hand to the other player and tells the player whose hand it is. Nothing stays
 * shown once the permanent has left. Driven with the real engine.
 */
import { render, screen } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { find, labels, scenario } from '../../../engine/test/m3/scenario';

const libraryLabels = (): string[] => screen.getAllByLabelText(/^Library: /).map((e) => e.getAttribute('aria-label')!);
/** The permanent `name` of Alice's put into her graveyard (test setup only). */
function gone(s: GameState, name: string): GameState {
  const id = find(s, name, 'battlefield', 'p1');
  return { ...s, objects: { ...s.objects, [id]: { ...s.objects[id]!, zone: 'graveyard' } }, zones: { ...s.zones, battlefield: s.zones.battlefield.filter((x) => x !== id), graveyard: { ...s.zones.graveyard, p1: [...s.zones.graveyard.p1!, id] } } };
}

describe('playing with cards revealed', () => {
  it('Future Sight: both players read the top card, and its owner is told every player sees it', () => {
    const s = scenario(['Future Sight', 'Forest'], { p1: { battlefield: ['Future Sight'], library: ['Forest'] } });
    render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(libraryLabels()).toContain('Library: 21 cards; top card revealed to every player: Forest');
    // the action the prompt lists for it (prompts list every legal action by its label)
    expect(labels(s, 'p1')).toContain('Play Forest from library');
  });
  it('Future Sight: the other player reads the top card as revealed to every player; hidden again once Future Sight has left', () => {
    const s = scenario(['Future Sight', 'Forest'], { p1: { battlefield: ['Future Sight'], library: ['Forest'] } });
    const r = render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(libraryLabels()).toContain('Library: 21 cards; top card revealed to every player: Forest');
    r.unmount();
    render(<GameBoard view={viewFor(gone(s, 'Future Sight'), 'p2')} />);
    expect(libraryLabels().some((l) => l.includes('Forest'))).toBe(false);
  });
  it('Lens of Clarity: only its owner sees the top card, worded as a look, never as revealed', () => {
    const s = scenario(['Lens of Clarity', 'Forest'], { p1: { battlefield: ['Lens of Clarity'], library: ['Forest'] } });
    const r = render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(libraryLabels()).toContain('Library: 21 cards; you may look at the top card: Forest');
    r.unmount();
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(libraryLabels().some((l) => l.includes('Forest'))).toBe(false);
  });
  it('Telepathy: the opponent\'s hand is face up for Alice, and Bob is told his hand is revealed', () => {
    const s = scenario(['Telepathy', 'Grizzly Bears'], { p1: { battlefield: ['Telepathy'], hand: ['Grizzly Bears'] }, p2: { hand: ['Grizzly Bears'] } });
    const r = render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.getByLabelText("Bob's hand: 1 card, 1 of them seen by you")).toBeTruthy();
    expect(screen.getByLabelText("Alice's hand (1)")).toBeTruthy();
    r.unmount();
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(screen.getByLabelText("Bob's hand (1), revealed to every player")).toBeTruthy();
    expect(screen.getByLabelText("Alice's hand: 1 card")).toBeTruthy();
  });
  it('Telepathy: once it has left, the hand is hidden again and no longer marked revealed', () => {
    const s = gone(scenario(['Telepathy', 'Grizzly Bears'], { p1: { battlefield: ['Telepathy'] }, p2: { hand: ['Grizzly Bears'] } }), 'Telepathy');
    const r = render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.getByLabelText("Bob's hand: 1 card")).toBeTruthy();
    r.unmount();
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(screen.getByLabelText("Bob's hand (1)")).toBeTruthy();
  });
});
