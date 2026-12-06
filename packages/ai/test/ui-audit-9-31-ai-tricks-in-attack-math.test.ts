/**
 * The attack judge counting what an attacker can do to itself after blocks (attack.ts#ownPumps): prowess from a target-free instant in hand (Opt), a pump
 * ability once each turn (Rootwalla) or repeated with spare mana (Nantuko Shade); then the pumps are really made once blocked (castpay.ts#blockedWins,
 * pumpladder.ts). Guards: no attack without the mana, or when the pump can not save the attacker.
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
const ms = (n: number): string[] => lands(n, 'Mountain');
const T = (n: string) => ({ name: n, tapped: true });
const R = (n: string) => ({ name: n, since: -1 });
/** Alice blocks the computer's `att` with her `blk` whenever it attacks; the computer plays its turn 2. */
function blockRun(s: S, blk: string, att: string): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= 2; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { s = bot1(s); continue; }
    if (k === 'declareBlockers') {
      const a = (s.combat?.attackers ?? []).find((x) => s.defs[s.objects[x.id]!.defId]!.name === att);
      const b = Object.values(s.objects).find((o) => s.defs[o.defId]!.name === blk && o.zone === 'battlefield')!.id;
      s = ans(s, { kind: k, blocks: a ? [{ blocker: b, attacker: a.id }] : [] });
    } else s = k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const game = (blk: string, p2: NonNullable<Opts>['p2']): S => blockRun(sc({ p1: { battlefield: [R(blk)], library: ms(5) }, p2: { ...p2, library: ms(5) } }), blk, nameOf(p2!.battlefield![0]!));
const attacked = (s: GameState, n: string): boolean => logs(s).some((l) => l.startsWith(`Bob attacks with ${n}`));

describe('ui-audit 9-31: the computer counts its own pumps when it decides to attack', () => {
  it('Monastery Swiftspear (1/2) with Opt and an Island attacks into Grizzly Bears, casts Opt once blocked, and wins the fight', () => {
    const s = game('Grizzly Bears', { hand: ['Opt'], battlefield: [R('Monastery Swiftspear'), T('Island')] });
    expect(attacked(s, 'Monastery Swiftspear')).toBe(true);
    expect(order(s, /^Bob attacks with Monastery Swiftspear/, /^Bob casts Opt/)).toBe(true);
    expect(zone(s, 'Grizzly Bears', 'p1')).toBe('graveyard');
    expect(zone(s, 'Monastery Swiftspear', 'p2')).toBe('battlefield');
  });
  it('Rootwalla (2/2, {1}{G}: +2/+2 once each turn) with two Forests attacks into Hill Giant and pumps once blocked', () => {
    const s = game('Hill Giant', { battlefield: [R('Rootwalla'), T('Forest'), T('Forest')] });
    expect(attacked(s, 'Rootwalla')).toBe(true);
    expect(zone(s, 'Hill Giant', 'p1')).toBe('graveyard');
    expect(zone(s, 'Rootwalla', 'p2')).toBe('battlefield');
  });
  it('Nantuko Shade (2/1, {B}: +1/+1) with three Swamps attacks into Hill Giant and pumps three times, not just once', () => {
    const s = game('Hill Giant', { battlefield: [R('Nantuko Shade'), T('Swamp'), T('Swamp'), T('Swamp')] });
    expect(attacked(s, 'Nantuko Shade')).toBe(true);
    expect(logs(s).filter((l) => l.startsWith('Bob activates Nantuko Shade')).length).toBe(3);
    expect(zone(s, 'Hill Giant', 'p1')).toBe('graveyard');
    expect(zone(s, 'Nantuko Shade', 'p2')).toBe('battlefield');
  });
  it('guard: Swiftspear with Opt but no untapped land stays home', () => {
    const s = game('Grizzly Bears', { hand: ['Opt'], battlefield: [R('Monastery Swiftspear')] });
    expect(attacked(s, 'Monastery Swiftspear')).toBe(false);
  });
  it('guard: Nantuko Shade with one Swamp (one pump only trades) stays home', () => {
    const s = game('Hill Giant', { battlefield: [R('Nantuko Shade'), T('Swamp')] });
    expect(attacked(s, 'Nantuko Shade')).toBe(false);
  });
  it('guard: Furnace Whelp ({R}: +1/+0) can not survive Giant Spider whatever it pumps: stays home', () => {
    const s = game('Giant Spider', { battlefield: [R('Furnace Whelp'), T('Mountain'), T('Mountain')] });
    expect(attacked(s, 'Furnace Whelp')).toBe(false);
  });
  it('guard: Grizzly Bears with open Forests and no trick stays home against Hill Giant', () => {
    const s = game('Hill Giant', { battlefield: [R('Grizzly Bears'), T('Forest'), T('Forest'), T('Forest')] });
    expect(attacked(s, 'Grizzly Bears')).toBe(false);
  });
});
