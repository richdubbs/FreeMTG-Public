/**
 * An X spell's prompts stay quick with many mana sources or a big floating pool (CR 601.2b, 107.3a: X is announced once; every later prompt of the cast
 * checks the payment again). The payment search groups the same mana units and the same symbols, so a large board costs about as much as a small one.
 */
import { expect, it } from 'vitest';
import { act, answer, find, scenario } from '../../m3/scenario';

const timed = <T>(f: () => T): [T, number] => { const t0 = Date.now(); const r = f(); return [r, Date.now() - t0]; };

it.each([200, 400])('Fireball with %i Mountains: each prompt of the cast is quick', { timeout: 120_000 }, (lands) => {
  const s = scenario(['Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: Array(lands).fill('Mountain') } });
  let [t, ms] = timed(() => act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') }));
  expect(t.pending?.kind).toBe('chooseNumber');
  expect((t.pending as { max: number }).max).toBe(lands - 1);
  const times = [ms];
  [t, ms] = timed(() => answer(t, { kind: 'chooseNumber', n: 5 })); times.push(ms);
  [t, ms] = timed(() => answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] })); times.push(ms);
  console.log(`Fireball, ${lands} Mountains (ms per prompt):`, times.join(' / '));
  for (const x of times) expect(x).toBeLessThan(lands === 200 ? 800 : 2000); // were about 1,100 (200) and 4,000 to 5,700 (400) each (Lightning Bolt: about 50)
});

it.each([600, 1200])('Fireball with %i floating red mana: each prompt of the cast is quick', { timeout: 300_000 }, (units) => {
  let s = scenario(['Fireball', 'Mountain'], { p1: { hand: ['Fireball'] } });
  s = structuredClone(s);
  s.players[0]!.manaPool = Array.from({ length: units }, () => ({ type: 'R' })) as never;
  let [t, ms] = timed(() => act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') }));
  expect((t.pending as { max: number }).max).toBe(Math.min(units - 1, 1000)); // (the largest X ever offered, X_LIMIT)
  const times = [ms];
  [t, ms] = timed(() => answer(t, { kind: 'chooseNumber', n: 3 })); times.push(ms);
  [t, ms] = timed(() => answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] })); times.push(ms);
  console.log(`Fireball, ${units} floating red (ms per prompt):`, times.join(' / '));
  for (const x of times) expect(x).toBeLessThan(1500); // was about 15,000 each (1,200 mana: over ten minutes)
});
