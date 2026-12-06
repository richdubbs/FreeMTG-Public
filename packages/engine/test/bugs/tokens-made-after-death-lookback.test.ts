/**
 * CR 603.10a, 603.2: a leaves-the-battlefield ability triggers only for the permanents that were on the battlefield just before the event. Tokens created
 * later in the same resolution (Saw in Half: "Destroy target creature. If that creature dies this way, its controller creates two tokens that are copies
 * of that creature") did not see the death, so a copied "Whenever this or another creature you control dies" triggers once (the original's own), not three times.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { castAuto, find, pass, scenario } from '../m3/scenario';

const target = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id }] });
const resolve = (s: GameState): GameState => { for (let i = 0; i < 8 && s.zones.stack.length > 0; i++) s = pass(s); return s; };

describe('tokens created after a death do not trigger on it', () => {
  it('Saw in Half on Zulaport Cutthroat: one trigger, the token copies see nothing', () => {
    let s = scenario(['Saw in Half', 'Zulaport Cutthroat', 'Swamp'], { p1: { hand: ['Saw in Half'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Zulaport Cutthroat'] } });
    const n = s.log.length;
    s = castAuto(s, 'Saw in Half', { answers: [target(find(s, 'Zulaport Cutthroat', 'battlefield'))] });
    s = resolve(s);
    const text = s.log.slice(n).map((l) => l.text);
    expect(text.some((t) => /creates 2 tokens that are copies of Zulaport Cutthroat/.test(t))).toBe(true);
    expect(text.filter((t) => /Zulaport Cutthroat triggers/.test(t))).toEqual([expect.stringMatching(/Zulaport Cutthroat triggers: /)]);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(19);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(21);
  });
});
