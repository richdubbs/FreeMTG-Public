/**
 * 8-47: ramp or a threat. A spell that puts a land from the library onto the battlefield (Rampant Growth, Kodama's Reach; CR 701.23a, 305.9) comes
 * before a small creature while the hand holds two or more spells too dear for next turn's mana, and not while the opponent's creatures press the bot.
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number, attack = false): S {
  for (let i = 0; i < 2500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else if (k === 'declareBlockers') s = ans(s, { kind: k, blocks: [] });
    else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: attack && s.turn.number >= 3 ? (s.pending as unknown as { candidates: { id: string }[] }).candidates.map((c) => ({ attacker: c.id, defender: 'p2' })) : [] });
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const bf = (s: GameState, p: string) => Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === p).map((o) => s.defs[o.defId]!.name);
const F = (n: number, name = 'Forest') => Array(n).fill(name) as string[];

const casts = (s: GameState) => s.log.map((e) => e.text).filter((t) => /^Bob casts/.test(t));
const BIG = ['Shivan Dragon', 'Craw Wurm', 'Colossal Dreadmaw'];

describe('ui-audit-8-47 ramp or threat', () => {
  it('three lands, Rampant Growth, Grizzly Bears and three six-drops: Rampant Growth', () => {
    const s = run(sc({ p2: { hand: ['Rampant Growth', 'Grizzly Bears', ...BIG], battlefield: ['Forest', 'Mountain'], library: F(6) } }), 2);
    expect(casts(s)).toEqual(['Bob casts Rampant Growth.']);
    expect(bf(s, 'p2').filter((n) => n === 'Forest' || n === 'Mountain')).toHaveLength(4);
  });
  it("three lands, Kodama's Reach, Centaur Courser and three six-drops: Kodama's Reach", () => {
    const s = run(sc({ p2: { hand: ["Kodama's Reach", 'Centaur Courser', ...BIG], battlefield: ['Forest', 'Mountain'], library: F(6) } }), 2);
    expect(casts(s)).toEqual(["Bob casts Kodama's Reach."]);
  });
  it('four lands, Cultivate, Wood Elves and two six-drops: Wood Elves (itself ramp, with a body)', () => {
    const s = run(sc({ p2: { hand: ['Cultivate', 'Wood Elves', 'Craw Wurm', 'Colossal Dreadmaw'], battlefield: ['Forest', 'Forest', 'Forest'], library: F(6) } }), 2);
    expect(casts(s)[0]).toBe('Bob casts Wood Elves.');
  });
  it('no expensive hand (Bears, Centaur Courser, Hill Giant): the creature, not the ramp', () => {
    const s = run(sc({ p2: { hand: ['Rampant Growth', 'Grizzly Bears', 'Centaur Courser', 'Hill Giant'], battlefield: ['Forest', 'Mountain'], library: F(6) } }), 2);
    expect(casts(s)).toEqual(['Bob casts Centaur Courser.']);
  });
  it('at 3 life facing Hill Giant, with six-drops in hand: Wall of Wood, not Rampant Growth', () => {
    const s = run(sc({ life: 3, p1: { battlefield: ['Hill Giant'] }, p2: { hand: ['Rampant Growth', 'Wall of Wood', ...BIG], battlefield: ['Forest'], library: F(6) } }), 3, true);
    expect(casts(s)).toContain('Bob casts Wall of Wood.');
    expect(s.result ?? null).toBeNull();
  });
  it('at 4 life facing Serra Angel, with six-drops in hand: Doom Blade on the Angel first, then Cultivate', () => {
    const s = run(sc({ life: 4, p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Cultivate', 'Doom Blade', ...BIG], battlefield: ['Forest', 'Forest', 'Swamp'], library: F(6) } }), 3, true);
    expect(casts(s)).toEqual(['Bob casts Doom Blade targeting Serra Angel.', 'Bob casts Cultivate.']);
    expect(s.result ?? null).toBeNull();
  });
});
