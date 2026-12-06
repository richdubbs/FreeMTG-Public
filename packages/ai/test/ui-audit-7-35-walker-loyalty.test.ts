/**
 * The computer choosing its planeswalker's loyalty ability:
 *  - "target player mills twenty cards" (Jace Beleren's -10) when that is at least the opponent's whole library: they lose at their next draw
 *    (CR 121.4, 704.5b); not when their library is bigger;
 *  - a minus that leaves the planeswalker to die to the opponent's next attack is not used when its plus keeps it out of reach (CR 306.8, 704.5i):
 *    Jace Beleren at 3 facing a Grizzly Bears uses the +2, not the -1; a minus that makes a blocker (Garruk Wildspeaker's Beast) is still used.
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
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const walker = (name: string, loyalty: number): { name: string; counters: Record<string, number> } => ({ name, counters: { loyalty } });
const library = (o: NonNullable<Opts>): NonNullable<Opts> => ({ ...o, p1: { library: lands(10, 'Plains'), ...o.p1 }, p2: { library: lands(10, 'Island'), ...o.p2 } });
/** Alice's library cut to `n` cards (the scenario adds 20 lands to every library). */
const trim = (s: S, p: string, n: number): S => { const ids = s.zones.library[p]!; for (const id of ids.slice(n)) delete s.objects[id]; s.zones.library[p] = ids.slice(0, n); return s; };
const activated = (s: GameState, re: RegExp): boolean => logs(s).some((l) => re.test(l));

describe("emptying the opponent's library", () => {
  it("Jace Beleren at 10, Alice's library smaller than 20 cards: the -10 at Alice, and she loses at her next draw", () => {
    const s = run(trim(sc({ p2: { library: lands(10), battlefield: [walker('Jace Beleren', 10), ...lands(3)] } }), 'p1', 15), 3);
    expect(activated(s, /activates Jace Beleren targeting Alice: -10/)).toBe(true);
    expect(s.result?.winner).toBe('p2');
  }, 60000);
  it("Jace Beleren at 10, Alice's library 35 cards: no -10", () => {
    const s = run(sc({ p1: { library: lands(15, 'Plains') }, p2: { library: lands(10), battlefield: [walker('Jace Beleren', 10), ...lands(3)] } }), 2);
    expect(activated(s, /-10/)).toBe(false);
  }, 60000);
});

describe('keeping the planeswalker out of reach of the attack it faces', () => {
  it('Jace Beleren at 3, Alice has a Grizzly Bears: the +2 (Jace at 5), not the -1 that leaves him at 2 for the Bears', () => {
    const s = run(sc(library({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: [walker('Jace Beleren', 3), ...lands(3)] } })), 2);
    expect(activated(s, /activates Jace Beleren: \+2/)).toBe(true);
    expect(activated(s, /-1:/)).toBe(false);
  }, 60000);
  it('Garruk Wildspeaker at 3, Alice has a Hill Giant: the -1 Beast is still made (it can block the Giant)', () => {
    const s = run(sc(library({ p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: [walker('Garruk Wildspeaker', 3), ...lands(3, 'Forest')] } })), 2);
    expect(activated(s, /activates Garruk Wildspeaker: -1/)).toBe(true);
  }, 60000);
});
