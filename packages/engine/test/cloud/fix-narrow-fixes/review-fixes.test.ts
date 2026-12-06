/**
 * The faster X search and payment keep their answers: "X target creatures" offers only the X that have targets (CR 601.2b-c, 115.1); one source with two
 * mana abilities that need the same {T} pays with one of them only (CR 605.3a), however many symbols the cost has.
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compileCard } from '../../../src/index';
import { solve } from '../../../src/rules/solver';
import type { Provider } from '../../../src/rules/sources';
import { act, find, scenario } from '../../m3/scenario';

const lines = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n');
const indexCard = (n: string) => compileCard(JSON.parse(lines.find((l) => l.includes(`"name":"${n}"`))!));

it('Curse of the Swine with two creatures out offers X up to 2 only', () => {
  const s = scenario(['Island', 'Grizzly Bears'], {
    defs: [indexCard('Curse of the Swine')], p1: { hand: ['Curse of the Swine'], battlefield: Array(10).fill('Island') }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] },
  });
  const t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Curse of the Swine', 'hand') });
  expect(t.pending).toMatchObject({ kind: 'chooseNumber', max: 2 });
});

it('a source with two mana abilities pays with one of them only, also for a cost of 26 mana', () => {
  const pool = (i: number): Provider => ({ id: i, options: ['R'], snow: false, cost: 0, poolIndex: i });
  const vein = (id: number, mode: number, unitIndex: number, unitCount: number): Provider => ({
    id, options: ['C'], snow: false, cost: 100,
    source: { objectId: 'o99', keyFor: { C: `k${mode}` }, unitCount, activationCost: 100, unitIndex, allOptions: Array(unitCount).fill(['C']), mode },
  });
  const providers = [...Array.from({ length: 24 }, (_, i) => pool(i)), vein(24, 0, 0, 1), vein(25, 1, 0, 2), vein(26, 1, 1, 2)];
  const generic = (amount: number) => [{ kind: 'generic' as const, amount }];
  expect(solve({ symbols: generic(26), providers, life: 20 })).not.toBeNull(); // the pool and the two-mana ability
  expect(solve({ symbols: generic(27), providers, life: 20 })).toBeNull(); // would need both abilities
});
