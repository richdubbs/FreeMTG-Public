/**
 * Damage that can only go at a player (CR 115.1: "target player or planeswalker"): an instant like that is fired at the opponent's face at the end of
 * their turn, as a face-only sorcery is cast in the bot's main phase; holding it waits for a creature it can never hit. Burn that can hit a creature
 * ("any target") is still kept for one when it is the bot's only burn.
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
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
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
const bot = (s: S): S => { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); };
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
/** Libraries of a card the bot can never cast here. */
const NO_LANDS = lands(10, 'Shivan Dragon');
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const handOf = (s: GameState, p: string): string[] => s.zones.hand[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const atLife = (s: S, n: number): S => { s.players[0]!.life = n; return s; };

describe('face-only burn is fired, not held (6-84)', () => {
  it('Flames of the Blood Hand, opponent at 10 with no creatures: 4 to the face at the end of their turn', () => {
    let s = atLife(sc({ p1: { library: NO_LANDS }, p2: { hand: ['Flames of the Blood Hand'], battlefield: lands(4, 'Mountain'), library: NO_LANDS } }), 10);
    s = run(s, 1);
    expect(lifeOf(s, 'p1')).toBe(6);
  });
  it('Flames of the Blood Hand, opponent at 20 with Grizzly Bears: still the face, it cannot hit the Bears', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'], library: NO_LANDS }, p2: { hand: ['Flames of the Blood Hand'], battlefield: lands(4, 'Mountain'), library: NO_LANDS } });
    s = run(s, 1);
    expect(lifeOf(s, 'p1')).toBe(16);
  });
  it('Lightning Blast (any target) as the only burn is still kept for a creature, opponent at 10', () => {
    let s = atLife(sc({ p1: { library: NO_LANDS }, p2: { hand: ['Lightning Blast'], battlefield: lands(4, 'Mountain'), library: NO_LANDS } }), 10);
    s = run(s, 3);
    expect(lifeOf(s, 'p1')).toBe(10);
    expect(handOf(s, 'p2')).toContain('Lightning Blast');
  });
});
