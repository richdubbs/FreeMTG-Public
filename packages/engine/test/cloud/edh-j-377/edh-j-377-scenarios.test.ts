/**
 * Commander worker, round edh-j-377: the dice mark of Bamboozling Beeble played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler. The dice are the state's seeded generator; the results are read from the game's log. CR cites are written from memory: unverified.
 *
 *   CR 706.2, 614.1a, 616.1, 115.1   "The next time target player would roll one or more dice this turn, instead they roll that many dice plus one and you choose one of those rolls to ignore." (Bamboozling Beeble)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { activatedAbilities } from '../../../src/rules/abilities';
import { act, answer, find, findAll, life, pass, put, scenario } from '../../m3/scenario';
import { full } from '../cmd3/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}

/** The natural results of the dice rolled, in order, from the game's log ("X rolls a d12: 7."). A rerolled die logs "rerolls a d6: N" (kept apart in `rerolled`). */
const rolled = (s: GameState): number[] => s.log.flatMap((l) => { const m = /rolls a d\d+: (\d+)\./.exec(l.text); return m ? [Number(m[1])] : []; });
const rerolled = (s: GameState): number[] => s.log.flatMap((l) => { const m = /rerolls a d\d+: (\d+)\./.exec(l.text); return m ? [Number(m[1])] : []; });
const SEEDS = Array.from({ length: 30 }, (_, i) => `s${i}`);
type Script = { yes?: boolean | ((prompt: string) => boolean); option?: (ids: { id: string; label: string }[]) => string; targets?: (s: GameState) => { kind: 'object' | 'player'; id: string }[]; objects?: (options: string[], min: number, max: number) => string[] };
const asked: string[] = [];
/** Answer the decisions in front of us (payment automatic, yes/no by `yes`, the option `option` picks among the given ones) until a player has priority. */
function settle(s0: GameState, o: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 60; guard++) {
    const p = s.pending as unknown as { kind: string; prompt?: string; options: { id: string; label: string }[] & string[]; min: number; max: number; items: { id: string }[] };
    asked.push(`${p.kind}: ${p.prompt ?? ''}`);
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: typeof o.yes === 'function' ? o.yes(p.prompt ?? '') : o.yes ?? true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: o.objects ? o.objects(p.options as unknown as string[], p.min, p.max) : (p.options as unknown as string[]).slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [o.option ? o.option(p.options as unknown as { id: string; label: string }[]) : (p.options as unknown as { id: string }[])[0]!.id] });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: o.targets ? o.targets(s) : [] } as never);
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min } as never);
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const resolveAll = (s0: GameState, o: Script = {}): GameState => {
  let s = settle(s0, o);
  for (let guard = 0; s.zones.stack.length > 0 && guard < 40; guard++) s = settle(s.pending?.kind === 'priority' ? pass(s) : s, o);
  return s;
};
const cast = (s: GameState, name: string, o: Script = {}): GameState => resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), o);

const JINX_TEXT = 'The next time target player would roll one or more dice this turn, instead they roll that many dice plus one and you choose one of those rolls to ignore.';
const JINX = card('Test Dice Jinx', 'Instant', JINX_TEXT);
const ROLL = card('Test Roll Twenty', 'Instant', 'Roll a d20.');
const ROLL2 = card('Test Roll Two Twenty', 'Instant', 'Roll two six-sided dice.');
const game = (seed: string, hand: string[]): GameState => scenario([], { defs: [JINX, ROLL, ROLL2], seed, p1: { hand }, p2: {} } as never);
/** The results kept by an instruction that used the mark: "X rolls 2 d20 (a, b), and P chooses N to ignore: K." */
const marked = (s: GameState): { all: number[]; ignored: number; kept: number[]; chooser: string }[] => s.log.flatMap((l) => {
  const m = /rolls \d+ d\d+ \(([\d, ]+)\), (?:ignores the lowest, and )?(.+) chooses (\d+) to ignore: ([\d, ]*)\./.exec(l.text);
  return m ? [{ all: m[1]!.split(', ').map(Number), chooser: m[2]!, ignored: Number(m[3]), kept: m[4]!.split(', ').filter(Boolean).map(Number) }] : [];
});
const target = (id: string) => (): { kind: 'object' | 'player'; id: string }[] => [{ kind: 'player', id }];
const BSEEDS = Array.from({ length: 12 }, (_, i) => `b${i}`);

