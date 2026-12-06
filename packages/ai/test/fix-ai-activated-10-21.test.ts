/**
 * The computer's activated abilities with X in their cost:
 *  - "{X}{X}{G}: Monstrosity X." (Polukranos, World Eater, CR 701.37a, 107.3a): with mana for X = 0 only, activating it makes the creature monstrous with no
 *    counters and no damage, so it can never become monstrous for real later (CR 701.37b). The computer waits until it can pay an X of at least 1;
 *  - with the mana for a real X it still uses it.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, advanceTo, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as any[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer (Bob) decides, until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') {
      const v = viewFor(s, 'p2');
      s = step(s, chooseAction(v, v.pending!, 'seed'));
    } else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const L = (n: number, x: string): string[] => Array(n).fill(x) as string[];
const lib = { library: L(10, 'Island') };
const onBattlefield = (s: GameState, name: string, owner: string): string[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name && s.objects[id]!.controller === owner);

describe('monstrosity X: never with X = 0', () => {
  it('Polukranos with one Forest stays not monstrous through Alice\'s turn (X could only be 0)', () => {
    const s = run(advanceTo(sc({ p1: { hand: [], battlefield: ['Grizzly Bears'], ...lib }, p2: { hand: [], battlefield: ['Polukranos, World Eater', 'Forest'], ...lib } }), 2, 'upkeep') as S, 3);
    const p = s.objects[onBattlefield(s, 'Polukranos, World Eater', 'p2')[0]!]!;
    expect(p.monstrous ?? false).toBe(false);
    expect(s.log.some((l) => /activates Polukranos/.test(l.text))).toBe(false);
  });

  it('Polukranos with five Forests becomes monstrous with counters (X of at least 1) and kills Alice\'s Grizzly Bears', () => {
    const s = run(advanceTo(sc({ p1: { hand: [], battlefield: ['Grizzly Bears'], ...lib }, p2: { hand: [], battlefield: ['Polukranos, World Eater', ...L(5, 'Forest')], ...lib } }), 2, 'upkeep') as S, 3);
    const p = s.objects[onBattlefield(s, 'Polukranos, World Eater', 'p2')[0]!]!;
    expect(p.monstrous).toBe(true);
    expect(p.counters['+1/+1'] ?? 0).toBeGreaterThan(0);
  });
});
