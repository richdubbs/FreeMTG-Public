/**
 * The computer with a wide board of tokens and "Sacrifice any number of creatures. You gain 3 life for each creature sacrificed this way." (Plunge into
 * Darkness): it does not throw its whole board away for life it does not need.
 * Skullclamp with a thin library: it does not equip its 1/1 tokens and draw itself out.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, findAll, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
const SOLDIER = compileCard({ name: 'Soldier', layout: 'token', mana_cost: '', cmc: 0, type_line: 'Token Creature — Soldier', oracle_text: '', power: '1', toughness: '1', colors: ['W'], color_identity: ['W'], keywords: [] } as never);

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  names.delete('Soldier');
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, SOLDIER, ...(opts.defs ?? [])] });
  for (const o of Object.values(s.objects)) if (o.defId === SOLDIER.id) (o as { kind: string }).kind = 'token';
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S {
  const v = viewFor(s, 'p2');
  const a = chooseAction(v, v.pending!, 'seed');
  if (process.env.DBG) console.log('Q', v.pending!.kind, 'A', JSON.stringify(a).slice(0, 300));
  return step(s, a);
}
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Plains'): string[] => Array(n).fill(name) as string[];
const soldiers = (n: number): string[] => Array(n).fill('Soldier') as string[];
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;


describe('the computer and "sacrifice any number of creatures" (Plunge into Darkness)', () => {
  it('at 80 life with ten tokens it does not sacrifice its board for life it does not need', () => {
    let s = sc({ p1: { battlefield: ['Plains'] }, p2: { battlefield: ['Swamp', 'Swamp', 'Swamp', ...Array(10).fill('Soldier')], hand: ['Plunge into Darkness'] } });
    s.players[1]!.life = 80;
    s = run(s, 2);
    const soldiers = s.zones.battlefield.filter((id) => s.objects[id]!.defId === SOLDIER.id && s.objects[id]!.controller === 'p2');
    if (process.env.DBG) console.log(s.log.filter((l) => /Plunge|sacrifices|gains/.test(l.text)).map((l) => l.text));
    expect(soldiers).toHaveLength(10);
  });
});

describe('the computer and Skullclamp with a thin library (CR 121.4, 704.5b)', () => {
  const clampGame = (library: number): S => {
    const s = sc({ p1: { battlefield: ['Plains'] }, p2: { battlefield: ['Plains', 'Plains', 'Skullclamp', 'Soldier', 'Soldier'] } });
    s.zones.library.p2 = s.zones.library.p2!.slice(0, library + 1); // one more for the draw step
    expect(s.zones.library.p2).toHaveLength(library + 1);
    return run(s, 2);
  };
  const equips = (s: S) => s.log.filter((l) => /activates Skullclamp/.test(l.text)).length;
  it('three cards left: no equip onto a 1/1 that would die and draw two', () => {
    const s = clampGame(3);
    expect(equips(s)).toBe(0);
    expect(s.result?.winner ?? null).not.toBe('p1');
  });
  it('a full library: it still uses Skullclamp on its 1/1s', () => {
    expect(equips(clampGame(15))).toBeGreaterThan(0);
  });
});
