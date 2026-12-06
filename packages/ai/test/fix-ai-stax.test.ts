/**
 * The computer and symmetric permanents it would cast: a "each player's upkeep" damage trigger it would die of first (Sulfuric Vortex, CR 603.2),
 * a land type change that takes more of its own lands than its opponents' (Blood Moon, CR 305.7), and an extra draw each draw step with its library
 * nearly empty (Howling Mine, CR 121.4, 704.5b).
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
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const where = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === 'p2')?.zone;
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
/** Leaves the computer's library at `n` cards. */
function thinLibrary(s: S, n: number): void {
  const lib = s.zones.library['p2']!;
  for (const id of lib.slice(n)) delete (s.objects as Record<string, unknown>)[id];
  s.zones.library['p2'] = lib.slice(0, n);
}

describe('the computer and symmetric permanents', () => {
  it('CR 603.2: does not cast Sulfuric Vortex at 2 life, where its own next upkeep kills it', () => {
    let s = sc({ p2: { hand: ['Sulfuric Vortex'], battlefield: L(3, 'Mountain'), library: L(10, 'Mountain') } });
    s.players[1]!.life = 2;
    s = run(s, 4);
    expect(where(s, 'Sulfuric Vortex')).toBe('hand');
    expect(s.result ?? undefined).toBeUndefined();
  });

  it('CR 603.2: casts Sulfuric Vortex at 2 life when the opponent, whose upkeep comes first, is at 2 too', () => {
    let s = sc({ p2: { hand: ['Sulfuric Vortex'], battlefield: L(3, 'Mountain'), library: L(10, 'Mountain') } });
    s.players[1]!.life = 2;
    s.players[0]!.life = 2;
    s = run(s, 3);
    expect(s.result?.winner).toBe('p2');
  });

  it('CR 305.7: does not cast Blood Moon when only its own lands are nonbasic', () => {
    let s = sc({ p2: { hand: ['Blood Moon', 'Counterspell'], battlefield: ['Mountain', 'Volcanic Island', 'Tropical Island', 'Underground Sea'], library: L(10, 'Island') }, p1: { battlefield: L(4, 'Plains') } });
    s = run(s, 2);
    expect(where(s, 'Blood Moon')).toBe('hand');
  });

  it('CR 305.7: casts Blood Moon when the opponent has more nonbasic lands than it does', () => {
    let s = sc({ p2: { hand: ['Blood Moon'], battlefield: L(3, 'Mountain'), library: L(10, 'Mountain') }, p1: { battlefield: ['Tropical Island', 'Underground Sea', 'Scrubland'] } });
    s = run(s, 2);
    expect(where(s, 'Blood Moon')).toBe('battlefield');
  });

  it('CR 305.7, 613.1d: keeps a second Blood Moon in hand while its own Blood Moon already makes nonbasic lands Mountains', () => {
    let s = sc({ p2: { hand: ['Blood Moon'], battlefield: [...L(3, 'Mountain'), 'Blood Moon'], library: L(10, 'Mountain') }, p1: { battlefield: ['Tropical Island', 'Underground Sea', 'Scrubland'] } });
    s = run(s, 2);
    const moons = Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Blood Moon' && o.owner === 'p2').map((o) => o.zone).sort();
    expect(moons).toEqual(['battlefield', 'hand']);
  });

  it('CR 305.7, 613.1d: keeps Blood Moon in hand while its Magus of the Moon already applies, but casts it once the Magus is gone', () => {
    let s = sc({ p2: { hand: ['Blood Moon'], battlefield: [...L(3, 'Mountain'), 'Magus of the Moon'], library: L(10, 'Mountain') }, p1: { battlefield: ['Tropical Island', 'Underground Sea', 'Scrubland'] } });
    s = run(s, 2);
    expect(where(s, 'Blood Moon')).toBe('hand');
    let t = sc({ p2: { hand: ['Blood Moon'], battlefield: L(3, 'Mountain'), graveyard: ['Magus of the Moon'], library: L(10, 'Mountain') }, p1: { battlefield: ['Tropical Island', 'Underground Sea', 'Scrubland'] } });
    t = run(t, 2);
    expect(where(t, 'Blood Moon')).toBe('battlefield');
  });

  it('CR 305.7: still casts Magus of the Moon (a creature) beside its own Blood Moon', () => {
    let s = sc({ p2: { hand: ['Magus of the Moon'], battlefield: [...L(3, 'Mountain'), 'Blood Moon'], library: L(10, 'Mountain') }, p1: { battlefield: ['Tropical Island', 'Underground Sea', 'Scrubland'] } });
    s = run(s, 2);
    expect(where(s, 'Magus of the Moon')).toBe('battlefield');
  });

  it('CR 121.4, 704.5b: does not cast Howling Mine with two cards left in its library', () => {
    let s = sc({ p2: { hand: ['Howling Mine'], battlefield: L(2, 'Island') } });
    thinLibrary(s, 3);
    s = run(s, 2);
    expect(where(s, 'Howling Mine')).toBe('hand');
  });

  it('casts Howling Mine with a full library', () => {
    let s = sc({ p2: { hand: ['Howling Mine'], battlefield: L(2, 'Island'), library: L(20, 'Island') } });
    s = run(s, 2);
    expect(where(s, 'Howling Mine')).toBe('battlefield');
  });
});
