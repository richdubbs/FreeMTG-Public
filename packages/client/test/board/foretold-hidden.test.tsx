/**
 * CR 702.143e-f: a foretold card is face down in exile, and only its owner may look at it (CR 702.143a), but every player can tell it is a foretold card
 * (told apart from other face-down cards in exile), and at the end of the game it is revealed to all players.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { applyAction, legalActions, viewFor, type GameState } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { act, drive, lands, scenario } from '../../../engine/test/m6/face-down/support';

afterEach(() => {
  document.body.innerHTML = '';
});

/** Alice (p1) foretells Cosmos Charger with the special action; returns the state and the card in exile. */
function foretold(): { s: GameState; id: string } {
  const s0 = scenario(['Cosmos Charger', 'Island'], { p1: { hand: ['Cosmos Charger'], battlefield: lands('Island', 2) } });
  const a = legalActions(s0, 'p1').find((x) => /^Foretell/.test(x.label))!;
  const s = drive(act(s0, a.action));
  const id = s.zones.exile[0]!;
  expect(s.objects[id]!.faceDown).toBe(true);
  return { s, id };
}

/** The text of Alice's exile window as `viewer` sees it. */
function exileWindow(s: GameState, viewer: 'p1' | 'p2'): { text: string; labels: string[] } {
  render(<GameBoard view={viewFor(s, viewer)} />);
  fireEvent.click(screen.getByRole('button', { name: /^Alice's exile: 1 card/ }));
  const dialog = screen.getByRole('dialog');
  return { text: dialog.textContent ?? '', labels: [...dialog.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')!) };
}

describe('a foretold card in exile', () => {
  it('the opponent\'s view says it is foretold, and nothing else of it', () => {
    const { s, id } = foretold();
    const o = viewFor(s, 'p2').objects[id]!;
    expect(o.defId).toBe('__hidden__');
    expect(o.chosen).toEqual({ foretold: s.turn.number });
    expect(JSON.stringify(viewFor(s, 'p2'))).not.toContain('Cosmos Charger');
  });

  it('the opponent\'s exile window names it a foretold card, without its name or foretell cost', () => {
    const { s } = foretold();
    const { text, labels } = exileWindow(s, 'p2');
    expect(labels).toContain('Foretold card (face down) (Alice)');
    expect(text).toContain('Foretold: its owner may cast it for its foretell cost on a later turn');
    expect(text).not.toContain('Cosmos Charger');
    expect(text).not.toContain('{2}{U}');
  });

  it('its owner still sees the card and its foretell cost', () => {
    const { s } = foretold();
    const { text, labels } = exileWindow(s, 'p1');
    expect(labels).toContain('Face-down card (Cosmos Charger) (Alice)');
    expect(text).toMatch(/Foretold: cast it for \{2\}\{U\} on a later turn/);
  });

  it('CR 702.143f: at the end of the game every player sees it', () => {
    const { s, id } = foretold();
    const r = applyAction(s, { type: 'concede', player: 'p2' });
    expect(r.error).toBeUndefined();
    expect(r.state.result).not.toBeNull();
    expect(viewFor(r.state, 'p2').objects[id]!.defId).toBe('Cosmos Charger');
    expect(viewFor(r.state, null).objects[id]!.defId).toBe('Cosmos Charger');
  });
});
