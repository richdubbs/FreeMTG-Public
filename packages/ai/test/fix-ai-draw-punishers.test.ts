/**
 * The computer's own draws and discards under an opponent's "whenever an opponent draws / discards a card, ~ deals N damage to that player" (CR 603.2,
 * 121.1, 701.9a): no Faithless Looting or Windfall into a Megrim, an Underworld Dreams or an Orcish Bowmasters for more life than the cards it gains.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';
const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as string[]) ?? []) names.add(x);
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : k === 'priority' ? step(s, { type: 'pass', player: 'p1' }) : ans(s, { kind: 'orderTriggers', auto: true });
  }
  return s;
}
const casts = (s: GameState, name: string): boolean => s.log.some((e) => new RegExp(`Bob casts ${name}`).test(e.text));
const lands = (n: number, name = 'Mountain'): string[] => Array(n).fill(name) as string[];
// Bob is flooded: Faithless Looting turns two spare lands into two new cards
const FLOODED = ['Faithless Looting', 'Mountain', 'Mountain', 'Mountain', 'Shivan Dragon'];

describe('fix-ai-draw-punishers', () => {
  it('casts Faithless Looting while flooded with nothing punishing it', () => {
    let s = sc({ p1: { battlefield: lands(3, 'Swamp') }, p2: { hand: FLOODED, battlefield: lands(4) } });
    s = run(s, 2);
    expect(casts(s, 'Faithless Looting')).toBe(true);
  });
  it('does not cast Faithless Looting into Megrim (two discards, 4 damage, no card gained)', () => {
    let s = sc({ p1: { battlefield: [...lands(3, 'Swamp'), 'Megrim'] }, p2: { hand: FLOODED, battlefield: lands(4) } });
    s = run(s, 2);
    expect(casts(s, 'Faithless Looting')).toBe(false);
    expect(s.players[1]!.life).toBe(20);
  });
  it('at 3 life, does not cast Faithless Looting into Orcish Bowmasters (two draws, two pings at any target)', () => {
    let s = sc({ life: 3, p1: { battlefield: [...lands(3, 'Swamp'), 'Orcish Bowmasters'] }, p2: { hand: FLOODED, battlefield: lands(4) } });
    s = run(s, 2);
    expect(casts(s, 'Faithless Looting')).toBe(false);
  });
  it('does not cast Windfall into Megrim and Underworld Dreams', () => {
    let s = sc({ p1: { battlefield: [...lands(3, 'Swamp'), 'Megrim', 'Underworld Dreams'] }, p2: { hand: ['Windfall', 'Mountain', 'Mountain', 'Island', 'Shivan Dragon'], battlefield: [...lands(2, 'Island'), ...lands(2)] } });
    s = run(s, 2);
    expect(casts(s, 'Windfall')).toBe(false);
  });
});
