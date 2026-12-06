/**
 * edh-j-753: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). CR cites from memory, unverified.
 *
 *   CR 611.2b, 613.1f, 122.1, 115.1   "For each opponent, put a blorp counter on up to one target creature that player controls without a blorp counter on it. Each of those creatures has "..." for as long as it has a blorp counter on it."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, life, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
const TEXT = 'For each opponent, put a blorp counter on up to one target creature that player controls without a blorp counter on it. Each of those creatures has "At the beginning of your upkeep, you lose 2 life" for as long as it has a blorp counter on it.';
const SMELL = card('Test Smell', 'Sorcery', TEXT);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const defs = [SMELL, BEAR];

function cast(s0: GameState, pick: (objects: string[]) => string[]): { s: GameState; offered: string[][] } {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Smell', 'hand', 'p1') });
  const offered: string[][] = [];
  for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind === 'chooseTargets'); i++) {
    const p = s.pending as unknown as { kind: string; objects: string[] };
    if (p.kind === 'chooseTargets') { offered.push(p.objects.slice()); s = answer(s, { kind: 'chooseTargets', targets: pick(p.objects).map((id) => ({ kind: 'object', id })) } as never); }
    else s = pass(s);
  }
  return { s, offered };
}
const board = (): GameState => scenario([], { defs, p1: { hand: ['Test Smell'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] } } as never);
const counters = (s: GameState, id: string): number => s.objects[id]!.counters['blorp'] ?? 0;
const oppBears = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2');
function upkeepOf(s0: GameState, turn: number): GameState {
  let s = s0;
  for (let i = 0; i < 400 && !(s.turn.number === turn && s.turn.step === 'upkeep' && s.zones.stack.length > 0) && !(s.turn.number === turn && s.turn.step === 'draw'); i++) {
    const p = s.pending as unknown as { kind: string };
    if (p?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else s = pass(s);
    if (s.result) break;
  }
  return s;
}

describe('CR 115.1, 122.1, 611.2b: for each opponent, a counter on a creature they control that lacks one, and the ability while it has the counter', () => {
  it('is automated', () => { expect(SMELL.automation.level, JSON.stringify(SMELL.automation)).toBe('full'); });
  it('only an opponent\'s creature without the counter is offered (not the caster\'s own); the chosen one gets the counter', () => {
    const [a, b] = oppBears(board());
    const { s, offered } = cast(board(), (o) => [o[0]!]);
    expect(offered).toHaveLength(1);
    expect(offered[0]!.every((id) => s.objects[id]!.controller === 'p2')).toBe(true);
    expect(offered[0]!.length).toBe(2);
    expect(oppBears(s).map((id) => counters(s, id)).sort()).toEqual([0, 1]);
    expect(a).not.toBe(b);
  });
  it('negative: an opponent\'s creature that already has a blorp counter is not offered (the "without" part)', () => {
    const s0 = board();
    const [a, b] = oppBears(s0);
    s0.objects[a!]!.counters['blorp'] = 1;
    const { s, offered } = cast(s0, (o) => [o[0]!]);
    expect(offered[0]).toEqual([b]);
    expect(counters(s, a!)).toBe(1);
    expect(counters(s, b!)).toBe(1);
  });
  it('the chosen creature loses 2 life for its controller at their upkeep; the other creature adds nothing', () => {
    const { s } = cast(board(), (o) => [o[0]!]);
    const with0 = life(s, 'p2');
    const t = upkeepOf(s, 2);
    expect(t.zones.stack.length).toBeGreaterThan(0);
    const u = (() => { let x = t; for (let i = 0; i < 6 && x.zones.stack.length > 0; i++) x = pass(x); return x; })();
    expect(life(u, 'p2')).toBe(with0 - 2);
  });
  it('negative: choosing no target puts no counter and grants nothing', () => {
    const { s } = cast(board(), () => []);
    expect(oppBears(s).map((id) => counters(s, id))).toEqual([0, 0]);
    const t = upkeepOf(s, 2);
    expect(t.zones.stack).toHaveLength(0);
    expect(life(t, 'p2')).toBe(life(s, 'p2'));
  });
  it('the ability ends once the counter is gone (CR 611.2b): removing it removes the upkeep trigger', () => {
    const { s } = cast(board(), (o) => [o[0]!]);
    const marked = oppBears(s).find((id) => counters(s, id) > 0)!;
    s.objects[marked]!.counters['blorp'] = 0;
    const t = upkeepOf(s, 2);
    expect(t.zones.stack).toHaveLength(0);
    expect(life(t, 'p2')).toBe(life(s, 'p2'));
  });
});
