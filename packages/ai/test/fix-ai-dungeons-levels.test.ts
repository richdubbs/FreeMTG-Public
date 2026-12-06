/**
 * The computer's dungeons and leveler cards:
 *  - venture (CR 701.49a-b, 309.5a): it enters Lost Mine of Phandelver rather than the first dungeon in the list, and of two rooms it takes the one worth
 *    more to it: Undercity's Forge puts two +1/+1 counters on its own creature, but with only the opponent's creature to target it takes Lost Well;
 *  - level up (CR 702.87a, 711.2): once a leveler reaches its highest LEVEL bracket (Kargan Dragonlord's 8+) it is not leveled again.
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
const bobsTurn = (opts: Opts): S => run(advanceTo(sc(opts), 2, 'upkeep') as S, 2);
const named = (s: GameState, re: RegExp): string[] => s.log.map((l) => (l as { text?: string }).text ?? '').filter((t) => re.test(t));
/** Bob casts Goliath Paladin on turn 2 (the initiative: Undercity's Secret Entrance); `remove` takes the Paladin away before Bob's next upkeep venture. */
function undercity(remove: boolean): S {
  let s = bobsTurn({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Goliath Paladin'], battlefield: L(5, 'Plains'), library: L(20, 'Plains') } });
  if (remove) {
    const id = onBattlefield(s, 'Goliath Paladin', 'p2')[0]!;
    s.zones.battlefield = s.zones.battlefield.filter((x) => x !== id);
    s.zones.exile.push(id);
    s.objects[id]!.zone = 'exile';
  }
  s = run(s, 4);
  return s;
}

describe('venture: the dungeon and the room the computer picks', () => {
  it('enters Lost Mine of Phandelver', () => {
    const s = bobsTurn({ p2: { battlefield: ['Dungeon Map', ...L(4, 'Island')], ...lib } });
    expect(named(s, /^Bob enters /)).toEqual(['Bob enters Lost Mine of Phandelver.']);
  });

  it('Undercity with only the opponent\'s creature to target: Lost Well, not Forge\'s two counters on Grizzly Bears', () => {
    const s = undercity(true);
    expect(named(s, /venture marker moves into (Forge|Lost Well)/)).toEqual([expect.stringContaining('Lost Well')]);
    const bears = onBattlefield(s, 'Grizzly Bears', 'p1')[0]!;
    expect(s.objects[bears]!.counters['+1/+1'] ?? 0).toBe(0);
  });

  it('Undercity with its own Goliath Paladin: Forge, the counters on the Paladin', () => {
    const s = undercity(false);
    expect(named(s, /venture marker moves into (Forge|Lost Well)/)).toEqual([expect.stringContaining('Forge')]);
    expect(s.objects[onBattlefield(s, 'Goliath Paladin', 'p2')[0]!]!.counters['+1/+1']).toBe(2);
  });
});

describe('level up: not past the highest LEVEL bracket', () => {
  it('Kargan Dragonlord stops at 8 level counters (LEVEL 8+)', () => {
    const s = run(advanceTo(sc({ p2: { battlefield: ['Kargan Dragonlord', ...L(6, 'Mountain')], library: L(20, 'Mountain') } }), 2, 'upkeep') as S, 4);
    expect(s.objects[onBattlefield(s, 'Kargan Dragonlord', 'p2')[0]!]!.counters['level']).toBe(8);
  });

  it('Guul Draz Assassin stops at 4 level counters (LEVEL 4+)', () => {
    const s = run(advanceTo(sc({ p2: { battlefield: [{ name: 'Guul Draz Assassin', counters: { level: 2 } } as never, ...L(5, 'Swamp')], library: L(20, 'Swamp') } }), 2, 'upkeep') as S, 4);
    expect(s.objects[onBattlefield(s, 'Guul Draz Assassin', 'p2')[0]!]!.counters['level']).toBe(4);
  });
});