describe('CR 706.2, 614.1a, 616.1: the next dice roll of the target player this turn gets one more die and the controller of the effect chooses one to ignore', () => {
  it('is full', () => {
    expect(full(JINX)).toBe(true);
    expect(JSON.stringify(JINX)).toContain('rollPlusOne');
  });
  for (const seed of BSEEDS) {
    it(`seed ${seed}: the roll after the mark rolls two dice for one d20, the controller chooses the one ignored (the lower one), and only that one result is kept`, () => {
      const s0 = game(seed, ['Test Dice Jinx', 'Test Roll Twenty']);
      const s1 = cast(s0, 'Test Dice Jinx', { targets: target('p1'), option: (o) => o.map((x) => Number(x.id)).sort((a, b) => a - b)[0]!.toString() });
      const s2 = cast(s1, 'Test Roll Twenty', { option: (o) => o.map((x) => Number(x.id)).sort((a, b) => a - b)[0]!.toString() });
      const m = marked(s2);
      expect(m.length).toBe(1);
      expect(m[0]!.all.length).toBe(2);
      expect(m[0]!.kept.length).toBe(1);
      expect(m[0]!.chooser).toBe('Alice');
      expect(m[0]!.all.sort((a, b) => a - b)).toContain(m[0]!.ignored);
      expect(m[0]!.ignored).toBe(Math.min(...m[0]!.all)); // the controller chose the lower one, so the higher result is kept
      expect(m[0]!.kept[0]).toBe(Math.max(...m[0]!.all));
      expect(s2.players.find((p) => p.id === 'p1')!.turnStats.rollPlusOne).toEqual([]); // used up
    });
    it(`seed ${seed}: negative: the mark is used up by the first roll: a second roll rolls a single die as usual`, () => {
      const s0 = game(seed, ['Test Dice Jinx', 'Test Roll Twenty', 'Test Roll Twenty']);
      const s1 = cast(s0, 'Test Dice Jinx', { targets: target('p1') });
      const s2 = cast(s1, 'Test Roll Twenty');
      const before = marked(s2).length;
      const s3 = cast(s2, 'Test Roll Twenty');
      expect(before).toBe(1);
      expect(marked(s3).length).toBe(1); // no second marked roll
    });
  }
  it('negative: a mark on the opponent changes nothing about the controller\'s own roll', () => {
    const s0 = game('b0', ['Test Dice Jinx', 'Test Roll Twenty']);
    const s1 = cast(s0, 'Test Dice Jinx', { targets: target('p2') });
    expect(s1.players.find((p) => p.id === 'p2')!.turnStats.rollPlusOne).toEqual(['p1']);
    const s2 = cast(s1, 'Test Roll Twenty');
    expect(marked(s2).length).toBe(0);
    expect(s2.players.find((p) => p.id === 'p2')!.turnStats.rollPlusOne).toEqual(['p1']); // still armed for the opponent's next roll this turn
  });
  it('no mark, no change: a plain roll', () => {
    const s0 = game('b1', ['Test Roll Twenty']);
    const s2 = cast(s0, 'Test Roll Twenty');
    expect(marked(s2).length).toBe(0);
    expect(rolled(s2).length).toBe(1);
  });
  it('two dice rolled by one instruction: one more die is rolled (three), one of the three ignored, two results kept', () => {
    const s0 = game('b2', ['Test Dice Jinx', 'Test Roll Two Twenty']);
    const s1 = cast(s0, 'Test Dice Jinx', { targets: target('p1') });
    const s2 = cast(s1, 'Test Roll Two Twenty');
    const m = marked(s2);
    expect(m.length).toBe(1);
    expect(m[0]!.all.length).toBe(3);
    expect(m[0]!.kept.length).toBe(2);
  });
  it('two marks on the roller apply to the same instruction: two more dice, two ignored (CR 616.1)', () => {
    const s0 = game('b4', ['Test Dice Jinx', 'Test Dice Jinx', 'Test Roll Twenty']);
    const s1 = cast(cast(s0, 'Test Dice Jinx', { targets: target('p1') }), 'Test Dice Jinx', { targets: target('p1') });
    const s2 = cast(s1, 'Test Roll Twenty');
    const m = marked(s2);
    expect(m.length).toBe(2);
    expect(m[0]!.all.length).toBe(3);
    expect(m[1]!.kept.length).toBe(1);
    expect(s2.players.find((p) => p.id === 'p1')!.turnStats.rollPlusOne).toEqual([]);
  });
});

describe('CR 706.2, 901.9d, 614.1a: "If you would roll one or more planar dice, instead roll that many planar dice plus one and ignore one" (Ichor Elixir)', () => {
  const ELIXIR = card('Test Planar Booster', 'Artifact', 'If you would roll one or more planar dice, instead roll that many planar dice plus one and ignore one.\n{T}: Add {C}{C}.');
  it('is full', () => expect(full(ELIXIR)).toBe(true));
  it('negative: it does not touch the roll of an ordinary die (no extra die, no ignored result)', () => {
    const s0 = scenario([], { defs: [ELIXIR, ROLL], seed: 'e1', p1: { hand: ['Test Roll Twenty'], battlefield: ['Test Planar Booster'] }, p2: {} } as never);
    const s1 = cast(s0, 'Test Roll Twenty');
    expect(rolled(s1).length).toBe(1);
    expect(marked(s1).length).toBe(0);
  });
});
