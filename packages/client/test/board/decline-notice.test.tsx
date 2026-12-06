/**
 * The notice above the prompt that names what the other players declined (game/DeclineNotice.tsx): no blocks after your attack (CR 509.1), no attack
 * (CR 508.8), a payment not made (CR 118.12), a "may" answered no (CR 608.2d), the opening hand kept (CR 103.5). None of these changes the board.
 */
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { viewFor, type DecisionAnswer, type GameState, type GameView, type LogEntry } from '@openmtg/engine';
import { DeclineNotice, declineLines } from '../../src/game/DeclineNotice';
import { answer, find, pass, scenario } from '../../../engine/test/m3/scenario';

afterEach(() => {
  document.body.innerHTML = '';
});

/** Alice attacks Bob with Grizzly Bears; Bob, with a Grizzly Bears of his own, declares no blockers. */
function attackNoBlock(): GameState {
  let s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Grizzly Bears', 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
  for (let i = 0; i < 10 && s.pending?.kind !== 'declareBlockers'; i++) s = pass(s);
  return answer(s, { kind: 'declareBlockers', blocks: [] } as DecisionAnswer);
}

const line = (turn: number, text: string): LogEntry => ({ seq: 0, turn, text, rules: [], level: 'action' });

/** A view of Alice (p1) at the start of her turn `now`, with these log lines. */
function aliceAt(now: number, log: LogEntry[]): GameView {
  const v = viewFor(attackNoBlock(), 'p1');
  return { ...v, turn: { ...v.turn, number: now, activePlayer: 'p1' }, log };
}

describe('what the other players declined is named above the prompt', () => {
  it('a no-block after your attack, to the attacker only', () => {
    const s = attackNoBlock();
    expect(declineLines(viewFor(s, 'p1'))).toEqual(['Bob declares no blockers.']);
    expect(declineLines(viewFor(s, 'p2'))).toEqual([]);
    expect(declineLines(viewFor(s, null))).toEqual([]);
    render(<DeclineNotice view={viewFor(s, 'p1')} />);
    expect(screen.getByRole('status', { name: 'What other players chose not to do' }).textContent).toBe('Bob declares no blockers.');
  });

  it("kept from the start of the viewer's previous turn, older lines with their turn, repeats once, newest first", () => {
    const v = aliceAt(5, [
      line(0, 'Bob keeps.'),
      line(1, 'Turn 1: Alice.'),
      line(1, 'Bob declares no blockers.'),
      line(2, 'Turn 2: Bob.'),
      line(3, 'Turn 3: Alice.'),
      line(3, 'Bob declares no blockers.'),
      line(3, "Bob doesn't pay {3}."),
      line(4, 'Turn 4: Bob.'),
      line(4, 'Bob declares no attackers.'),
      line(4, 'Alice chooses not to: draw a card (Rhystic Study).'),
      line(5, 'Turn 5: Alice.'),
    ]);
    expect(declineLines(v)).toEqual(['Turn 4: Bob declares no attackers.', "Turn 3: Bob doesn't pay {3}.", 'Turn 3: Bob declares no blockers.']);
  });

  it("another player's no-block is named only on the viewer's own turns", () => {
    const v = aliceAt(5, [line(3, 'Turn 3: Alice.'), line(3, 'Carol declares no blockers.'), line(4, 'Turn 4: Bob.'), line(4, 'Carol declares no blockers.'), line(4, 'Carol declares no attackers.'), line(5, 'Turn 5: Alice.')]);
    expect(declineLines({ ...v, players: [...v.players, { ...v.players[1]!, id: 'p3', name: 'Carol' }] })).toEqual(['Turn 4: Carol declares no attackers.', 'Turn 3: Carol declares no blockers.']);
  });

  it('the opening hand kept is named until the viewer has had a turn', () => {
    const lines = [line(0, 'Bob takes mulligan number 1.'), line(0, 'Bob keeps.'), line(1, 'Turn 1: Alice.')];
    expect(declineLines(aliceAt(1, lines))).toEqual(['Before turn 1: Bob keeps.', 'Before turn 1: Bob takes mulligan number 1.']);
    expect(declineLines(aliceAt(3, [...lines, line(2, 'Turn 2: Bob.'), line(3, 'Turn 3: Alice.')]))).toEqual([]);
  });

  it('nothing once the game is over', () => {
    const s = attackNoBlock();
    const { container } = render(<DeclineNotice view={{ ...viewFor(s, 'p1'), result: { winners: ['p1'], reason: 'test' } } as unknown as GameView} />);
    expect(container.textContent).toBe('');
  });
});
