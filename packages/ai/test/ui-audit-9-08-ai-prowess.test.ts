/**
 * The computer's "whenever you cast" payoffs (castpay.ts; CR 603.2, 702.108a): a cheap spell cast during its attack when prowess or Kiln Fiend's pump on
 * an unblocked attacker adds damage (and kills), and Guttersnipe's damage to each opponent counted toward a kill; guards: no spell spent for nothing.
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
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
const order = (s: GameState, a: RegExp, b: RegExp): boolean => { const l = logs(s); const i = l.findIndex((x) => a.test(x)); const j = l.findIndex((x) => b.test(x)); return i >= 0 && j >= 0 && i < j; };
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

const casts = (s: GameState): string[] => logs(s).filter((l) => /^Bob casts /.test(l)).map((l) => l.replace(/^Bob casts | targeting.*| from their.*|\.$/g, ''));
const T = (n: string) => ({ name: n, tapped: true });
const ms = (n: number): string[] => lands(n, 'Mountain');
/** The log index of the first line matching `re`. */
const at = (s: GameState, re: RegExp): number => logs(s).findIndex((l) => re.test(l));

describe('ui-audit 9-08: the computer\'s prowess and cast-trigger payoffs', () => {
  it('Alice at 2: Opt during the attack makes Monastery Swiftspear 2/3, and that kills', () => {
    let s = sc({ p2: { hand: ['Opt'], battlefield: ['Monastery Swiftspear', T('Island')], library: ms(5) }, p1: { library: ms(5) } });
    s.players[0]!.life = 2;
    s = run(s, 3);
    expect(s.result?.winner).toBe('p2');
    expect(order(s, /^Bob attacks with Monastery Swiftspear/, /^Bob casts Opt/)).toBe(true);
  });
  it('Alice at 3: both Opts during the attack', () => {
    let s = sc({ p2: { hand: ['Opt', 'Opt'], battlefield: ['Monastery Swiftspear', T('Island'), T('Island')], library: ms(5) }, p1: { library: ms(5) } });
    s.players[0]!.life = 3;
    s = run(s, 3);
    expect(s.result?.winner).toBe('p2');
  });
  it('Kiln Fiend (+3/+0 per instant or sorcery), Alice at 4: Opt before damage', () => {
    let s = sc({ p2: { hand: ['Opt'], battlefield: ['Kiln Fiend', T('Island')], library: ms(5) }, p1: { library: ms(5) } });
    s.players[0]!.life = 4;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
  it('no kill: Opt is still cast during the attack, before damage (2 damage, not 1)', () => {
    let s = sc({ p2: { hand: ['Opt'], battlefield: ['Monastery Swiftspear', T('Island')], library: ms(5) }, p1: { library: ms(5) } });
    s = run(s, 3);
    expect(lifeOf(s, 'p1')).toBe(18);
    expect(at(s, /^Bob casts Opt/)).toBeLessThan(at(s, /combat damage to Alice/));
  });
  it('Guttersnipe (summoning sick), Alice at 4: Shock at her, 2 + 2', () => {
    let s = sc({ p2: { hand: ['Shock'], battlefield: [{ name: 'Guttersnipe', since: 2 }, T('Mountain')], library: ms(5) }, p1: { library: ms(5) } });
    s.players[0]!.life = 4;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
  it('Guttersnipe, Alice at 2: Giant Growth is cast just for the trigger', () => {
    let s = sc({ p2: { hand: ['Giant Growth'], battlefield: [{ name: 'Guttersnipe', since: 2 }, T('Forest')], library: ms(5) }, p1: { library: ms(5) } });
    s.players[0]!.life = 2;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
  it('guard: Guttersnipe, Alice at 20: Giant Growth is kept', () => {
    let s = sc({ p2: { hand: ['Giant Growth'], battlefield: [{ name: 'Guttersnipe', since: 2 }, T('Forest')], library: ms(5) }, p1: { library: ms(5) } });
    s = run(s, 2);
    expect(zone(s, 'Giant Growth', 'p2')).toBe('hand');
  });
  it('guard: a blocked Swiftspear gets no Opt in combat (Opt waits for Alice\'s turn)', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'], library: ms(5) }, p2: { hand: ['Opt'], battlefield: [{ name: 'Monastery Swiftspear', counters: { '+1/+1': 2 } }, T('Island')], library: ms(5) } });
    const bear = Object.values(s.objects).find((o) => o.defId === 'Grizzly Bears')!.id;
    const spear = Object.values(s.objects).find((o) => o.defId === 'Monastery Swiftspear')!.id;
    for (let i = 0; i < 1500 && !s.result && s.turn.number <= 2; i++) {
      const k = s.pending.kind;
      s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [{ blocker: bear, attacker: spear }] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
    }
    expect(logs(s).some((l) => /^Bob attacks with Monastery Swiftspear/.test(l))).toBe(true);
    expect(logs(s).some((l) => /^Bob casts Opt/.test(l))).toBe(false);
  });
  it('guard: Opt is not cast in combat when Counterspell needs the mana', () => {
    let s = sc({ p2: { hand: ['Opt', 'Counterspell'], battlefield: ['Monastery Swiftspear', T('Island'), T('Island')], library: ms(5) }, p1: { library: ms(5) } });
    s = run(s, 2);
    expect(lifeOf(s, 'p1')).toBe(19);
    expect(zone(s, 'Opt', 'p2')).toBe('hand');
  });
});
