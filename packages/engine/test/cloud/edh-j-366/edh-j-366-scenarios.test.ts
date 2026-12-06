/**
 * Round edh-j-366 (each player pays any amount of mana on their own): the behaviour it added, played through the engine with synthetic cards (invented names, the printed
 * wordings of the real card), compiled by the game's default compiler, in four-player games.
 *
 *   CR 101.4, 118.12, 608.2d, 107.4,   Liege of the Hollows: "When this creature dies, each player may pay any amount of mana. Then each player creates a number of 1/1 green
 *   111.1                              Squirrel creature tokens equal to the amount of mana they paid this way." (each player chooses their own amount from their own mana; each
 *                                      player's tokens are counted from what THEY paid; a player who pays nothing gets none)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState } from '../../../src/index';
import { act, find, mpScenario } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';
import { run, tokensOf } from '../edh-next-139/helpers';

const TIDE = card('Hollow Tide', 'Sorcery', 'Each player may pay any amount of mana. Then each player creates a number of 1/1 green Squirrel creature tokens equal to the amount of mana they paid this way.');
const LIEGE = card('Hollow Liege', 'Creature — Spirit', 'When this creature dies, each player may pay any amount of mana. Then each player creates a number of 1/1 green Squirrel creature tokens equal to the amount of mana they paid this way.', ['5', '5']);
const KILL = card('Plain Doom', 'Instant', 'Destroy target creature.');

describe('CR 101.4, 118.12, 608.2d: Liege of the Hollows (each player may pay any amount of mana; tokens for the mana each paid)', () => {
  it('the creature and the sentence compile full', () => {
    expect(full(LIEGE)).toBe(true);
    expect(full(TIDE)).toBe(true);
  });
  const lands = (n: number): string[] => Array.from({ length: n }, () => 'Plains');
  const start = (): GameState => mpScenario({ defs: [TIDE], zones: { p1: { hand: ['Hollow Tide'], battlefield: lands(2) }, p2: { battlefield: lands(4) }, p3: { battlefield: lands(1) }, p4: { battlefield: lands(3) } } });
  const cast = (script: (who: string, max: number) => number, order: string[] = []): GameState => {
    const s0 = start();
    return run(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Hollow Tide', 'hand', 'p1') }), {
      number: (_min, max, _prompt, who) => { order.push(who); return script(who, max); },
    });
  };
  const squirrels = (s: GameState, p: string): number => tokensOf(s, p, 'Squirrel').length;

  it('each player chooses their own amount in turn order (active player first), pays it from their own mana, and gets that many Squirrels', () => {
    const order: string[] = [];
    const s = cast((who) => ({ p1: 1, p2: 3, p3: 0, p4: 2 })[who] ?? 0, order);
    expect(order).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect([1, 2, 3, 4].map((k) => squirrels(s, `p${k}`))).toEqual([1, 3, 0, 2]);
    // the mana paid came from each payer's lands (the caster has paid nothing for the spell itself in this setup beyond the payment)
    const tapped = (p: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.objects[id]!.tapped).length;
    expect([tapped('p2'), tapped('p3'), tapped('p4')]).toEqual([3, 0, 2]);
    const t = tokensOf(s, 'p2', 'Squirrel')[0]!;
    expect(getChars(s, t)!.colors).toEqual(['G']);
    expect([getChars(s, t)!.power, getChars(s, t)!.toughness].map(Number)).toEqual([1, 1]);
    expect(s.objects[t]!.controller).toBe('p2');
  });

  it('a player may pay at most the mana they can produce (the most offered is their own)', () => {
    const maxes: Record<string, number> = {};
    const s = cast((who, max) => { maxes[who] = max; return max; });
    expect(maxes['p2']).toBe(4);
    expect(maxes['p3']).toBe(1);
    expect(maxes['p4']).toBe(3);
    expect(squirrels(s, 'p2')).toBe(4);
    expect(squirrels(s, 'p3')).toBe(1);
  });

  it('nobody pays: no tokens for anyone', () => {
    const s = cast(() => 0);
    expect([1, 2, 3, 4].map((k) => squirrels(s, `p${k}`))).toEqual([0, 0, 0, 0]);
  });

  it('the dies trigger of the creature does the same, with the tokens made after all payments', () => {
    const s0 = mpScenario({ defs: [LIEGE, KILL], zones: { p1: { battlefield: ['Hollow Liege', ...lands(2)] }, p2: { hand: ['Plain Doom'], battlefield: lands(3) } } });
    const liege = find(s0, 'Hollow Liege', 'battlefield', 'p1');
    expect(liege).toBeDefined();
    let s = structuredClone(s0);
    // p2 destroys it at instant speed during p1's main phase
    s = run(act(s, { type: 'pass', player: 'p1' }), { noPass: true });
    const doom = find(s, 'Plain Doom', 'hand', 'p2');
    const cast = act(s, { type: 'cast', player: 'p2', card: doom, targets: [{ kind: 'object', id: liege }] } as never);
    const done = run(cast, { number: (_min, max, _prompt, who) => (who === 'p2' ? 2 : who === 'p1' ? 1 : 0) });
    expect(squirrels(done, 'p1')).toBe(1);
    expect(squirrels(done, 'p2')).toBe(2);
    expect(squirrels(done, 'p3')).toBe(0);
  });
});
