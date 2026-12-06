/**
 * "{T}: Untap another target permanent." (Vizier of Tumbling Sands): at the end of the opponent's turn the computer's own permanents untap in its untap
 * step anyway (CR 502.3), so untapping one there gains nothing; two such creatures untapping each other went on forever and the game never moved on.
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
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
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
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

/** Bob's activations of `name` in Alice's turn `turn`. */
const activationsIn = (s: GameState, name: string, turn: number): number => {
  let t = 0, n = 0;
  for (const line of logs(s)) { const m = /^Turn (\d+):/.exec(line); if (m) t = Number(m[1]); else if (t === turn && line.startsWith(`Bob activates ${name}`)) n++; }
  return n;
};

describe('ai-untap-loop', () => {
  it('two Viziers of Tumbling Sands do not untap each other without end at the end of the opponent\'s turn (CR 502.3)', () => {
    // Bob taps his Islands for Divination in his turn 2; in Alice's turn 3 his permanents untap in his own untap step, next, anyway
    let s = sc({ p1: { battlefield: ['Colossal Dreadmaw'] }, p2: { hand: ['Divination'], battlefield: ['Vizier of Tumbling Sands', 'Vizier of Tumbling Sands', ...lands(3)] } });
    s = run(s, 3);
    expect(logs(s)).toContain('Bob casts Divination.');
    expect(s.turn.number).toBe(4);
    expect(activationsIn(s, 'Vizier of Tumbling Sands', 3)).toBe(0);
  });
  it('a Vizier still untaps an exerted creature that would stay tapped in the computer\'s untap step (CR 701.43b)', () => {
    let s = sc({ p1: { battlefield: ['Colossal Dreadmaw'] }, p2: { battlefield: ['Vizier of Tumbling Sands', 'Glory-Bound Initiate'] } });
    s = run(s, 2);
    const id = find(s, 'Glory-Bound Initiate', 'battlefield', 'p2');
    s.objects[id]!.tapped = true;
    s.continuousEffects.push({ id: 'ce-exert', source: { id, zone: 'battlefield' }, sourceName: 'Glory-Bound Initiate', controller: 'p2', timestamp: s.counters.timestamp++, startedTurn: 2,
      duration: { d: 'throughNextUntap', whose: 'you' }, effect: { s: 'restrict', subject: { ref: 'fixed', objects: [{ id, zone: 'battlefield' }] }, mode: 'cant', action: 'untapDuringUntapStep' } } as never);
    s = run(s, 3);
    expect(activationsIn(s, 'Vizier of Tumbling Sands', 3)).toBe(1);
    expect(logs(s)).toContain('The ability of Vizier of Tumbling Sands resolves: Glory-Bound Initiate becomes untapped.');
  });
});
