/**
 * An activated ability whose whole effect is "copy / cast the card exiled with this" (Isochron Scepter, CR 607.2a) does nothing while no card is exiled
 * with its source: the computer does not pay {2} and tap the Scepter for nothing. With a card imprinted it still uses it.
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
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const activations = (s: GameState): string[] => s.log.map((e) => e.text).filter((t) => t.startsWith('Bob activates Isochron Scepter'));

describe('the computer and an Isochron Scepter with nothing exiled', () => {
  it('nothing imprinted: the Scepter is never activated', () => {
    const s = sc({ p2: { battlefield: ['Isochron Scepter', 'Island', 'Island', 'Island', 'Island'] } });
    const t = run(s, 4);
    expect(activations(t)).toEqual([]);
  });

  it('Lightning Bolt imprinted: the Scepter is activated and the copy cast', () => {
    let s = sc({ p2: { battlefield: ['Isochron Scepter', 'Mountain', 'Mountain', 'Mountain'], exile: ['Lightning Bolt'] } });
    const scepter = find(s, 'Isochron Scepter', 'battlefield', 'p2');
    const bolt = find(s, 'Lightning Bolt', 'exile', 'p2');
    s.objects[scepter]!.links = { exiled: { objects: [{ id: bolt, zone: 'exile' }] } };
    s.players[0]!.life = 3;
    s = run(s, 4);
    expect(activations(s).length).toBeGreaterThan(0);
    expect(s.result?.winner).toBe('p2');
  });
});
