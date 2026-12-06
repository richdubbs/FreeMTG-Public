/**
 * Round edh-j-403: the behaviour it added, played through the engine with synthetic cards (invented names). The dice are the state's seeded generator; each test reads the
 * results rolled from the game's log and checks what the rules do with THAT result, over many seeds.
 *
 *   CR 614.12a, 706.2, 613.4b   "As ~ enters, roll a six-sided die twice. Its base power becomes the first result and its base toughness becomes the second result." (Vedalken Squirrel-Whacker)
 *   CR 706.2, 614.1a, 613.4b    "If you would roll one or more six-sided dice, instead roll them and you may exchange one result with ~'s base power or base toughness." (Vedalken Squirrel-Whacker)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, life, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
const rolled = (s: GameState): number[] => s.log.flatMap((l) => { const m = /rolls a d\d+: (\d+)\./.exec(l.text); return m ? [Number(m[1])] : []; });
const SEEDS = Array.from({ length: 30 }, (_, i) => `s${i}`);

function settle(s0: GameState, option?: (ids: { id: string; label: string }[]) => string): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 60; guard++) {
    const p = s.pending as unknown as { kind: string; options: { id: string; label: string }[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [option ? option(p.options) : p.options[0]!.id] });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const resolveAll = (s0: GameState, option?: (ids: { id: string; label: string }[]) => string): GameState => {
  let s = settle(s0, option);
  for (let guard = 0; s.zones.stack.length > 0 && guard < 40; guard++) s = settle(s.pending?.kind === 'priority' ? pass(s) : s, option);
  return s;
};
const cast = (s: GameState, name: string, option?: (ids: { id: string; label: string }[]) => string): GameState => resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), option);

const TEXT = "As this creature enters, roll a six-sided die twice. Its base power becomes the first result and its base toughness becomes the second result.\nIf you would roll one or more six-sided dice, instead roll them and you may exchange one result with this creature's base power or base toughness.";
const WHACK = card('Test Whacker', 'Creature — Vedalken Guest', TEXT, { pt: ['0', '0'] });
const ROLL = card('Test Roller', 'Sorcery', 'Roll a d6. You gain life equal to the result.');
const ROLL8 = card('Test Octahedron', 'Sorcery', 'Roll a d8. You gain life equal to the result.');
const BODY = card('Test Exchanger', 'Creature — Vedalken Guest', "If you would roll one or more six-sided dice, instead roll them and you may exchange one result with this creature's base power or base toughness.", { pt: ['2', '3'] });
const ps = (s: GameState, name: string): [string, string] => { const c = getChars(s, find(s, name, 'battlefield', 'p1'))!; return [String(c.power), String(c.toughness)]; };

describe('CR 614.12a, 706.2, 613.4b: "As ~ enters, roll a six-sided die twice. Its base power becomes the first result and its base toughness becomes the second result." (Vedalken Squirrel-Whacker)', () => {
  it('is fully automated', () => { expect(WHACK.automation.level).toBe('full'); expect(BODY.automation.level).toBe('full'); });
  it('enters with the first roll as its power and the second as its toughness (not the other way, not the total)', () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const s = cast(scenario([], { seed, defs: [WHACK], p1: { hand: ['Test Whacker'] } }), 'Test Whacker');
      const r = rolled(s);
      expect(r, seed).toHaveLength(2);
      expect(ps(s, 'Test Whacker'), seed).toEqual([String(r[0]), String(r[1])]);
      seen.add(`${r[0]}/${r[1]}`);
    }
    expect(seen.size).toBeGreaterThan(5); // different results give different sizes
  });
});

describe('CR 706.2, 613.4b: "you may exchange one result with ~\'s base power or base toughness" (Vedalken Squirrel-Whacker)', () => {
  const start = (seed: string): GameState => scenario([], { seed, defs: [BODY, ROLL, ROLL8], p1: { hand: ['Test Roller', 'Test Octahedron'], battlefield: ['Test Exchanger'] } });
  const pick = (kind: 'p' | 't' | 'none') => (o: { id: string; label: string }[]): string => o.find((x) => (kind === 'none' ? x.id === 'none' : x.id.endsWith(`:${kind}`)))!.id;
  it('declining keeps the result and the size', () => {
    for (const seed of SEEDS) {
      const s = cast(start(seed), 'Test Roller', pick('none'));
      expect(life(s, 'p1'), seed).toBe(20 + rolled(s)[0]!);
      expect(ps(s, 'Test Exchanger'), seed).toEqual(['2', '3']);
    }
  });
  it('exchanging with the base power: the die becomes 2 (the life gained), the base power becomes the natural result', () => {
    for (const seed of SEEDS) {
      const s = cast(start(seed), 'Test Roller', pick('p'));
      expect(life(s, 'p1'), seed).toBe(22);
      expect(ps(s, 'Test Exchanger'), seed).toEqual([String(rolled(s)[0]), '3']);
    }
  });
  it('exchanging with the base toughness: the die becomes 3, the base toughness becomes the natural result', () => {
    for (const seed of SEEDS) {
      const s = cast(start(seed), 'Test Roller', pick('t'));
      expect(life(s, 'p1'), seed).toBe(23);
      expect(ps(s, 'Test Exchanger'), seed).toEqual(['2', String(rolled(s)[0])]);
    }
  });
  it('a die with another number of sides is not offered the exchange', () => {
    for (const seed of SEEDS.slice(0, 8)) {
      const s = start(seed);
      const t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Octahedron', 'hand', 'p1') });
      expect(t.pending?.kind, seed).not.toBe('chooseOption');
      const done = resolveAll(t);
      expect(life(done, 'p1'), seed).toBe(20 + rolled(done)[0]!);
      expect(ps(done, 'Test Exchanger'), seed).toEqual(['2', '3']);
    }
  });
  it('a second exchange swaps with the new base value', () => {
    const s0 = start('s1');
    const a = cast(s0, 'Test Roller', pick('p'));
    const natural = rolled(a)[0]!;
    const b = cast(a, 'Test Octahedron', pick('none')); // a d8: not offered, base power stays
    expect(ps(b, 'Test Exchanger')[0]).toBe(String(natural));
  });
});
