/**
 * The computer and permanents that shut off attacks or pay off over many turns: a "can't attack" rule that stops more of its own attack than its
 * opponent's (Moat, Ensnaring Bridge, CR 508.1c), and an upkeep life loss (Phyrexian Arena, CR 603.2) the opponent's next attack would turn lethal.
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

describe('the computer and attack locks and upkeep engines', () => {
  it('CR 508.1c: keeps Moat in hand when its own ground creatures out-power the opponent\'s, and attacks instead', () => {
    let s = sc({ p1: { battlefield: ['Wind Drake'] }, p2: { hand: ['Moat'], battlefield: [...L(4, 'Plains'), 'Hill Giant', 'Hill Giant', 'Grizzly Bears'], library: L(10, 'Plains') } });
    s = run(s, 3);
    expect(where(s, 'Moat')).toBe('hand');
    expect(s.players[0]!.life).toBeLessThan(20);
  });

  it('CR 508.1c: casts Moat when its flyer keeps attacking and the opponent\'s ground creatures stop', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant', 'Hill Giant'] }, p2: { hand: ['Moat'], battlefield: [...L(4, 'Plains'), 'Serra Angel'], library: L(10, 'Plains') } });
    s = run(s, 3);
    expect(where(s, 'Moat')).toBe('battlefield');
  });

  it('CR 508.1c: casts Ensnaring Bridge with no creatures of its own against bigger ones', () => {
    let s = sc({ p1: { battlefield: ['Craw Wurm', 'Hill Giant'] }, p2: { hand: ['Ensnaring Bridge'], battlefield: L(3, 'Island'), library: L(10, 'Island') } });
    s = run(s, 3);
    expect(where(s, 'Ensnaring Bridge')).toBe('battlefield');
  });

  it('CR 508.1c: keeps Ensnaring Bridge in hand when it would stop its own Craw Wurm but not the opponent\'s Grizzly Bears', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Ensnaring Bridge', 'Island', 'Island', 'Island'], battlefield: [...L(3, 'Island'), 'Craw Wurm'], library: L(10, 'Island') } });
    s = run(s, 3);
    expect(where(s, 'Ensnaring Bridge')).toBe('hand');
  });

  it('CR 603.2: keeps Phyrexian Arena in hand at 3 life against two hasty 1/1s (their attack, then its upkeep, would kill it)', () => {
    let s = sc({ p1: { battlefield: [...L(3, 'Mountain'), 'Raging Goblin', 'Raging Goblin'] }, p2: { hand: ['Phyrexian Arena'], battlefield: L(3, 'Swamp'), library: L(10, 'Swamp') } });
    s.players[1]!.life = 3;
    s = run(s, 3);
    expect(where(s, 'Phyrexian Arena')).toBe('hand');
  });

  it('CR 603.2: casts Phyrexian Arena at 20 life against the same board', () => {
    let s = sc({ p1: { battlefield: [...L(3, 'Mountain'), 'Raging Goblin', 'Raging Goblin'] }, p2: { hand: ['Phyrexian Arena'], battlefield: L(3, 'Swamp'), library: L(10, 'Swamp') } });
    s = run(s, 3);
    expect(where(s, 'Phyrexian Arena')).toBe('battlefield');
  });
});
