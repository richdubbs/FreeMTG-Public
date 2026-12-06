/**
 * The computer reanimating:
 *  - "put target creature card from a graveyard onto the battlefield under your control" (Reanimate, Necromancy; CR 110.2a) takes the best creature card of
 *    any graveyard, the opponent's included;
 *  - an Aura that enchants a creature card in a graveyard and returns it under its controller's control (Animate Dead; CR 303.4a) is cast, on the best one;
 *  - Reanimate's life loss (CR 119.3, 104.3b) never takes the computer's last life.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';
import { legalActions } from '@openmtg/engine';
import { makeCtx } from '../src/context';
import { scoreAction } from '../src/plays';
import { windowOf } from '../src/windows';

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
function bot(s: S): S {
  for (let i = 0; i < 60 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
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
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const bf = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.defs[s.objects[id]!.defId]!.name);
function go(opts: NonNullable<Opts>, life?: number, turn = 2): S {
  let s = sc(opts);
  if (life !== undefined) s.players[1]!.life = life;
  s = run(s, turn);
  return s;
}
const show = (s: S): string => logs(s).slice(-30).join('\n');
describe('fix-ai-reanimate', () => {
  it('Reanimate takes the opponent\'s Serra Angel, not its own Grizzly Bears', () => {
    const s = go({ p1: { graveyard: ['Serra Angel'] }, p2: { hand: ['Reanimate'], graveyard: ['Grizzly Bears'], battlefield: L(1, 'Swamp'), library: L(10, 'Swamp') } });
    expect(logs(s).some((t) => /casts Reanimate targeting Serra Angel/.test(t)), show(s)).toBe(true);
    expect(bf(s, 'p2')).toContain('Serra Angel');
  });
  it('Necromancy takes the opponent\'s Shivan Dragon, not its own Grizzly Bears', () => {
    const s = go({ p1: { graveyard: ['Shivan Dragon'] }, p2: { hand: ['Necromancy'], graveyard: ['Grizzly Bears'], battlefield: L(3, 'Swamp'), library: L(10, 'Swamp') } });
    expect(bf(s, 'p2'), show(s)).toContain('Shivan Dragon');
  });
  it('Animate Dead is cast, on the opponent\'s Shivan Dragon rather than its own Grizzly Bears', () => {
    const s = go({ p1: { graveyard: ['Shivan Dragon'] }, p2: { hand: ['Animate Dead'], graveyard: ['Grizzly Bears'], battlefield: L(2, 'Swamp'), library: L(10, 'Swamp') } });
    expect(logs(s).some((t) => /casts Animate Dead targeting Shivan Dragon/.test(t)), show(s)).toBe(true);
    expect(bf(s, 'p2')).toContain('Shivan Dragon');
  });
  it('Animate Dead brings back the computer\'s own creature when that is all there is', () => {
    const s = go({ p2: { hand: ['Animate Dead'], graveyard: ['Hill Giant'], battlefield: L(2, 'Swamp'), library: L(10, 'Swamp') } });
    expect(bf(s, 'p2'), show(s)).toContain('Hill Giant');
  });
  it('Animate Dead is not cast with no creature card in any graveyard', () => {
    const s = go({ p2: { hand: ['Animate Dead'], battlefield: L(2, 'Swamp'), library: L(10, 'Swamp') } });
    expect(logs(s).some((t) => /casts Animate Dead/.test(t))).toBe(false);
  });
  it('Reanimate at 4 life takes Grizzly Bears, not the Shivan Dragon whose mana value would kill it', () => {
    const s = go({ p2: { hand: ['Reanimate'], graveyard: ['Shivan Dragon', 'Grizzly Bears'], battlefield: L(1, 'Swamp'), library: L(10, 'Swamp') } }, 4);
    expect(bf(s, 'p2'), show(s)).toContain('Grizzly Bears');
    expect(lifeOf(s, 'p2')).toBe(2);
  });
  it('Reanimate at 5 life is not aimed at the opponent\'s Serra Angel (it would lose 5)', () => {
    const s = go({ p1: { graveyard: ['Serra Angel'] }, p2: { hand: ['Reanimate'], battlefield: L(1, 'Swamp'), library: L(10, 'Swamp') } }, 5);
    expect(s.result ?? null, show(s)).toBe(null);
    expect(lifeOf(s, 'p2')).toBe(5);
  });
  it('Raise Dead and Gravedigger still take the computer\'s best creature card', () => {
    const r = go({ p2: { hand: ['Raise Dead'], graveyard: ['Grizzly Bears', 'Shivan Dragon'], battlefield: L(1, 'Swamp'), library: L(10, 'Swamp') } });
    expect(logs(r).some((t) => /casts Raise Dead targeting Shivan Dragon/.test(t)), show(r)).toBe(true);
    const g = go({ p2: { hand: ['Gravedigger'], graveyard: ['Grizzly Bears', 'Shivan Dragon'], battlefield: L(4, 'Swamp'), library: L(10, 'Swamp') } });
    expect(logs(g).some((t) => /Gravedigger(?:'s triggered ability on the stack| triggers) targeting Shivan Dragon/.test(t)), show(g)).toBe(true);
  });
});
