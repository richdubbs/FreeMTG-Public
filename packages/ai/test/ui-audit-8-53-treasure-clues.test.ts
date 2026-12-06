/**
 * The computer's Treasure, Gold, Powerstone, Clue and Food tokens (CR 111.10): a Treasure or Gold token is sacrificed for mana only when that buys a
 * spell the lands can't, and is never spent to crack a Clue or eat a Food with "spare" mana; a Food is still eaten to survive an attack.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const CARDS = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKEN_LINES = readFileSync('.cache/scryfall/tokens.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKENS = new Set(['Treasure', 'Clue', 'Food', 'Blood', 'Map', 'Gold', 'Powerstone']);
const indexCard = (name: string): CardDef =>
  compileCard(JSON.parse((TOKENS.has(name) ? TOKEN_LINES : CARDS).find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n) && !TOKENS.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n) || TOKENS.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  for (const o of Object.values(s.objects)) if (TOKENS.has(o.defId)) o.kind = 'token';
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number, attacker?: string): S {
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    if (k === 'declareBlockers') s = ans(s, { kind: k, blocks: [] });
    else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: attacker ? [{ attacker: find(s, attacker, 'battlefield', 'p1'), defender: 'p2' }] : [] });
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const bobHas = (s: GameState, name: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && s.objects[id]!.defId === name).length;
const logged = (s: GameState, re: RegExp): number[] => s.log.filter((e) => re.test(e.text)).map((e) => (e as { turn?: number }).turn ?? -1);

describe('ui-audit 8-53: the computer keeps its Treasures for spells', () => {
  it('a Treasure is not sacrificed to crack a Clue; the Clue waits for two lands', () => {
    const s1 = run(sc({ p2: { battlefield: ['Clue', 'Treasure', 'Island'] } }), 1);
    expect(bobHas(s1, 'Treasure')).toBe(1);
    expect(bobHas(s1, 'Clue')).toBe(1);
    const s3 = run(s1, 3);
    expect(bobHas(s3, 'Treasure')).toBe(1);
    expect(logged(s3, /^Bob activates Clue/)).toEqual([3]);
  });
  it('a Treasure is not sacrificed to eat a Food at the end of the turn; the Food still saves the computer from the next attack', () => {
    const s1 = run(sc({ life: 4, p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Food', 'Treasure', 'Forest'] } }), 1, 'Grizzly Bears');
    expect(bobHas(s1, 'Treasure')).toBe(1);
    expect(bobHas(s1, 'Food')).toBe(1);
    const s3 = run(s1, 3, 'Grizzly Bears');
    expect(s3.players[1]!.life).toBe(3);
    expect(bobHas(s3, 'Food')).toBe(0);
  });
  it('a Treasure pays for Rumbling Baloth when the lands are one short', () => {
    const s = run(sc({ p2: { hand: ['Rumbling Baloth'], battlefield: ['Treasure', 'Forest', 'Forest'] } }), 2);
    expect(bobHas(s, 'Rumbling Baloth')).toBe(1);
    expect(bobHas(s, 'Treasure')).toBe(0);
  });
  it('Treasure and Gold are kept when the lands pay', () => {
    const t = run(sc({ p2: { hand: ['Rumbling Baloth'], battlefield: ['Treasure', 'Forest', 'Forest', 'Forest'] } }), 2);
    expect(bobHas(t, 'Rumbling Baloth')).toBe(1);
    expect(bobHas(t, 'Treasure')).toBe(1);
    const g = run(sc({ p2: { hand: ['Grizzly Bears'], battlefield: ['Gold', 'Forest', 'Forest', 'Forest'] } }), 2);
    expect(bobHas(g, 'Grizzly Bears')).toBe(1);
    expect(bobHas(g, 'Gold')).toBe(1);
  });
  it('three Treasures with nothing to cast are kept for three turns', () => {
    const s = run(sc({ p2: { battlefield: ['Treasure', 'Treasure', 'Treasure', 'Forest', 'Forest', 'Forest'] } }), 3);
    expect(bobHas(s, 'Treasure')).toBe(3);
  });
  it('a Powerstone\'s mana pays for Millstone', () => {
    const s = run(sc({ p2: { hand: ['Millstone'], battlefield: ['Powerstone', 'Island'] } }), 2);
    expect(bobHas(s, 'Millstone')).toBe(1);
    expect(logged(s, /^Bob (?:taps Powerstone|pays .* by tapping .*Powerstone)/)).toEqual([2]);
  });
});
