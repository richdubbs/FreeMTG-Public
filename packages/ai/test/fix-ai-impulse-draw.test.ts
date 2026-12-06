/**
 * The computer and impulse draw ("exile the top cards of your library, you may play them", CR 611.2a, 305.2):
 *  - with a land in hand and Act on Impulse to cast, the land waits until after the spell, so an exiled land can use the land drop (and pay for an
 *    exiled spell); the land in hand is kept;
 *  - an exiled land is played before a land from the hand, which doesn't run out (Light Up the Stage);
 *  - Jeska's Will's mana mode is chosen only when the mana pays for a card in hand that its lands can't; otherwise the exile mode;
 *  - Outpost Siege's upkeep card is played that turn.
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
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function run(s: S, turn: number): S {
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Mountain'): string[] => Array(n).fill(name) as string[];
const has = (s: GameState, re: RegExp): boolean => logs(s).some((t) => re.test(t));
const zone = (s: GameState, name: string, owner: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === owner)?.zone;

describe('fix-ai-impulse-draw', () => {
  it('Act on Impulse with a land in hand: the land waits, the exiled Mountain uses the land drop and pays for the exiled Shock', () => {
    const s = run(sc({ p2: { hand: ['Act on Impulse', 'Island'], library: ['Grizzly Bears', 'Mountain', 'Hill Giant', 'Shock', 'Island'], battlefield: lands(3) } }), 2);
    const t = logs(s);
    expect(t.findIndex((x) => /Bob casts Act on Impulse/.test(x))).toBeGreaterThan(-1);
    expect(has(s, /Bob plays Mountain from exile/)).toBe(true);
    expect(has(s, /Bob casts Shock from exile/)).toBe(true);
    expect(s.zones.hand.p2!.some((id) => s.defs[s.objects[id]!.defId]?.name === 'Island')).toBe(true);
  });
  it('Light Up the Stage: the exiled Mountain is played before the Island in hand, and the exiled Hill Giant is cast on the next turn', () => {
    const s = run(sc({ p2: { hand: ['Light Up the Stage'], library: ['Island', 'Mountain', 'Hill Giant', 'Island', 'Island'], battlefield: lands(3) } }), 4);
    expect(has(s, /Bob plays Mountain from exile/)).toBe(true);
    expect(has(s, /Bob casts Hill Giant from exile/)).toBe(true);
    expect(has(s, /can no longer play/)).toBe(false);
  });
  it("Jeska's Will with nothing to spend red mana on: exiles three cards to play rather than adding mana that would go unused", () => {
    const s = run(sc({ p1: { hand: ['Island', 'Island', 'Island'] }, p2: { hand: ["Jeska's Will"], library: ['Island', 'Grizzly Bears', 'Shock', 'Mountain', 'Island'], battlefield: [...lands(3), 'Forest'] } }), 2);
    expect(has(s, /Bob casts Jeska's Will \(mode: Exile the top three cards/)).toBe(true);
    expect(has(s, /Bob plays Mountain from exile/)).toBe(true);
    expect(has(s, /unspent mana empties/)).toBe(false);
  });
  it("Jeska's Will with a big spell in hand the red mana pays for: adds the mana", () => {
    const s = run(sc({ p1: { hand: lands(5, 'Island') }, p2: { hand: ["Jeska's Will", 'Shivan Dragon'], library: ['Island', 'Island', 'Island'], battlefield: lands(4) } }), 2);
    expect(has(s, /Bob casts Jeska's Will \(mode: Add/)).toBe(true);
    expect(has(s, /Bob casts Shivan Dragon/)).toBe(true);
  });
  it('Outpost Siege (Khans): the land exiled in the upkeep is played that turn', () => {
    const s = run(sc({ p2: { hand: ['Outpost Siege', 'Mountain'], library: ['Island', 'Mountain', 'Grizzly Bears', 'Island', 'Island'], battlefield: [...lands(3), 'Forest'] } }), 4);
    expect(has(s, /Bob plays Mountain from exile/)).toBe(true);
  });
});
