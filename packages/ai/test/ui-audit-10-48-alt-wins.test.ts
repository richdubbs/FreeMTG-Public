/**
 * The computer activates Door to Nothingness ("Target player loses the game", CR 104.3e) at its opponent once it can pay, and keeps it while that
 * opponent can't lose the game (Platinum Angel, CR 104.3b).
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
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];
const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
function cast(s: S, name: string, answers: Record<string, (s: S) => unknown> = {}): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
    const k = s.pending.kind;
    s = ans(s, answers[k] ? answers[k]!(s) : { kind: 'payCost', auto: true });
  }
  return s;
}
/** Alice passes priority once; the bot answers; back to Alice. */
function passOnce(s: S): S { s = pass1(s); return s.pending?.player === 'p2' ? bot(s) : s; }
function lib(s: S, p: 'p1' | 'p2', keep: number): S { const ids = s.zones.library[p]!; for (const id of ids.slice(0, ids.length - keep)) delete (s.objects as Record<string, unknown>)[id]; s.zones.library[p] = ids.slice(ids.length - keep); return s; }


const FIVE = ['Plains', 'Plains', 'Island', 'Island', 'Swamp', 'Swamp', 'Mountain', 'Mountain', 'Forest', 'Forest'];
const door = (alice: string[]): S => sc({ turn: { active: 'p2', step: 'main1' }, p1: { battlefield: alice }, p2: { battlefield: [...FIVE, 'Door to Nothingness'], library: lands(5, 'Swamp') } } as never);

describe('Door to Nothingness in the computer\'s hands', () => {
  it('activated at the opponent: Alice loses the game', () => {
    const s = run(door(['Grizzly Bears']), 2);
    expect(logs(s)).toContain("Alice loses the game: Door to Nothingness's effect.");
    expect(s.result?.winner).toBe('p2');
  });
  it('kept while the opponent controls Platinum Angel', () => {
    const s = run(door(['Platinum Angel']), 2);
    expect(zone(s, 'Door to Nothingness')).toBe('battlefield');
    expect(s.result).toBeFalsy();
  });
});
