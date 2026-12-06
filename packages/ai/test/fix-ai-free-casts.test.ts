/**
 * The computer and "you may cast it without paying its mana cost" (cascade CR 702.85a, discover CR 701.57a, suspend CR 702.62a; CR 608.2g), and exiled
 * cards it may play only this turn (Act on Impulse, CR 611.2a):
 *  - a free removal spell with only its own creatures to target is not cast (Doom Blade would have killed its own Hill Giant); with an opposing creature it is;
 *  - a free sweeper that would kill only its own creatures is not cast (Pyroclasm); against a bigger opposing board it is;
 *  - a free Lightning Bolt with only its own creature on the battlefield still goes to the opponent's face (declined, it would go to the library's bottom);
 *  - discover's Doom Blade with only its own creatures goes to the hand instead;
 *  - an instant exiled "until end of turn, you may play those cards" is used before the permission ends (Lightning Bolt to the face), while the same Bolt
 *    in the hand is still held for a creature.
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
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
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
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Mountain'): string[] => Array(n).fill(name) as string[];
const has = (s: GameState, re: RegExp): boolean => logs(s).some((t) => re.test(t));
const zone = (s: GameState, name: string, owner: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === owner)?.zone;

const BLOODBRAID = (library: string, mine: string[], p1: string[] = []): NonNullable<Opts> => ({
  p1: { battlefield: p1 },
  p2: { hand: ['Bloodbraid Elf'], library: ['Island', library, 'Island', 'Island'], battlefield: [...lands(2), ...lands(2, 'Forest'), ...mine] },
});

describe('fix-ai-free-casts', () => {
  it('cascade into Doom Blade with only its own creature to target: not cast, the Hill Giant lives', () => {
    const s = run(sc(BLOODBRAID('Doom Blade', ['Hill Giant'])), 2);
    expect(has(s, /stopping at Doom Blade/)).toBe(true);
    expect(has(s, /casts Doom Blade/)).toBe(false);
    expect(zone(s, 'Hill Giant', 'p2')).toBe('battlefield');
  });
  it('cascade into Doom Blade with an opposing creature: cast at that creature', () => {
    const s = run(sc(BLOODBRAID('Doom Blade', ['Grizzly Bears'], ['Hill Giant'])), 2);
    expect(has(s, /Bob casts Doom Blade from exile without paying its mana cost .*targeting Hill Giant/)).toBe(true);
    expect(zone(s, 'Hill Giant', 'p1')).toBe('graveyard');
  });
  it('cascade into Pyroclasm that would kill only its own creatures: not cast', () => {
    const s = run(sc(BLOODBRAID('Pyroclasm', ['Grizzly Bears', 'Llanowar Elves'])), 2);
    expect(has(s, /casts Pyroclasm/)).toBe(false);
    expect(zone(s, 'Grizzly Bears', 'p2')).toBe('battlefield');
  });
  it('cascade into Pyroclasm against a bigger opposing board: cast', () => {
    const s = run(sc(BLOODBRAID('Pyroclasm', ['Llanowar Elves'], ['Grizzly Bears', 'Grizzly Bears', 'Llanowar Elves'])), 2);
    expect(has(s, /Bob casts Pyroclasm from exile/)).toBe(true);
  });
  it('cascade into Lightning Bolt with only its own creature: still cast, at the opponent', () => {
    const s = run(sc(BLOODBRAID('Lightning Bolt', ['Hill Giant'])), 2);
    expect(has(s, /Bob casts Lightning Bolt from exile without paying its mana cost .*targeting Alice/)).toBe(true);
  });
  it('discover into Doom Blade with only its own creature: put into the hand instead', () => {
    const s = run(sc({ p2: { hand: ['Geological Appraiser'], library: ['Island', 'Doom Blade', 'Island', 'Island'], battlefield: [...lands(4), 'Hill Giant'] } }), 2);
    expect(has(s, /Bob puts Doom Blade into their hand/)).toBe(true);
    expect(zone(s, 'Hill Giant', 'p2')).toBe('battlefield');
  });
  it('Act on Impulse: the exiled Lightning Bolt is cast before the permission ends', () => {
    const s = run(sc({ p2: { hand: ['Act on Impulse'], library: ['Island', 'Grizzly Bears', 'Lightning Bolt', 'Mountain', 'Island'], battlefield: [...lands(4), 'Forest', 'Forest'] } }), 2);
    expect(has(s, /Bob casts Act on Impulse/)).toBe(true);
    expect(has(s, /Bob casts Lightning Bolt from exile targeting Alice/)).toBe(true);
  });
  it('Lightning Bolt in the hand with no creature to kill is still held', () => {
    const s = run(sc({ p2: { hand: ['Lightning Bolt'], library: ['Island', 'Island'], battlefield: lands(2) } }), 2);
    expect(zone(s, 'Lightning Bolt', 'p2')).toBe('hand');
  });
});
