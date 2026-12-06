/**
 * The computer and planeswalker ultimates that win without combat (CR 104.2a, 104.3e, 606.4):
 *  - Nicol Bolas, Dragon-God's -8 ("Each opponent who doesn't control a legendary creature or planeswalker loses the game") when the opponent controls
 *    none; not when they control a planeswalker;
 *  - Jace, Wielder of Mysteries' -8 ("Draw seven cards. Then if your library has no cards in it, you win the game") when the bot's library has seven or
 *    fewer cards;
 *  - already right, kept as guards: Jace, the Mind Sculptor's -12 against an empty hand, Nicol Bolas, Planeswalker's -9 for exactly lethal, and an
 *    attacker sent at the opponent's planeswalker whose ultimate would beat the bot next turn.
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

const acts = (s: GameState): string[] => logs(s).filter((l) => /activates|attacks with|blocks:|loses|wins/.test(l));
const trim = (s: S, p: string, n: number): S => { const ids = s.zones.library[p]!; for (const id of ids.slice(n)) delete s.objects[id]; s.zones.library[p] = ids.slice(0, n); return s; };

const used = (s: S, re: RegExp): boolean => acts(s).some((l) => re.test(l));

describe('a loyalty ability that wins on the spot', () => {
  it("Nicol Bolas, Dragon-God at 8, Alice controls only Grizzly Bears: the -8, and Alice loses", () => {
    const s = run(sc(library({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: [walker('Nicol Bolas, Dragon-God', 8), ...lands(3)] } })), 2);
    expect(used(s, /activates Nicol Bolas, Dragon-God: -8/)).toBe(true);
    expect(s.result?.winner).toBe('p2');
  }, 60000);
  it("Nicol Bolas, Dragon-God at 8, Alice controls Jace Beleren: no -8 (she has a planeswalker)", () => {
    const s = run(sc(library({ p1: { battlefield: [walker('Jace Beleren', 3)] }, p2: { battlefield: [walker('Nicol Bolas, Dragon-God', 8), ...lands(3)] } })), 2);
    expect(used(s, /Dragon-God: -8/)).toBe(false);
  }, 60000);
  it("Jace, Wielder of Mysteries at 8, the computer's library 5 cards: the -8, and the computer wins", () => {
    const s = run(trim(sc({ p2: { battlefield: [walker('Jace, Wielder of Mysteries', 8), ...lands(3)] } }), 'p2', 5), 2);
    expect(used(s, /activates Jace, Wielder of Mysteries: -8/)).toBe(true);
    expect(s.result?.winner).toBe('p2');
  }, 60000);
  it("Jace, Wielder of Mysteries at 8, the computer's library 20 cards: no win (seven cards leave thirteen)", () => {
    const s = run(sc({ p2: { battlefield: [walker('Jace, Wielder of Mysteries', 8), ...lands(3)] } }), 2);
    expect(s.result).toBeFalsy();
  }, 60000);
  it("Jace, the Mind Sculptor at 12, Alice's hand empty and library 10: the -12, and she loses at her draw", () => {
    const s = run(trim(sc({ p2: { library: lands(10), battlefield: [walker('Jace, the Mind Sculptor', 12), ...lands(3)] } }), 'p1', 10), 3);
    expect(used(s, /Mind Sculptor targeting Alice: -12/)).toBe(true);
    expect(s.result?.winner).toBe('p2');
  }, 60000);
  it("Nicol Bolas, Planeswalker at 9, Alice on 7: the -9 for 7 damage wins", () => {
    const s = run(sc(library({ life: 7, p2: { battlefield: [walker('Nicol Bolas, Planeswalker', 9), ...lands(3)] } })), 2);
    expect(s.result?.winner).toBe('p2');
  }, 60000);
});

describe("the human's planeswalker whose ultimate would beat the computer", () => {
  it("Alice's Nicol Bolas, Dragon-God at 8 (-8 next turn, the computer has no legendary permanent), Alice on 6: the Hill Giant hits Bolas", () => {
    const s = run(sc(library({ life: 6, p1: { battlefield: [walker('Nicol Bolas, Dragon-God', 8)] }, p2: { battlefield: ['Hill Giant', ...lands(3, 'Mountain')] } })), 2);
    expect(acts(s)).toContain('Bob attacks with Hill Giant (attacking Nicol Bolas, Dragon-God).');
  }, 60000);
  it("Alice's Jace, Wielder of Mysteries at 8: the Hill Giant hits Jace", () => {
    const s = run(sc(library({ p1: { battlefield: [walker('Jace, Wielder of Mysteries', 8)] }, p2: { battlefield: ['Hill Giant', ...lands(3, 'Mountain')] } })), 2);
    expect(acts(s)).toContain('Bob attacks with Hill Giant (attacking Jace, Wielder of Mysteries).');
  }, 60000);
});
