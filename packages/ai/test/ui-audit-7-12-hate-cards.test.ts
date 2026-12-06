/**
 * The computer's artifact and enchantment removal and its "name a card" artifacts:
 *  - Pithing Needle and Sorcerous Spyglass name the opponent's card whose activated abilities matter (CR 201.3, 602.5), not merely their most valuable card;
 *  - a mana rock is valued by the mana it adds (Sol Ring, CR 605.1a): Shatter takes it over an Ornithopter;
 *  - an Equipment on a creature is worth what it gives (Loxodon Warhammer, CR 301.5): Disenchant takes it over an Ornithopter;
 *  - Beast Within (CR 111.2) is not spent on a basic land when the opponent gets a 3/3 for it; it still takes a planeswalker or a Serra Angel.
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
const bot1 = (s: S): S => { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); };
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
function equip(s: S, eq: string, owner: 'p1' | 'p2', to: string): void {
  s.objects[find(s, eq, 'battlefield', owner)]!.attachedTo = find(s, to, 'battlefield', owner);
}

describe('ui-audit-7-12-ai-hate-cards', () => {
  it('Pithing Needle names the creature with an activated ability, not the bigger vanilla one', () => {
    const s = run(sc({ p1: { battlefield: ['Prodigal Pyromancer', 'Grizzly Bears', ...L(3, 'Mountain')] }, p2: { hand: ['Pithing Needle'], battlefield: L(2, 'Plains') } }), 2);
    expect(logs(s)).toContain('Pithing Needle enters with Prodigal Pyromancer chosen.');
  });
  it("Sorcerous Spyglass names the opponent's planeswalker", () => {
    const s = run(sc({ p1: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 3 } }, ...L(3, 'Island')] }, p2: { hand: ['Sorcerous Spyglass'], battlefield: L(2, 'Plains') } }), 2);
    expect(logs(s)).toContain('Sorcerous Spyglass enters with Jace Beleren chosen.');
  });
  it('Shatter takes Sol Ring over an Ornithopter', () => {
    const s = run(sc({ p1: { battlefield: ['Sol Ring', 'Ornithopter', ...L(2, 'Plains')] }, p2: { hand: ['Shatter'], battlefield: L(3, 'Mountain') } }), 2);
    expect(logs(s)).toContain('Bob casts Shatter targeting Sol Ring.');
  });
  it('Disenchant takes the Loxodon Warhammer on Serra Angel over an Ornithopter', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel', 'Loxodon Warhammer', 'Ornithopter', ...L(2, 'Plains')] }, p2: { hand: ['Disenchant'], battlefield: L(3, 'Plains') } });
    equip(s, 'Loxodon Warhammer', 'p1', 'Serra Angel');
    s = run(s, 2);
    expect(logs(s)).toContain('Bob casts Disenchant targeting Loxodon Warhammer.');
  });
  it('Beast Within is kept when the only targets are lands', () => {
    const s = run(sc({ p1: { battlefield: L(3, 'Plains') }, p2: { hand: ['Beast Within'], battlefield: L(3, 'Forest') } }), 2);
    expect(logs(s).some((t) => t.startsWith('Bob casts Beast Within'))).toBe(false);
  });
  it("Beast Within still takes the opponent's planeswalker", () => {
    const s = run(sc({ p1: { battlefield: [{ name: 'Liliana of the Veil', counters: { loyalty: 3 } }, ...L(3, 'Swamp')] }, p2: { hand: ['Beast Within'], battlefield: L(3, 'Forest') } }), 2);
    expect(logs(s)).toContain('Bob casts Beast Within targeting Liliana of the Veil.');
  });
  it('Naturalize is kept when only its own Sol Ring could be hit', () => {
    const s = run(sc({ p1: { battlefield: L(2, 'Plains') }, p2: { hand: ['Naturalize'], battlefield: ['Sol Ring', ...L(3, 'Forest')] } }), 2);
    expect(logs(s).some((t) => t.startsWith('Bob casts Naturalize'))).toBe(false);
  });
});
