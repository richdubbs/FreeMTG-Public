/**
 * The computer and its hand size:
 *  - an instant it would discard at its own cleanup (CR 402.2, 514.1) is cast in its second main phase instead (burn to the face or at a creature);
 *  - flooded, it discards lands to hand size; with no maximum hand size (Reliquary Tower) it keeps every card;
 *  - wheels (Windfall, Wheel of Fortune; CR 701.9a, 121.1) are cast when its hand is small and the human's big, and held in the reverse case.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';
const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
function bot(s: S): S {
  for (let i = 0; i < 60 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, "p2"); return step(s, chooseAction(v, v.pending!, "seed")); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

const handOf = (s: GameState, p: string): string[] => s.zones.hand[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const gy = (s: GameState, p: string): string[] => s.zones.graveyard[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const BOLT_HAND = ['Lightning Bolt', 'Shock', ...Array(7).fill('Shivan Dragon')];

describe('fix-ai-hand-size', () => {
  it('nine cards, two of them burn spells it can cast: it fires them at the human instead of discarding them', () => {
    let s = sc({ p1: { battlefield: lands(3, 'Plains') }, p2: { hand: BOLT_HAND, battlefield: lands(2, 'Mountain') } });
    s = run(s, 2);
    expect(gy(s, 'p2').sort()).toEqual(['Lightning Bolt', 'Shock']);
    expect(logs(s).some((t) => /discards .* to hand size/.test(t))).toBe(false);
    expect(lifeOf(s, 'p1')).toBe(15);
  });
  it('the same with a creature across the table: the burn still gets used, not discarded', () => {
    let s = sc({ p1: { battlefield: [...lands(3, 'Plains'), 'Hill Giant'] }, p2: { hand: BOLT_HAND, battlefield: lands(2, 'Mountain') } });
    s = run(s, 2);
    expect(logs(s).some((t) => /discards .* to hand size/.test(t))).toBe(false);
    expect(handOf(s, 'p2')).toEqual(Array(7).fill('Shivan Dragon'));
  });
  it('eight cards that fit after its land drop: it keeps its instants for later', () => {
    let s = sc({ p1: { battlefield: lands(3, 'Plains') }, p2: { hand: ['Lightning Bolt', 'Counterspell', ...Array(5).fill('Shivan Dragon')], battlefield: ['Mountain', 'Island'] } });
    s = run(s, 2);
    expect(handOf(s, 'p2')).toContain('Lightning Bolt');
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('flooded: it discards lands to hand size, not its spells', () => {
    let s = sc({ p1: { battlefield: lands(3, 'Plains') }, p2: { hand: [...lands(6, 'Mountain'), 'Shivan Dragon', 'Hill Giant', 'Lightning Bolt'], battlefield: lands(2, 'Mountain') } });
    s = run(s, 2);
    expect(gy(s, 'p2').filter((n) => n !== 'Lightning Bolt').every((n) => n === 'Mountain')).toBe(true);
    expect(handOf(s, 'p2')).toEqual(expect.arrayContaining(['Shivan Dragon', 'Hill Giant']));
  });
  it('Reliquary Tower: it keeps all nine cards', () => {
    let s = sc({ p1: { battlefield: lands(3, 'Plains') }, p2: { hand: Array(9).fill('Shivan Dragon'), battlefield: ['Reliquary Tower'] } });
    s = run(s, 2);
    expect(handOf(s, 'p2').length).toBe(9);
  });
  for (const wheel of ['Windfall', 'Wheel of Fortune']) {
    const land = wheel === 'Windfall' ? 'Island' : 'Mountain';
    it(`${wheel}: cast with an empty hand against a full one`, () => {
      let s = sc({ p1: { hand: lands(7, 'Plains'), battlefield: lands(3, 'Plains') }, p2: { hand: [wheel], battlefield: lands(3, land) } });
      s = run(s, 2);
      expect(gy(s, 'p2')).toContain(wheel);
      expect(gy(s, 'p1').length).toBe(7);
    });
    it(`${wheel}: held with a full hand against an empty one`, () => {
      let s = sc({ p1: { battlefield: lands(3, 'Plains') }, p2: { hand: [wheel, 'Shivan Dragon', 'Lightning Bolt', 'Shock', 'Fireball'], battlefield: lands(3, land) } });
      s = run(s, 2);
      expect(handOf(s, 'p2')).toContain(wheel);
    });
  }
});
