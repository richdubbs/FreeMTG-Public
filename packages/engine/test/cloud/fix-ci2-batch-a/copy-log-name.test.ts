/**
 * CR 707.5, 614.12a: the object a copy copies is chosen, with its copiable values, before the copy enters; the copy's own "as this enters" ability (Ixidron's
 * "turn all other nontoken creatures face down") then turns the original face down. The log names what was copied: "enters as a copy of Ixidron".
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';

describe('CR 707.5: Clone copying Ixidron', () => {
  it('is logged as a copy of Ixidron, not of a face-down card', () => {
    const s0 = scenario(['Clone', 'Ixidron', 'Island', 'Grizzly Bears'], { p1: { hand: ['Clone', 'Ixidron'], battlefield: Array(9).fill('Island') }, p2: { battlefield: ['Grizzly Bears'] } });
    const castAll = (from: GameState, card: string, pick: (options: string[]) => string[]): GameState => {
      let s = act(from, { type: 'cast', player: 'p1', card: find(from, card, 'hand') });
      for (let i = 0; i < 30 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
        const d = s.pending!;
        if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
        else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
        else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: pick(d.options) });
        else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
        else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
      }
      return s;
    };
    const s1 = castAll(s0, 'Ixidron', (o) => o.slice(0, 1));
    const ixidron = find(s1, 'Ixidron', 'battlefield');
    const before = s1.log.length;
    const s = castAll(s1, 'Clone', () => [ixidron]);
    const clone = find(s, 'Clone', 'battlefield');
    expect(getChars(s, clone).name).toBe('Ixidron');
    expect(s.objects[ixidron]!.faceDown).toBe(true);
    const log = s.log.slice(before).map((l) => l.text);
    expect(log).toContain('Clone enters as a copy of Ixidron.');
    expect(log.some((l) => l.includes('enters as a copy of a face-down card'))).toBe(false);
  });
});
