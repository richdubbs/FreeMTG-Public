/**
 * A board that doubles (Scute Swarm with six lands: each landfall makes a copy of every Swarm) stays playable: the time a landfall takes grows with the
 * work it does (twice the triggers, each over twice the board), not faster. Asking for one object's characteristics used to scan the whole battlefield
 * (is there a layer source?) every time, so reading every object cost a scan per object.
 */
import { describe, expect, it } from 'vitest';
import { act, pass, scenario } from '../m3/scenario';
import { tweak } from '../m4/helpers';

describe('a doubling token board', () => {
  it('nine landfalls with Scute Swarm: the ninth (256 triggers, 251 Swarms at the token limit) takes at most about four times the eighth, and well under 15 s', () => {
    let s = scenario(['Scute Swarm', 'Forest'], { p1: { hand: Array(9).fill('Forest'), battlefield: ['Scute Swarm', ...Array(6).fill('Forest')] } });
    const forest = s.objects[s.zones.hand.p1![0]!]!.defId;
    const times: number[] = [];
    for (let i = 1; i <= 9; i++) {
      s = tweak(s, (t) => {
        t.players[0]!.landsPlayedThisTurn = 0; // setup only: one land per landfall
      });
      const t0 = Date.now();
      s = act(s, { type: 'playLand', player: 'p1', card: s.zones.hand.p1!.find((id) => s.objects[id]!.defId === forest)! });
      for (let g = 0; g < 100_000 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); g++) {
        if (s.pending?.kind === 'order') s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'order', ids: s.pending.items.map((x) => x.id) } });
        else s = pass(s);
      }
      times.push(Date.now() - t0);
    }
    const swarms = s.zones.battlefield.filter((id) => s.objects[id]!.defId !== forest).length;
    expect(swarms).toBe(251); // the card and 250 tokens: a player controls at most 250 tokens (core/zones.ts MAX_TOKENS_PER_PLAYER), so the ninth landfall stops short of 512
    // Before the fix: 2,386 ms then 21,951 ms (9.2 times); after: about 1,000 then 4,000.
    expect(times[8]! / Math.max(1, times[7]!)).toBeLessThan(6.5);
    expect(times[8]!).toBeLessThan(15_000);
  }, 120_000);
});
