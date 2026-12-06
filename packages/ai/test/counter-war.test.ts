/**
 * CR 117.3b, 117.3c, 117.4 (cites from memory, unverified): after the computer casts a spell in response to the human's spell, the human gets priority
 * again with the computer's spell on top of the stack, and the game waits for them while they can respond.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_STOPS, legalActions, viewFor, type Action, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { drive, target } from '../../engine/test/m5/cr-examples/helpers';
import { AI_STOPS, chooseAction } from '../src/index';

const ai = (s: GameState): Action => {
  const v = viewFor(s, s.pending!.player);
  return chooseAction(v, v.pending!, `cw:${v.pending!.id}`);
};
const cast = (s: GameState, label: string): Action => legalActions(s, 'p1').find((x) => x.label.startsWith(label))!.action;

describe('a counterspell war against the computer', () => {
  for (const hold of [false, true]) {
    it(`the human gets priority to answer the computer's Counterspell (${hold ? 'holding priority' : 'default stops'})`, () => {
      let s = scenario(['Island', 'Mountain', 'Counterspell', 'Lightning Bolt'], {
        life: 3,
        p1: { hand: ['Lightning Bolt', 'Counterspell', 'Counterspell'], battlefield: ['Island', 'Island', 'Island', 'Mountain'] },
        p2: { hand: ['Counterspell', 'Counterspell'], battlefield: ['Island', 'Island'] },
      });
      s.players[0]!.stops = { ...DEFAULT_STOPS, ...(hold ? { holdPriority: true } : {}) };
      s.players[1]!.stops = { ...AI_STOPS };
      s = drive(act(s, cast(s, 'Cast Lightning Bolt')), [target('p2')]);
      for (let g = 0; s.pending && s.pending.kind !== 'priority' && g < 10; g++) s = act(s, ai(s));
      // Holding priority, the human is asked after their own spell (CR 117.3c); with the default stops they pass it at once.
      expect(s.pending?.player).toBe(hold ? 'p1' : 'p2');
      if (hold) s = act(s, { type: 'pass', player: 'p1' });
      for (let g = 0; s.pending && s.pending.player === 'p2' && g < 20; g++) s = act(s, ai(s));
      const top = s.zones.stack[s.zones.stack.length - 1]!;
      expect(s.objects[top]!.defId).toBe('Counterspell');
      expect(s.objects[top]!.controller).toBe('p2');
      expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
      expect(legalActions(s, 'p1').some((a) => a.label.startsWith('Cast Counterspell'))).toBe(true);
    });
  }
});
