/**
 * The computer with creature-type decks (play-test 10-75). "Whenever you cast a Merfolk spell, you may tap or untap target permanent" (Merrow Reejerey;
 * CR 701.26a): a tapped permanent can only be untapped, so the opponent's tapped land is no target; the bot's own tapped Island is, and is mana again.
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
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(typeof x === "string" ? x : x.name);
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const before = (s: GameState, a: RegExp, b: RegExp): boolean => { const l = logs(s); const i = l.findIndex((x) => a.test(x)); const j = l.findIndex((x) => b.test(x)); return i >= 0 && j >= 0 && i < j; };
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];

describe('10-75: the computer with creature-type decks', () => {
  it('Merrow Reejerey untaps its own Island for each Merfolk cast, so a third Merfolk is cast the same turn', () => {
    let s = sc({ p1: { battlefield: ['Island', 'Island', 'Plains'] }, p2: { hand: ['Master of the Pearl Trident', 'Silvergill Adept', 'Coral Merfolk'], battlefield: ['Merrow Reejerey', ...lands(4, 'Island')], library: ['Island', 'Island'] } });
    s = run(s, 2);
    expect(before(s, /Bob casts Master of the Pearl Trident/, /Bob attacks/)).toBe(true);
    expect(logs(s).some((x) => /Bob chooses to: untap Island/.test(x))).toBe(true);
    expect(logs(s).some((x) => /Bob casts Coral Merfolk/.test(x))).toBe(true);
  });
  it("Merrow Reejerey's trigger does not target the opponent's tapped Island", () => {
    let s = sc({ p1: { hand: ['Counterspell', 'Wall of Omens', 'Island', 'Plains', 'Day of Judgment'], graveyard: ['Counterspell'], battlefield: [{ name: 'Island', tapped: true }, 'Island', { name: 'Plains', tapped: true }] }, p2: { hand: ['Master of the Pearl Trident', 'Silvergill Adept', 'Coral Merfolk', 'Counterspell', 'Island'], battlefield: ['Merrow Reejerey', ...lands(3, 'Island')], library: ['Island', 'Island'] } });
    s = run(s, 2);
    expect(logs(s).some((x) => /Reejerey triggers targeting Island \(Alice's, #1\)/.test(x))).toBe(false);
    expect(logs(s).some((x) => /chooses not to: untap/.test(x))).toBe(false);
  });
  it('Krenko, Mob Boss stays home and makes its Goblin tokens rather than attacking for less', () => {
    let s = sc({ p1: { battlefield: ['Prodigal Pyromancer', 'Island', 'Island', 'Mountain'], hand: ['Island', 'Island'] }, p2: { hand: [], battlefield: ['Krenko, Mob Boss', 'Goblin Piker', 'Raging Goblin', ...lands(5, 'Mountain')], library: ['Mountain', 'Mountain', 'Mountain'] } });
    s = run(s, 3);
    expect(logs(s).some((x) => /Bob attacks with .*Krenko/.test(x))).toBe(false);
    expect(logs(s).some((x) => /Bob creates 3 Goblin tokens/.test(x))).toBe(true);
  });
  it('Krenko still attacks when the attack wins', () => {
    let s = sc({ life: 4, p1: { battlefield: ['Island', 'Island', 'Mountain'], hand: ['Island'] }, p2: { hand: [], battlefield: ['Krenko, Mob Boss', 'Raging Goblin', ...lands(5, 'Mountain')], library: ['Mountain', 'Mountain'] } });
    s = run(s, 2);
    expect(s.result?.winner ?? (s.result as { winners?: string[] } | undefined)?.winners?.[0]).toBe('p2');
  });
  it("Thalia's Lieutenant is cast before the attack: its counters and Champion of the Parish's go on the attackers first", () => {
    let s = sc({ p1: { battlefield: ['Island', 'Island', 'Mountain'], hand: ['Island'] }, p2: { hand: ["Thalia's Lieutenant"], battlefield: ['Champion of the Parish', 'Elite Vanguard', ...lands(2, 'Plains')], library: ['Plains', 'Plains'] } });
    s = run(s, 2);
    expect(before(s, /Bob casts Thalia's Lieutenant/, /Bob attacks/)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(14);
  });
  it('another Human (Precinct Captain) is cast before Champion of the Parish attacks', () => {
    let s = sc({ p1: { battlefield: ['Island', 'Island', 'Mountain'], hand: ['Island'] }, p2: { hand: ['Precinct Captain'], battlefield: ['Champion of the Parish', ...lands(2, 'Plains')], library: ['Plains', 'Plains'] } });
    s = run(s, 2);
    expect(before(s, /Bob casts Precinct Captain/, /Bob attacks/)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(18);
  });
  it('a creature that is not a Human (Savannah Lions) still waits for after combat beside Champion of the Parish', () => {
    let s = sc({ p1: { battlefield: ['Island', 'Island', 'Mountain'], hand: ['Island'] }, p2: { hand: ['Savannah Lions'], battlefield: ['Champion of the Parish', ...lands(2, 'Plains')], library: ['Plains', 'Plains'] } });
    s = run(s, 2);
    expect(before(s, /Bob attacks/, /Bob casts Savannah Lions/)).toBe(true);
  });
});
