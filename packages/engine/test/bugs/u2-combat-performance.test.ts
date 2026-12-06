import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { answer, declareAttackers, findAll, pass, scenario, toDeclareAttackers, toDeclareBlockers } from '../m5/helpers';

// Declaring blockers and assigning combat damage with many creatures: the cost per step grows about linearly, not with the cube of the number of creatures.
const declareBlockers = (s: GameState, pairs: [string, string][]): GameState => answer(s, { kind: 'declareBlockers', blocks: pairs.map(([blocker, attacker]) => ({ blocker, attacker })) });

describe('U-2: big combats', () => {
  for (const [N, blockLimit, damageLimit] of [[150, 1500, 2500], [250, 4000, 6000]] as const) it(`${N} Hill Giants each blocked by two Grizzly Bears: blockers and damage in a few seconds`, () => {
    let s = scenario(['Hill Giant', 'Grizzly Bears'], { p1: { battlefield: Array(N).fill('Hill Giant') }, p2: { battlefield: Array(2 * N).fill('Grizzly Bears') } });
    s = declareAttackers(toDeclareAttackers(s), findAll(s, 'Hill Giant', 'battlefield').map((a) => [a]));
    s = toDeclareBlockers(s);
    const atk = findAll(s, 'Hill Giant', 'battlefield'), bl = findAll(s, 'Grizzly Bears', 'battlefield');
    const t0 = Date.now();
    s = declareBlockers(s, bl.map((b, i) => [b, atk[i >> 1]!]));
    const blockMs = Date.now() - t0;
    const t1 = Date.now();
    for (let i = 0; i < 4 * N && s.turn.step !== 'endCombat'; i++) {
      const d = s.pending!;
      if (d.kind === 'assignDamage') {
        s = answer(s, { kind: 'assignDamage', amounts: d.recipients.map((r, k) => ({ id: r.id, amount: k === 0 ? 2 : 1 })) });
      } else s = pass(s);
    }
    const damageMs = Date.now() - t1;
    expect(findAll(s, 'Hill Giant', 'battlefield').length).toBe(0);
    expect(findAll(s, 'Grizzly Bears', 'battlefield').length).toBe(N);
    expect(blockMs).toBeLessThan(blockLimit); // N = 150 was about 2,000 to 4,000 ms, N = 250 about 17,700 ms
    expect(damageMs).toBeLessThan(damageLimit); // N = 150 was about 2,700 ms, N = 250 about 10,900 ms
  }, 120_000);
});
