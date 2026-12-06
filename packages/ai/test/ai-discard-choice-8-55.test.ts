/**
 * The computer's own land to sacrifice when an effect makes it choose one (Smallpox, Pox; CR 701.21a): it keeps the lands of the colors its hand needs and
 * gives up one of a color it has to spare or that nothing in its hand uses. Its discard and creature choices to the same spells are checked alongside.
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

type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const decide = (s: S, p: 'p1' | 'p2'): S => { const v = viewFor(s, p); return step(s, chooseAction(v, v.pending!, 'seed')); };
/** Alice passes priority and lets the computer's logic answer her other choices; the computer plays Bob; until `until` holds. */
function run(s: S, until: (s: S) => boolean): S {
  for (let i = 0; i < 500 && !s.result && s.turn.number <= 1 && !until(s); i++) {
    s = s.pending.player === 'p2' || s.pending.kind !== 'priority' ? decide(s, s.pending.player as 'p1' | 'p2') : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
function cast(s: S, name: string): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending.player === 'p1' && s.pending.kind === 'payCost') s = step(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } });
  return s;
}
const gy = (s: GameState, p: 'p1' | 'p2'): string[] => s.zones.graveyard[p]!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];

describe('ai-discard-choice-8-55', () => {
  it('Smallpox: with a Mountain and an Island and only red cards in hand, the computer sacrifices the Island', () => {
    // a red sorcery, not Lightning Bolt: an instant it would discard is cast in response instead, which changes the hand this is about
    let s = sc({ p1: { hand: ['Smallpox'], battlefield: lands(3, 'Swamp') }, p2: { hand: ['Mountain', 'Lava Spike', 'Shivan Dragon'], battlefield: ['Mountain', 'Island', 'Grizzly Bears'] } });
    s = run(cast(s, 'Smallpox'), (x) => x.zones.graveyard.p2!.length >= 3);
    expect(gy(s, 'p2')).toContain('Island');
    expect(gy(s, 'p2')).not.toContain('Mountain'); // the Mountain in hand is kept too: two lands is short
  });
  it('Smallpox: holding Counterspell, the computer keeps its two Islands and sacrifices a spare Mountain, and its worst creature', () => {
    let s = sc({ p1: { hand: ['Smallpox'], battlefield: lands(3, 'Swamp') }, p2: { hand: ['Mountain', 'Lightning Bolt', 'Counterspell', 'Shivan Dragon'], battlefield: [...lands(4, 'Mountain'), 'Island', 'Island', 'Llanowar Elves', 'Serra Angel'] } });
    s = run(cast(s, 'Smallpox'), (x) => x.zones.graveyard.p2!.length >= 3);
    expect(gy(s, 'p2')).toEqual(['Mountain', 'Llanowar Elves', 'Mountain']);
  });
  it('Pox: with only red cards in hand, the computer sacrifices its Island and a Mountain, its Llanowar Elves, and discards lands while flooded', () => {
    let s = sc({ p1: { hand: ['Pox'], battlefield: lands(3, 'Swamp') }, p2: { hand: ['Mountain', 'Mountain', 'Lightning Bolt', 'Shivan Dragon', 'Hill Giant', 'Fireball'], battlefield: [...lands(5, 'Mountain'), 'Island', 'Llanowar Elves', 'Serra Angel', 'Grizzly Bears'] } });
    s = run(cast(s, 'Pox'), (x) => x.zones.graveyard.p2!.length >= 5);
    expect(gy(s, 'p2')).toEqual(['Mountain', 'Mountain', 'Llanowar Elves', 'Island', 'Mountain']);
    expect(s.log.map((e) => e.text)).toContain('Bob discards Mountain, Mountain.'); // the discarded cards are named for Alice
  });
});
