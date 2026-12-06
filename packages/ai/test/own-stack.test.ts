/**
 * The computer answering its own spell (CR 117.3c, 707.10): the engine passes for a player right after they cast unless they hold priority, so the
 * computer holds it before casting an instant or sorcery while it has a spell-copy card it can cast, copies its own spell when that is worth it
 * (targets.ts#copyGain), and lets go again otherwise.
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
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];
const handOf = (s: GameState, p: string): string[] => s.zones.hand[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const setLife = (s: S, p: string, n: number): S => { s.players.find((x) => x.id === p)!.life = n; return s; };
const bobLines = (s: GameState): string[] => logs(s).filter((t) => t.startsWith('Bob casts'));

describe('the computer answers its own spells', () => {
  it('Lava Spike then Twincast on its own Lava Spike: the copy finishes the opponent at 6 life', () => {
    let s = sc({ p2: { hand: ['Lava Spike', 'Twincast'], battlefield: ['Mountain', 'Island', 'Island'] } });
    s = setLife(s, 'p1', 6);
    s = run(s, 2);
    expect(bobLines(s)).toContain('Bob casts Twincast targeting Lava Spike.');
    expect(s.result?.winner).toBe('p2');
  });
  it('Reverberate on its own Lava Spike, all red mana: the copy finishes the opponent at 6 life', () => {
    let s = sc({ p2: { hand: ['Lava Spike', 'Reverberate'], battlefield: lands(3, 'Mountain') } });
    s = setLife(s, 'p1', 6);
    s = run(s, 2);
    expect(bobLines(s)).toContain('Bob casts Reverberate targeting Lava Spike.');
    expect(s.result?.winner).toBe('p2');
  });
  it('Divination then Twincast on its own Divination: four cards drawn', () => {
    let s = sc({ p2: { hand: ['Divination', 'Twincast'], battlefield: lands(5) } });
    s = run(s, 2, (x) => x.turn.number === 2 && x.turn.step === 'end');
    expect(bobLines(s)).toEqual(['Bob casts Divination.', 'Bob casts Twincast targeting Divination.']);
    expect(logs(s).filter((t) => t.endsWith(' resolves: Bob draws two cards.'))).toHaveLength(2);
    expect(handOf(s, 'p2')).toHaveLength(4); // two from Divination, two from the copy (the card drawn for the turn was played as a land)
  });
  it('lets go of priority again: the hold lasts only while its own spell waits', () => {
    let s = sc({ p2: { hand: ['Divination', 'Twincast'], battlefield: lands(5) } });
    s = run(s, 2, (x) => x.turn.number === 2 && x.turn.step === 'end');
    expect(s.players[1]!.stops.holdPriority).toBeUndefined();
  });
  it('without a copy card nothing changes: Divination is cast and the computer never holds priority', () => {
    let s = sc({ p2: { hand: ['Divination'], battlefield: lands(5) } });
    let held = false;
    s = run(s, 2, (x) => { held ||= x.players[1]!.stops.holdPriority === true; return x.turn.number === 2 && x.turn.step === 'end'; });
    expect(held).toBe(false);
    expect(bobLines(s)).toEqual(['Bob casts Divination.']);
  });
  it('a spell it would not copy (a creature spell) is left alone and Twincast stays in hand', () => {
    let s = sc({ p2: { hand: ['Grizzly Bears', 'Twincast'], battlefield: [...lands(2), 'Forest', 'Forest'] } });
    s = run(s, 2, (x) => x.turn.number === 2 && x.turn.step === 'end');
    expect(handOf(s, 'p2')).toContain('Twincast');
  });
});
