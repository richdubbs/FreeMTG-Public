/**
 * CR 708.5, 702.21a: the ward {2} trigger of an opponent's cloaked (or disguised) creature is on the stack. The opponent's view and the board never name the
 * face-down card: the ability object shows the face-down pseudo-definition, not the card's own definition.
 */
import { fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FACE_DOWN_DEF_IDS, viewFor, type GameState } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { act, answer, drive, find, lands, pass, putFaceDown, scenario } from '../../../engine/test/m6/face-down/support';

afterEach(() => {
  document.body.innerHTML = '';
});

/** Alice (p1) has a cloaked Exalted Angel; Bob (p2) casts Lightning Bolt at it and the ward trigger goes on the stack. */
function wardOnStack(): { s: GameState; angel: string; ward: string } {
  let s = scenario(['Exalted Angel', 'Lightning Bolt', 'Mountain'], { p2: { hand: ['Lightning Bolt'], battlefield: lands('Mountain', 3) } });
  let angel: string;
  [s, angel] = putFaceDown(s, 'p1', 'Exalted Angel', { by: 'cloak', profile: 'ward2' });
  s = pass(s);
  s = drive(act(s, { type: 'cast', player: 'p2', card: find(s, 'Lightning Bolt', 'hand', 'p2') }), [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: angel }] }]);
  while (s.pending && s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  const ward = s.zones.stack[s.zones.stack.length - 1]!;
  expect(s.objects[ward]!.kind).toBe('ability');
  return { s, angel, ward };
}

describe('a face-down creature\'s ward trigger on the stack', () => {
  it('the opponent\'s view carries the face-down pseudo-definition, and no trace of the card', () => {
    const { s, ward } = wardOnStack();
    const v = viewFor(s, 'p2');
    expect(v.objects[ward]!.defId).toBe(FACE_DOWN_DEF_IDS.ward2);
    expect(JSON.stringify(v)).not.toContain('Exalted Angel');
  });

  it('the board, the stack and the zoom of the trigger do not name it', () => {
    const { s, ward } = wardOnStack();
    const { container } = render(<GameBoard view={viewFor(s, 'p2')} />);
    for (const el of container.querySelectorAll<HTMLElement>(`[data-stack-id="${ward}"], [data-table-stack-id="${ward}"]`)) fireEvent.mouseEnter(el);
    expect(document.body.innerHTML).not.toContain('Exalted Angel');
  });

  it('its controller still sees which card it is', () => {
    const { s, ward } = wardOnStack();
    expect(viewFor(s, 'p1').objects[ward]!.defId).toBe('Exalted Angel');
  });
});
