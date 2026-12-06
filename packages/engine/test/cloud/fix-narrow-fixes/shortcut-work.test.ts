/**
 * A shortcut (CR 733.2) whose passes grow the battlefield stops after a full pass once it has done a bounded amount of work, so the engine
 * never freezes on it (Glorious Anthem next to a token loop: every pass computes every token's characteristics again, CR 613); the player may propose it
 * again to go on. A loop without such effects still runs its 1,000 passes. A player controls at most 250 tokens (core/zones.ts MAX_TOKENS_PER_PLAYER): the
 * passes after the 250th make none.
 */
import { expect, it } from 'vitest';
import { compileCard, legalActions, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';

const MAKER = compileCard({ name: 'Soldier Maker', layout: 'normal', mana_cost: '{1}', type_line: 'Artifact', oracle_text: '{0}: Create a 1/1 white Soldier creature token.' } as OracleCard);
const tokens = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token').length;
const loop = (others: string[]): GameState => {
  let s = scenario(others, { defs: [MAKER], p1: { battlefield: ['Soldier Maker', ...others] } });
  const src = find(s, 'Soldier Maker', 'battlefield', 'p1');
  s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === src)!.action);
  return pass(pass(s));
};
const shortcut = (s: GameState, steps: number, times: number): GameState => answer(act(s, { type: 'shortcut', player: 'p1', steps, times }), { kind: 'shortcut' });

it('the 1,000-pass token loop with Glorious Anthem out ends in reasonable time, after a full pass, and may be proposed again', () => {
  let s = loop(['Glorious Anthem']);
  const t0 = Date.now();
  s = shortcut(s, 2, 1000);
  const ms = Date.now() - t0;
  const made = tokens(s);
  console.log(`Glorious Anthem loop: ${made} tokens in ${ms} ms`);
  expect(ms).toBeLessThan(30_000); // U-5's own limit; was about 42,000 to 48,000 ms
  expect(made).toBe(250); // the token limit
  expect(s.log.at(-1)!.text).toMatch(/the shortcut ends there \(\d+ of 1000 passes\): each pass now takes the engine long, with \d+ permanents on the battlefield\. Alice may propose it again to go on\.$/);
  expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
  expect(s.zones.stack.length).toBe(0);
  s = shortcut(s, 2, 10);
  expect(s.log.at(-1)!.text).toBe('Passes 2 to 10 went the same way (10 passes in all).');
  expect(tokens(s)).toBe(made); // no token past the limit
}, 300_000);

it('the token loop with Soul Warden out ends in reasonable time with the right life total', () => {
  let s = loop(['Soul Warden']);
  while (s.zones.stack.length) s = pass(pass(s)); // the first pass by hand: the token, then Soul Warden's trigger
  const life0 = s.players[0]!.life;
  const tokens0 = tokens(s);
  const t0 = Date.now();
  // the body: activate, both pass (the token), both pass (the life-gain trigger)
  const src = find(s, 'Soldier Maker', 'battlefield', 'p1');
  s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === src)!.action);
  while (s.zones.stack.length) s = pass(pass(s));
  s = shortcut(s, 3, 1000);
  const ms = Date.now() - t0;
  const made = tokens(s) - tokens0;
  console.log(`Soul Warden loop: ${made} tokens in ${ms} ms`);
  expect(ms).toBeLessThan(30_000); // was about 31,000 ms
  expect(s.players[0]!.life).toBe(life0 + made); // one life for each creature that entered (CR 603.2)
}, 300_000);

it('a loop without continuous effects still runs its 1,000 passes', () => {
  const s = shortcut(loop([]), 2, 1000);
  expect(s.log.at(-1)!.text).toBe('Passes 2 to 1000 went the same way (1000 passes in all).');
  expect(tokens(s)).toBe(250); // the token limit
}, 300_000);
