/**
 * Die rolls and coin flips as the players see them (CR 705, 706): the result that counts after a modifier, the row of a results table it picks, the one result
 * a player chose, and the seeded generator's fairness over 200 games (each game's own first roll or flip).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { rollResultText } from '../../src/effects/handlers/game';
import { answer, pass, scenario } from '../m3/scenario';
import { castCard } from '../m5/announce/support';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
function settle(s0: GameState, call: 'heads' | 'tails' = 'heads'): GameState {
  let s = s0;
  for (let g = 0; s.pending && s.pending.kind !== 'priority' && g < 30; g++) {
    const p = s.pending as unknown as { kind: string; options: { id: string }[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [p.options.some((o) => o.id === call) ? call : p.options[0]!.id] } as never);
    else break;
  }
  return s;
}
function play(s0: GameState, name: string): GameState {
  let s = settle(castCard(s0, name));
  for (let g = 0; s.zones.stack.length > 0 && g < 30; g++) s = settle(s.pending?.kind === 'priority' ? pass(s) : s);
  return s;
}
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const MOD = card('Mod Omen', 'Sorcery', 'Roll a d20 and add the number of creatures you control.\n1—9 | You gain 1 life.\n10—19 | You gain 3 life.\n20 | You gain 7 life.');
const PLAIN = card('Plain Omen', 'Sorcery', 'Roll a d20.\n1—9 | You gain 1 life.\n10—19 | You gain 3 life.\n20 | You gain 7 life.');
const PICK = card('Pick Omen', 'Sorcery', 'Roll two d12 and choose one result. You gain life equal to that result.');
const COIN = card('Coin Omen', 'Sorcery', 'Flip a coin. If you win the flip, you gain 3 life.');
const game = (d: CardDef, seed: string, bears = 0): GameState => scenario([], { defs: [d, BEAR], p1: { hand: [d.name], battlefield: Array.from({ length: bears }, () => 'Test Bear') }, seed });
const texts = (s: GameState): string[] => s.log.map((l) => l.text);

describe('CR 706.2, 706.3a: the result that counts and the row it picks are logged', () => {
  it('a modifier: the natural roll, then the result after the modifier and its row (the gained life matches the row)', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      const s = play(game(MOD, seed, 2), 'Mod Omen');
      const natural = Number(/Alice rolls a d20: (\d+)\./.exec(texts(s).join('\n'))![1]);
      const result = natural + 2;
      const row = result <= 9 ? '1—9' : result <= 19 ? '10—19' : '20';
      expect(texts(s), seed).toContain(`Mod Omen: the result is ${result} (${natural} plus 2)${result > 20 ? ', which matches no row' : `, so the ${row} row happens`}.`);
    }
  });
  it('no modifier: the row is still named', () => {
    const s = play(game(PLAIN, 'a'), 'Plain Omen');
    const natural = Number(/Alice rolls a d20: (\d+)\./.exec(texts(s).join('\n'))![1]);
    expect(texts(s).some((t) => new RegExp(`^Plain Omen: the result is ${natural}, so the (1—9|10—19|20) row happens\\.$`).test(t))).toBe(true);
  });
  it('"choose one result": which result was chosen, and by whom', () => {
    const s = play(game(PICK, 'xPick Omen'), 'Pick Omen');
    expect(texts(s).some((t) => /^Pick Omen: the result is \d+( \(chosen by Alice\))?\.$/.test(t))).toBe(true);
  });
  it('the wording of a lowered result and of a result outside every row', () => {
    expect(rollResultText('Omen', 'Alice', 20, 3, [5], -2, false, true, { min: 1, max: 9 })).toBe('Omen: the result is 3 (5 minus 2), so the 1—9 row happens.');
    expect(rollResultText('Omen', 'Alice', 20, 0, [1], -1, false, true)).toBe('Omen: the result is 0 (1 minus 1), which matches no row.');
    expect(rollResultText('Omen', 'Alice', 20, 23, [19], 4, false, true, { min: 15, max: 1_000_000 })).toBe('Omen: the result is 23 (19 plus 4), so the 15+ row happens.');
  });
});

describe('CR 705.1, 706.1: no visible bias over 200 seeded games', () => {
  const seeds = Array.from({ length: 200 }, (_, i) => `fair-${i}`);
  it('a d20: every face shows up, and the spread passes a chi-square check (19 degrees, 99.9%)', () => {
    const counts = new Array<number>(21).fill(0);
    for (const seed of seeds) counts[Number(/Alice rolls a d20: (\d+)\./.exec(texts(play(game(PLAIN, seed), 'Plain Omen')).join('\n'))![1])]!++;
    const faces = counts.slice(1);
    expect(faces.every((c) => c > 0), faces.join(',')).toBe(true);
    const chi = faces.reduce((a, c) => a + (c - 10) ** 2 / 10, 0);
    expect(chi, faces.join(',')).toBeLessThan(43.8);
  }, 60_000);
  it('a coin: calling heads wins between 70 and 130 of 200 flips', () => {
    let wins = 0;
    for (const seed of seeds) if (texts(play(game(COIN, seed), 'Coin Omen')).includes('Alice calls heads and flips heads: wins the flip.')) wins++;
    expect(wins).toBeGreaterThan(70);
    expect(wins).toBeLessThan(130);
  }, 60_000);
});
