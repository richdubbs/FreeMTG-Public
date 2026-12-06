/**
 * Saw in Half ("Destroy target creature. If that creature dies this way, its controller creates two tokens that are copies of that creature ...") gives the
 * creature's controller two copies of it (CR 707.2, 111.2): the computer does not aim it at an opponent's creature, which would trade one card for two
 * copies on the other side of the table (and their death triggers).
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

type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes, never attacks or blocks and chooses nothing; the computer decides; until turn `turn` ends. */
function run(s: S, turn = 2): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] })
      : k === 'chooseObjects' ? ans(s, { kind: k, objects: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const show = (s: S): string => logs(s).slice(-30).join('\n');
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const bf = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.defs[s.objects[id]!.defId]!.name);

describe('the computer and Saw in Half', () => {
  it('is not cast on the opponent\'s Zulaport Cutthroat', () => {
    const s = run(sc({ p1: { battlefield: ['Zulaport Cutthroat', ...L(2, 'Swamp')], library: L(10, 'Swamp') }, p2: { hand: ['Saw in Half'], battlefield: L(3, 'Swamp'), library: L(10, 'Swamp') } }));
    expect(logs(s).some((t) => /casts Saw in Half targeting Zulaport Cutthroat/.test(t)), show(s)).toBe(false);
    expect(bf(s, 'p1').filter((n) => n === 'Zulaport Cutthroat')).toHaveLength(1);
  });
  it('is not cast on the opponent\'s Serra Angel either (two 2/2 flying, vigilance copies)', () => {
    const s = run(sc({ p1: { battlefield: ['Serra Angel', ...L(2, 'Plains')], library: L(10, 'Plains') }, p2: { hand: ['Saw in Half'], battlefield: L(3, 'Swamp'), library: L(10, 'Swamp') } }));
    expect(logs(s).some((t) => /casts Saw in Half targeting Serra Angel/.test(t)), show(s)).toBe(false);
  });
});
