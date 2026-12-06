/**
 * The computer's own "whenever you cast or copy an instant or sorcery spell, draw a card" triggers (magecraft, Archmage Emeritus; CR 603.2, 707.10,
 * 121.4, 704.5b): a spell whose cast (and copies) would draw the bot's library empty is not cast, short of a win; guards: enough cards left, a spell
 * that wins, no draw payoff.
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const casts = (s: GameState): string[] => s.log.map((e) => e.text).filter((l) => /^Bob casts /.test(l));
const ms = (n: number): string[] => Array(n).fill('Mountain') as string[];
/** The scenario pads each library with 20 Plains: keep only the top `n` cards of Bob's. */
function libraryOf(s: S, n: number): S {
  const lib = s.zones.library['p2']!;
  for (const id of lib.slice(0, Math.max(0, lib.length - n))) delete s.objects[id];
  s.zones.library['p2'] = lib.slice(Math.max(0, lib.length - n));
  return s;
}

describe('ui-audit 10-36: the computer does not draw itself out with its own cast triggers', () => {
  it('two Archmage Emeritus, 4 cards in the library, Opt in hand: Opt is kept (its draw and the two triggers would leave 1 card)', () => {
    let s = sc({ p2: { hand: ['Opt'], battlefield: ['Archmage Emeritus', 'Archmage Emeritus', 'Island'], library: ms(4) }, p1: { library: ms(10) } });
    s = run(libraryOf(s, 4), 2);
    expect(casts(s)).toEqual([]);
    expect(s.result ?? null).toBeNull();
  });
  it('the same with Twincast and Grapeshot (copies draw too): neither is cast', () => {
    let s = sc({ p2: { hand: ['Grapeshot', 'Twincast'], battlefield: ['Archmage Emeritus', 'Archmage Emeritus', 'Mountain', 'Island', 'Island'], library: ms(4) }, p1: { library: ms(10) } });
    s = run(libraryOf(s, 4), 2);
    expect(casts(s)).toEqual([]);
    expect(s.result ?? null).toBeNull();
  });
  it('guard: a big library, Opt is cast (as it is with 3 cards and no Archmage)', () => {
    let s = sc({ p2: { hand: ['Opt'], battlefield: ['Archmage Emeritus', 'Archmage Emeritus', 'Island'], library: ms(20) }, p1: { library: ms(10) } });
    s = run(s, 2);
    expect(casts(s).some((l) => /Opt/.test(l))).toBe(true);
  });
  it('guard: Alice at 3, Bolt wins before the draws matter: cast', () => {
    let s = sc({ p2: { hand: ['Lightning Bolt'], battlefield: ['Archmage Emeritus', 'Archmage Emeritus', 'Mountain'], library: ms(3) }, p1: { library: ms(10) } });
    s.players[0]!.life = 3;
    s = run(libraryOf(s, 3), 2);
    expect(s.result?.winner).toBe('p2');
  });
});
