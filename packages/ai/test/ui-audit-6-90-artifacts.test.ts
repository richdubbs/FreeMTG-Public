/**
 * The computer's artifact tokens (CR 111.10): a Clue is cracked with mana that would go unused at the end of the opponent's turn (CR 111.10f), a Food is
 * eaten there once life runs low (CR 111.10b), a Map explores before the attack when it costs no play (CR 111.10p, 701.44a), a Blood token rummages a
 * spare land (CR 111.10o); Treasure is kept while lands pay (CR 111.10a) and counts for affinity (CR 702.41a).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const CARDS = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKEN_LINES = readFileSync('.cache/scryfall/tokens.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKENS = new Set(['Treasure', 'Clue', 'Food', 'Blood', 'Map']);
const indexCard = (name: string): CardDef =>
  compileCard(JSON.parse((TOKENS.has(name) ? TOKEN_LINES : CARDS).find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** p2 (Bob) is the computer, with the computer's stops; tokens from the token index (made tokens), other cards from the fixture or the card index. */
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
/** Alice passes, blocks nothing and attacks with `attacker` when given; the computer decides; until turn `turn` ends. */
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
const logged = (s: GameState, re: RegExp): { turn: number; text: string }[] => s.log.filter((e) => re.test(e.text)).map((e) => ({ turn: (e as { turn?: number }).turn ?? -1, text: e.text }));

describe('ui-audit 6-90: the computer\'s artifact tokens', () => {
  it('a Clue is cracked at the end of the opponent\'s turn with mana to spare', () => {
    const s = run(sc({ p2: { battlefield: ['Clue', ...lands(4, 'Island')] } }), 1);
    expect(bobHas(s, 'Clue')).toBe(0);
    expect(logged(s, /^Bob activates Clue/).length).toBe(1);
  });
  it('a Clue cracked at the end of the opponent\'s turn still leaves Hill Giant cast on the computer\'s turn', () => {
    const s = run(sc({ p2: { hand: ['Hill Giant'], battlefield: ['Clue', ...lands(4, 'Mountain')] } }), 2);
    expect(bobHas(s, 'Hill Giant')).toBe(1);
    expect(logged(s, /^Bob activates Clue/).map((e) => e.turn)).toEqual([1]);
  });
  it('a Food is eaten at the end of the opponent\'s turn at 2 life', () => {
    const s = run(sc({ life: 4, p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Food', ...lands(3, 'Forest')] } }), 1, 'Grizzly Bears');
    expect(bobHas(s, 'Food')).toBe(0);
    expect(s.players[1]!.life).toBe(5);
  });
  it('a Food is kept at 20 life', () => {
    const s = run(sc({ p2: { battlefield: ['Food', ...lands(3, 'Forest')] } }), 3);
    expect(bobHas(s, 'Food')).toBe(1);
  });
  it('a Map explores with Grizzly Bears before the attack', () => {
    const s = run(sc({ p2: { battlefield: ['Map', 'Grizzly Bears', ...lands(3, 'Forest')] } }), 2);
    expect(bobHas(s, 'Map')).toBe(0);
    const used = s.log.findIndex((e) => /^Bob activates Map targeting Grizzly Bears/.test(e.text));
    const attack = s.log.findIndex((e) => /^Bob attacks (?:\w+ )?with Grizzly Bears/.test(e.text));
    expect(used).toBeGreaterThanOrEqual(0);
    expect(used).toBeLessThan(attack);
  });
  it('a Map is kept when its mana would stop Hill Giant', () => {
    const s = run(sc({ p2: { hand: ['Hill Giant'], battlefield: ['Map', 'Grizzly Bears', ...lands(3, 'Mountain')] } }), 2);
    expect(bobHas(s, 'Hill Giant')).toBe(1);
    expect(bobHas(s, 'Map')).toBe(1);
  });
  it('a Blood token rummages a spare land with five lands out', () => {
    const s = run(sc({ p2: { hand: ['Forest', 'Forest', 'Forest'], battlefield: ['Blood', ...lands(4, 'Forest')] } }), 3);
    expect(bobHas(s, 'Blood')).toBe(0);
    expect(logged(s, /^Bob discards Forest \(cost of Blood/).length).toBe(1);
  });
  it('a Blood token is kept with three lands out', () => {
    const s = run(sc({ p2: { hand: ['Forest', 'Grizzly Bears'], battlefield: ['Blood', ...lands(2, 'Forest')] } }), 1);
    expect(bobHas(s, 'Blood')).toBe(1);
  });
  it('a Treasure is kept when lands pay for Grizzly Bears', () => {
    const s = run(sc({ p2: { hand: ['Grizzly Bears'], battlefield: ['Treasure', ...lands(2, 'Forest')] } }), 3);
    expect(bobHas(s, 'Grizzly Bears')).toBe(1);
    expect(bobHas(s, 'Treasure')).toBe(1);
  });
  it('four Treasures pay two Frogmites by affinity and all four are kept', () => {
    const s = run(sc({ p2: { hand: ['Frogmite', 'Frogmite'], battlefield: lands(4, 'Treasure') } }), 2);
    expect(bobHas(s, 'Frogmite')).toBe(2);
    expect(bobHas(s, 'Treasure')).toBe(4);
  });
});
