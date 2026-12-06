/**
 * The computer playing wide with tokens:
 *  - blocks (CR 509.1): ten attacking 2/2 tokens against its ten 2/2 tokens with vigilance (Intangible Virtue) are traded, not let through to 2 life;
 *  - a boost to its team until end of turn (CR 611.2a; Overrun, Triumph of the Hordes) is cast before combat only when a creature would attack with it;
 *  - tokens before the anthem, Overrun for the win, no 1/1 attacks into a 2/2, tokens sacrificed before real creatures, quick decisions with 30 tokens.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, findAll, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';
import { aiAgent, playGame } from './harness';
import { TEST_STOPS } from './decks';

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

describe('ui-6-13 go wide', () => {
  it('tokens first: Raise the Alarm at the end of the opponent turn, then Intangible Virtue, then the attack', () => {
    let s = sc({ p2: { hand: ['Raise the Alarm', 'Intangible Virtue'], battlefield: lands(2) } });
    s = run(s, 2);
    const L = logs(s).filter((t) => /Bob (casts|attacks)/.test(t));
    expect(L[0]).toBe('Bob casts Raise the Alarm.');
    expect(L[1]).toBe('Bob casts Intangible Virtue.');
    expect(lifeOf(s, 'p1')).toBe(16);
  });

  it('Overrun with four 1/1 tokens against two 2/2 blockers at 12 life: cast before combat, attack with all, win', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { hand: ['Overrun'], battlefield: [...lands(5, 'Forest'), ...soldiers(4)] } });
    s.players[0]!.life = 12;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });

  it('Overrun is not cast while every token is summoning sick', () => {
    let s = sc({ p2: { hand: ['Overrun'], battlefield: [...lands(5, 'Forest'), ...soldiers(4).map((name) => ({ name, since: 2 }))] } });
    s = run(s, 2);
    expect(zone(s, 'Overrun')).toBe('hand');
  });

  it('Triumph of the Hordes is not cast when no creature would then attack (bears into a 3/2 under Glorious Anthem)', () => {
    let s = sc({ p1: { battlefield: ['Elite Vanguard', 'Glorious Anthem', ...lands(4)] }, p2: { hand: ['Triumph of the Hordes', 'Llanowar Elves'], battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Llanowar Elves', 'Forest', 'Forest', 'Mountain', 'Mountain'] } });
    s = run(s, 2);
    const cast = logs(s).some((t) => t === 'Bob casts Triumph of the Hordes.');
    const attacked = logs(s).some((t) => /^Bob attacks/.test(t));
    expect(cast && !attacked).toBe(false);
    expect(zone(s, 'Triumph of the Hordes')).toBe('hand');
  });

  it('1/1 tokens do not attack into an untapped 2/2', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: [...lands(2), ...soldiers(3)] } });
    s = run(s, 2);
    expect(findAll(s, 'Soldier', 'battlefield')).toHaveLength(3);
    expect(lifeOf(s, 'p1')).toBe(20);
  });

  it('ten 2/2 tokens attack its ten 2/2 vigilance tokens at 20 life: it trades them all instead of falling to 2', () => {
    let s = sc({ p1: { battlefield: [...soldiers(10), 'Glorious Anthem'] }, p2: { battlefield: [...soldiers(10), 'Intangible Virtue'] } });
    for (let i = 0; i < 50 && s.pending.kind !== 'declareAttackers'; i++) s = s.pending.player === 'p2' ? bot1(s) : pass1(s);
    s = ans(s, { kind: 'declareAttackers', attacks: findAll(s, 'Soldier', 'battlefield', 'p1').map((id) => ({ attacker: id, defender: 'p2' })) });
    s = run(s, 1);
    expect(lifeOf(s, 'p2')).toBeGreaterThan(8);
  });

  it('five such attackers (10 damage at 20 life) are still let through, no trades', () => {
    let s = sc({ p1: { battlefield: [...soldiers(5), 'Glorious Anthem'] }, p2: { battlefield: [...soldiers(5), 'Intangible Virtue'] } });
    for (let i = 0; i < 50 && s.pending.kind !== 'declareAttackers'; i++) s = s.pending.player === 'p2' ? bot1(s) : pass1(s);
    s = ans(s, { kind: 'declareAttackers', attacks: findAll(s, 'Soldier', 'battlefield', 'p1').map((id) => ({ attacker: id, defender: 'p2' })) });
    s = run(s, 1);
    expect(lifeOf(s, 'p2')).toBe(10);
    expect(findAll(s, 'Soldier', 'battlefield', 'p2')).toHaveLength(5);
  });

  it('Diabolic Edict: a token goes, not Serra Angel', () => {
    let s = sc({ p1: { hand: ['Diabolic Edict'], battlefield: lands(2, 'Swamp') }, p2: { battlefield: ['Serra Angel', ...soldiers(2)] } });
    s = step(s, { type: 'cast', player: 'p1', card: find(s, 'Diabolic Edict', 'hand', 'p1') });
    for (let i = 0; i < 20 && s.pending.player === 'p1' && s.pending.kind !== 'priority'; i++) {
      const k = s.pending.kind;
      s = ans(s, k === 'chooseTargets' ? { kind: k, targets: [{ kind: 'player', id: 'p2' }] } : { kind: 'payCost', auto: true });
    }
    s = run(s, 1, (x) => zone(x, 'Diabolic Edict') === 'graveyard');
    expect(zone(s, 'Serra Angel')).toBe('battlefield');
    expect(findAll(s, 'Soldier', 'battlefield')).toHaveLength(1);
  });

  it('Bone Splinters and Goblin Bombardment are paid with tokens, not the bears or the angel', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Bone Splinters'], battlefield: ['Swamp', 'Grizzly Bears', ...soldiers(2)] } });
    s = run(s, 2);
    expect(zone(s, 'Serra Angel')).toBe('graveyard');
    expect(zone(s, 'Grizzly Bears')).toBe('battlefield');
    let b = sc({ p2: { battlefield: ['Goblin Bombardment', 'Serra Angel', ...soldiers(2)] } });
    b.players[0]!.life = 2;
    b = run(b, 2);
    expect(b.result?.winner).toBe('p2');
    expect(zone(b, 'Serra Angel')).toBe('battlefield');
  });

  it('thirty tokens a side: every decision is quick', () => {
    let s = sc({ p1: { battlefield: [...soldiers(30), 'Glorious Anthem'] }, p2: { hand: ['Overrun', 'Raise the Alarm'], battlefield: [...soldiers(30), 'Intangible Virtue', ...lands(5, 'Forest')] } });
    const times: number[] = [];
    const timed = (x: S): S => { const v = viewFor(x, 'p2'); const t0 = performance.now(); const a = chooseAction(v, v.pending!, 'seed'); times.push(performance.now() - t0); return step(x, a); };
    for (let i = 0; i < 50 && s.pending.kind !== 'declareAttackers'; i++) s = s.pending.player === 'p2' ? timed(s) : pass1(s);
    s = ans(s, { kind: 'declareAttackers', attacks: findAll(s, 'Soldier', 'battlefield', 'p1').map((id) => ({ attacker: id, defender: 'p2' })) });
    for (let i = 0; i < 3000 && !s.result && s.turn.number <= 2; i++) {
      const k = s.pending.kind;
      s = s.pending.player === 'p2' ? timed(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
    }
    expect(times.length).toBeGreaterThan(2);
    expect(Math.max(...times)).toBeLessThan(2000);
  });

  const W_TOKENS: [string, number][] = [['Plains', 17], ['Raise the Alarm', 4], ['Spectral Procession', 4], ['Intangible Virtue', 4], ['Glorious Anthem', 3], ['Goblin Bombardment', 2], ['Elite Vanguard', 4], ['Serra Angel', 2]];
  const RG_TOKENS: [string, number][] = [['Mountain', 8], ['Forest', 9], ['Dragon Fodder', 4], ["Krenko's Command", 4], ['Overrun', 3], ['Triumph of the Hordes', 2], ['Grizzly Bears', 4], ['Llanowar Elves', 4], ['Lightning Bolt', 2]];
  it.each([0, 2])('token decks, computer against computer, game %i: finishes with no refused answer and no one-turn team boost cast without an attack', (g) => {
    const defs = [...new Set([...W_TOKENS, ...RG_TOKENS].map(([n]) => n))].map(indexCard);
    const ex = (d: [string, number][]): string[] => d.flatMap(([n, c]) => Array<string>(c).fill(n));
    const cfg = { seed: `wide-${g}`, players: [{ name: 'One', deck: ex(W_TOKENS), stops: TEST_STOPS }, { name: 'Two', deck: ex(RG_TOKENS), stops: TEST_STOPS }], defs, options: {} };
    const r = playGame(cfg as never, { p1: aiAgent(`a${g}`), p2: aiAgent(`b${g}`) });
    expect(r.rejected).toEqual([]);
    expect(r.finished).toBe(true);
    const L = r.state.log.map((e) => e.text);
    L.forEach((t, i) => {
      if (!/^Two casts (Overrun|Triumph of the Hordes)\.$/.test(t)) return;
      const next = L.slice(i + 1).find((x) => /^Two (attacks|declares no attackers)|^Turn /.test(x));
      expect(next).toMatch(/^Two attacks/);
    });
  });
});
