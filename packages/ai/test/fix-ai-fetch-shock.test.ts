/**
 * The computer cracks a fetch land and finds a shock land ("As this land enters, you may pay 2 life. If you don't, it enters tapped.", CR 614.12a):
 * it pays the 2 life only when the untapped land lets it cast a card this turn. Cracked in the other player's turn (nothing at instant speed to cast),
 * or in its own main phase with nothing to cast, the land enters tapped.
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
const lib = (x: string[]) => ({ library: [...x, ...Array(10).fill('Darksteel Colossus')] as string[] });

const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const deeper = { library: ['Darksteel Colossus', 'Watery Grave', ...Array(10).fill('Darksteel Colossus')] as string[] };

describe('fix-ai-fetch-shock', () => {
  it('Polluted Delta cracked in the other player\'s turn: Watery Grave enters tapped, no 2 life paid', () => {
    const s = run(sc({ p1: lib([]), p2: { hand: [], battlefield: ['Polluted Delta', 'Island'], ...lib(['Watery Grave', 'Island', 'Swamp']) } }), 1);
    expect(logs(s)).toContain('Watery Grave enters tapped.');
    expect(lifeOf(s, 'p2')).toBe(19);
  });
  it('Polluted Delta cracked in its own main phase with nothing to cast: Watery Grave enters tapped', () => {
    const s = run(sc({ p1: lib([]), p2: { hand: ['Polluted Delta'], battlefield: ['Island'], ...deeper } }), 2);
    expect(logs(s)).toContain('Bob plays Polluted Delta.');
    expect(logs(s)).toContain('Watery Grave enters tapped.');
    expect(lifeOf(s, 'p2')).toBe(19);
  });
  it('Polluted Delta in its own main phase with Doom Blade and a target: 2 life paid and Doom Blade cast', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears'], ...lib([]) }, p2: { hand: ['Polluted Delta', 'Doom Blade'], battlefield: ['Island'], ...deeper } }), 2);
    expect(logs(s)).toContain('Bob casts Doom Blade targeting Grizzly Bears.');
    expect(lifeOf(s, 'p2')).toBe(17);
  });
});
