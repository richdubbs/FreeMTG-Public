/**
 * The computer's attacks into attack taxes (CR 508.1h, 508.1i-j):
 *  - Propaganda: with more creatures than its mana pays for, it still attacks with the ones it can pay for when that is lethal;
 *  - Norn's Annex ({W/P}): with no white mana it pays 2 life per attacker (CR 107.4f) when the attack is lethal and the life leaves it alive, never for
 *    an attack that is not lethal.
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
function sc(opts: NonNullable<Opts>, aliceLife: number, bobLife = 20): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as string[]) ?? []) names.add(x);
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  s.players[0]!.life = aliceLife;
  s.players[1]!.life = bobLife;
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const winner = (s: GameState): string | undefined => (s.result as { winners?: string[] } | null | undefined)?.winners?.[0];

describe('the computer pays attack taxes for a lethal attack', () => {
  it('Propaganda: six Bears and three Mountains against 2 life: it pays for one attacker and wins', () => {
    let s = sc({ p1: { battlefield: ['Propaganda', ...lands(2, 'Island')] }, p2: { battlefield: [...lands(6, 'Grizzly Bears'), ...lands(3, 'Mountain')] } }, 2);
    s = run(s, 2);
    expect(lifeOf(s, "p1"), JSON.stringify(s.result) + s.log.map((e) => e.text).filter((t) => /attack|Propaganda|Annex/.test(t)).join("\n")).toBeLessThanOrEqual(0);
  });

  it("Norn's Annex: with only red mana it pays 2 life for one attacker and wins", () => {
    let s = sc({ p1: { battlefield: ["Norn's Annex", ...lands(2, 'Plains')] }, p2: { battlefield: [...lands(4, 'Grizzly Bears'), ...lands(3, 'Mountain')], library: lands(10, 'Mountain') } }, 2);
    s = run(s, 2);
    expect(lifeOf(s, "p1"), JSON.stringify(s.result) + s.log.map((e) => e.text).filter((t) => /attack|Propaganda|Annex/.test(t)).join("\n")).toBeLessThanOrEqual(0);
    expect(lifeOf(s, 'p2')).toBe(18);
  });

  it("Norn's Annex: no life is paid for an attack that is not lethal", () => {
    let s = sc({ p1: { battlefield: ["Norn's Annex", ...lands(2, 'Plains')] }, p2: { battlefield: [...lands(2, 'Grizzly Bears'), ...lands(3, 'Mountain')], library: lands(10, 'Mountain') } }, 20);
    s = run(s, 2);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(lifeOf(s, 'p1')).toBe(20);
  });

  it("Norn's Annex: never the life that would leave it at 0", () => {
    let s = sc({ p1: { battlefield: ["Norn's Annex", ...lands(2, 'Plains')] }, p2: { battlefield: [...lands(2, 'Grizzly Bears'), ...lands(3, 'Mountain')], library: lands(10, 'Mountain') } }, 2, 2);
    s = run(s, 2);
    expect(s.result ?? undefined).toBeUndefined();
    expect(lifeOf(s, 'p2')).toBe(2);
    expect(lifeOf(s, 'p1')).toBe(2);
  });

  it("Norn's Annex with Revenge of Ravens: the life its attack triggers take counts too (never to 0 before combat damage)", () => {
    let s = sc({ p1: { battlefield: ["Norn's Annex", 'Revenge of Ravens', ...lands(2, 'Plains')] }, p2: { battlefield: [...lands(2, 'Grizzly Bears'), ...lands(3, 'Mountain')], library: lands(10, 'Mountain') } }, 4, 5);
    s = run(s, 2);
    expect(s.result ?? undefined).toBeUndefined();
    expect(lifeOf(s, 'p2')).toBe(5);
  });

  it("Norn's Annex with Palace Guard (blocks any number): no life is paid for an attack the Guard can stop", () => {
    let s = sc({ p1: { battlefield: ["Norn's Annex", 'Palace Guard', ...lands(2, 'Plains')] }, p2: { battlefield: [...lands(3, 'Grizzly Bears'), ...lands(3, 'Mountain')], library: lands(10, 'Mountain') } }, 4);
    s = run(s, 2);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
});
