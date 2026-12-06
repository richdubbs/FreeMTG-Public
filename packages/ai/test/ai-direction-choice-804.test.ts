/**
 * CR 101.4, 506.2: the computer's "choose left or right" for Pramikon, Sky Rampart in a four-player game. Each player may then attack only the nearest opponent that way,
 * so the computer is attacked only by its neighbor on the other side: it picks the side that leaves the weaker neighbor as its attacker.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { act, mpScenario } from '../../engine/test/m12/rules/helpers';
import { castAuto } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

/** Alice (the computer) casts Pramikon; the chosen side is read from the computer's answer to the question. */
function side(zones: NonNullable<Parameters<typeof mpScenario>[0]>['zones']): string {
  let s: GameState = mpScenario({ players: 4, cards: ['Pramikon, Sky Rampart', 'Island', 'Mountain', 'Craw Wurm', 'Grizzly Bears'], zones });
  s = castAuto(s, 'Pramikon, Sky Rampart');
  for (let i = 0; i < 10 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
  const d = s.pending as { kind: string; options: { id: string; label: string }[] };
  expect(d.kind).toBe('chooseOption');
  const v = viewFor(s, 'p1');
  const a = chooseAction(v, v.pending!, 'k') as { answer: { ids: string[] } };
  return d.options.find((o) => o.id === a.answer.ids[0])!.label.split(' ')[0]!;
}
const lands = ['Island', 'Mountain', 'Plains'];

describe('the computer chooses the side for Pramikon', () => {
  it('Dan (the player before it) has two Craw Wurms, Bob (the next) a Grizzly Bears: right, so only Bob may attack it', () => {
    expect(side({ p1: { hand: ['Pramikon, Sky Rampart'], battlefield: lands }, p2: { battlefield: ['Grizzly Bears'] }, p4: { battlefield: ['Craw Wurm', 'Craw Wurm'] } })).toBe('right');
  });
  it('the other way round: left', () => {
    expect(side({ p1: { hand: ['Pramikon, Sky Rampart'], battlefield: lands }, p2: { battlefield: ['Craw Wurm', 'Craw Wurm'] }, p4: { battlefield: ['Grizzly Bears'] } })).toBe('left');
  });
});
