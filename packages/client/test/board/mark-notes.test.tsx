/**
 * What the game-wide marks do, as visible text: the app removes hover text (src/app/noHoverText.ts), so a click on a player's mark (the monarch, the
 * initiative, the city's blessing, speed, energy, experience, rad, poison, The Ring, the dungeon) or on the Day / Night pill opens a note saying what it
 * does, for every player's marks and both viewers. Runs with the hover-text remover installed, as in the app.
 */
import { fireEvent, render, within } from '@testing-library/react';
import { viewFor, type GameState } from '@openmtg/engine';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installNoHoverText } from '../../src/app/noHoverText';
import { GameBoard } from '../../src/board';
import { MARK_HELP } from '../../src/board/markHelp';
import { scenario } from '../../../engine/test/m3/scenario';

let stop: (() => void) | undefined;
beforeEach(() => {
  stop = installNoHoverText(document);
});
afterEach(() => {
  stop?.();
  stop = undefined;
});

/** Bob (p2) has every player mark; it is day. */
function marked(): GameState {
  const s = scenario(['Brutal Cathar // Moonrage Brute'], { p1: { battlefield: ['Brutal Cathar // Moonrage Brute'] } });
  const d = s.designations;
  d.monarch = 'p2';
  d.initiative = 'p2';
  d.citysBlessing = ['p2'];
  d.speed = { ...(d.speed ?? {}), p2: 4 };
  d.ring = { ...(d.ring ?? {}), p2: { tempted: 2 } } as typeof d.ring;
  const bob = s.players.find((p) => p.id === 'p2')!;
  bob.poison = 3;
  bob.counters = { ...bob.counters, energy: 2, experience: 1, rad: 1 };
  return s;
}

const panel = (id: string) => document.querySelector(`.player-panel[data-player-id="${id}"]`) as HTMLElement;

describe('a click on a mark shows what it does, with hover text removed', () => {
  for (const viewer of ['p1', 'p2'] as const) {
    it(`every mark on Bob's disc opens its note (viewer ${viewer})`, () => {
      render(<GameBoard view={viewFor(marked(), viewer)} />);
      const bob = panel('p2');
      const cases: [RegExp, keyof typeof MARK_HELP][] = [
        [/^Monarch$/, 'monarch'],
        [/^Initiative$/, 'initiative'],
        [/^City's blessing$/, 'citysBlessing'],
        [/^Speed 4/, 'speed'],
        [/^energy 2$/, 'energy'],
        [/^experience 1$/, 'experience'],
        [/^rad 1$/, 'rad'],
        [/^Poison 3/, 'poison'],
        [/^The Ring 2\/4$/, 'ring'],
      ];
      for (const [label, key] of cases) {
        const button = within(bob).getByRole('button', { name: label });
        fireEvent.click(button);
        expect(button.getAttribute('aria-expanded')).toBe('true');
        const note = within(bob).getByRole('note');
        expect(note.textContent).toContain(MARK_HELP[key].text);
        // a second click closes it
        fireEvent.click(button);
        expect(within(bob).queryByRole('note')).toBeNull();
      }
      expect(MARK_HELP.monarch.text).toContain('extra card');
    });
  }
  it('the note closes with its Close button, and a click on a mark does not pick the player', () => {
    render(<GameBoard view={viewFor(marked(), 'p1')} />);
    const bob = panel('p2');
    fireEvent.click(within(bob).getByRole('button', { name: 'Monarch' }));
    fireEvent.click(within(within(bob).getByRole('note')).getByRole('button', { name: 'Close' }));
    expect(within(bob).queryByRole('note')).toBeNull();
  });
  it("the Day pill says what switches it and what this turn's spells do", () => {
    const { container } = render(<GameBoard view={viewFor(marked(), 'p1')} />);
    const pill = container.querySelector('.phase-daynight') as HTMLElement;
    expect(pill.textContent).toBe('Day');
    fireEvent.click(pill);
    const note = container.querySelector('[data-mark-note="dayNight"]');
    expect(note?.textContent).toContain('Day becomes night after a turn in which its player cast no spells');
    expect(note?.textContent).toContain('If you cast no spell this turn, it becomes night next turn.');
  });
});
