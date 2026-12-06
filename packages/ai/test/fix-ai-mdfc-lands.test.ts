/**
 * The computer and modal double-faced cards with a land face (CR 712.12, 305.9):
 *  - with enough lands, the spell face is cast when it is worth casting, instead of the card being played as a land;
 *  - with few lands, the land face is still played;
 *  - a plain land in hand is played before the land face;
 *  - "you may pay 3 life. If you don't, it enters tapped" (CR 614.12a) is paid in its own main phase only when the untapped land lets a card be cast.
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
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const lib = { library: Array(10).fill('Darksteel Colossus') as string[] };
const bob = (s: GameState): string[] => logs(s).filter((t) => /^Bob (casts|plays)/.test(t));
const SMASH = 'Shatterskull Smashing // Shatterskull, the Hammer Pass';

describe('fix-ai-mdfc-lands', () => {
  it('eight Mountains and a Hill Giant to kill: Shatterskull Smashing is cast, not played as a land', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant'], ...lib }, p2: { hand: [SMASH], battlefield: lands(8, 'Mountain'), ...lib } });
    s = run(s, 2);
    expect(bob(s)[0]).toMatch(/^Bob casts Shatterskull Smashing with X = \d+ targeting Hill Giant/);
  });
  it('seven Plains: Emeria\'s Call is cast; four Plains: it is played as the land, tapped (no life paid with nothing to cast)', () => {
    let s = sc({ p1: lib, p2: { hand: ["Emeria's Call // Emeria, Shattered Skyclave"], battlefield: lands(7, 'Plains'), ...lib } });
    s = run(s, 2);
    expect(bob(s)[0]).toBe("Bob casts Emeria's Call.");
    let t = sc({ p1: lib, p2: { hand: ["Emeria's Call // Emeria, Shattered Skyclave"], battlefield: lands(4, 'Plains'), ...lib } });
    t = run(t, 2);
    expect(bob(t)[0]).toBe('Bob plays Emeria, Shattered Skyclave.');
    expect(lifeOf(t, 'p2')).toBe(20);
  });
  it('a Mountain in hand is played before the Hammer Pass, and the Smashing is cast', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant'], ...lib }, p2: { hand: [SMASH, 'Mountain'], battlefield: lands(5, 'Mountain'), ...lib } });
    s = run(s, 2);
    expect(bob(s)[0]).toBe('Bob plays Mountain.');
    expect(bob(s)[1]).toMatch(/^Bob casts Shatterskull Smashing/);
  });
  it('two Mountains: the Hammer Pass is played as a land, and 3 life is paid only when the untapped land lets Hill Giant be cast', () => {
    let s = sc({ p1: lib, p2: { hand: [SMASH], battlefield: lands(2, 'Mountain'), ...lib } });
    s = run(s, 2);
    expect(bob(s)[0]).toBe('Bob plays Shatterskull, the Hammer Pass.');
    expect(lifeOf(s, 'p2')).toBe(20);
    let t = sc({ p1: lib, p2: { hand: [SMASH, 'Hill Giant'], battlefield: lands(3, 'Mountain'), ...lib } });
    t = run(t, 2);
    expect(bob(t).slice(0, 2)).toEqual(['Bob plays Shatterskull, the Hammer Pass.', 'Bob casts Hill Giant.']);
    expect(lifeOf(t, 'p2')).toBe(17);
  });
});
