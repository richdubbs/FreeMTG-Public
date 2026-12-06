/**
 * Declaring blockers under a block requirement (Lure, CR 509.1c) with hundreds of creatures stays about linear: the smaller example of a legal
 * declaration that obeys the most requirements counts again only the requirements a dropped block touches.
 */
import { expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { answer, declareAttackers, findAll, scenario, toDeclareAttackers, toDeclareBlockers } from '../../m5/helpers';

const lureBoard = (n: number): { s: GameState; giant: string } => {
  let s = scenario(['Grizzly Bears', 'Hill Giant', 'Lure'], { p1: { battlefield: Array(n).fill('Hill Giant') }, p2: { battlefield: Array(2 * n).fill('Grizzly Bears') } });
  const g = findAll(s, 'Hill Giant', 'battlefield')[0]!;
  s = structuredClone(s);
  const id = `o${s.counters.object++}`; // Lure attached to the first Giant
  s.objects[id] = { ...structuredClone(s.objects[g]!), id, cardId: `c${s.counters.card++}`, defId: 'Lure', attachedTo: g, timestamp: s.counters.timestamp++ } as never;
  s.zones.battlefield.push(id);
  s = declareAttackers(toDeclareAttackers(s), findAll(s, 'Hill Giant', 'battlefield').map((a) => [a]));
  return { s, giant: g };
};

it('250 Hill Giants, one with Lure, 500 Grizzly Bears: blockers in a few seconds, the Lure obeyed', () => {
  const { s: s0, giant } = lureBoard(250);
  const t0 = Date.now();
  let s = toDeclareBlockers(s0);
  const offered = Date.now() - t0;
  const bears = findAll(s, 'Grizzly Bears', 'battlefield');
  expect(() => answer(s, { kind: 'declareBlockers', blocks: [] })).toThrow();
  const t1 = Date.now();
  s = answer(s, { kind: 'declareBlockers', blocks: bears.map((b) => ({ blocker: b, attacker: giant })) });
  const answered = Date.now() - t1;
  console.log(`Lure, 250 attackers and 500 blockers: ${offered} ms to offer, ${answered} ms to answer`);
  expect(s.combat!.blockers.length).toBe(500);
  expect(offered + answered).toBeLessThan(5000); // was about 13,000 ms
}, 120_000);
