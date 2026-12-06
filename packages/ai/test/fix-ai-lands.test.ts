/**
 * The computer's land drop (CR 305.1, 305.2):
 *  - which land: with Counterspell ({U}{U}) in hand and one Island out, the second Island comes before a land of other colors;
 *  - when: a creature with landfall (CR 603.2) that the computer can already pay for is cast before the land, so the land's entering triggers it.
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
function bot1(s: S): S { const v = viewFor(s, 'p2'); if (process.env.DBG9) console.log("Q", JSON.stringify({ k: v.pending!.kind, p: (v.pending as any).prompt, o: (v.pending as any).options, r: (v.pending as any).rules, min: (v.pending as any).min, max: (v.pending as any).max })?.slice(0, 600)); const a = chooseAction(v, v.pending!, 'seed'); if (process.env.DBG9) console.log("A", JSON.stringify(a).slice(0, 300)); return step(s, a); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
/** Alice casts, paying automatically, and answers her other decisions with `answers` (by kind). */
function cast(s: S, name: string, answers: Record<string, (s: S) => unknown> = {}): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
    const k = s.pending.kind;
    s = ans(s, answers[k] ? answers[k]!(s) : { kind: 'payCost', auto: true });
  }
  return s;
}

const handOf = (s: GameState, p: string): string[] => s.zones.hand[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const NO_LAND_DRAW = { library: ['Darksteel Colossus'] };

describe('fix-ai-lands', () => {
  it('Counterspell with one Island out: the computer plays its second Island, not a land of two other colors', () => {
    let s = sc({ p2: { ...NO_LAND_DRAW, hand: ['Karplusan Forest', 'Island', 'Counterspell'], battlefield: ['Island'] } });
    s = run(s, 2);
    expect(logs(s)).toContain('Bob plays Island.');
    expect(zone(s, 'Karplusan Forest')).toBe('hand');
  });
  it('Grazing Gladehart: the computer casts it first and then plays the land, gaining 2 life', () => {
    let s = sc({ p2: { ...NO_LAND_DRAW, hand: ['Forest', 'Grazing Gladehart'], battlefield: ['Forest', 'Forest', 'Forest'] } });
    s = run(s, 2);
    expect(zone(s, 'Grazing Gladehart')).toBe('battlefield');
    expect(handOf(s, 'p2')).not.toContain('Forest');
    expect(lifeOf(s, 'p2')).toBe(22);
  });
  it('Grazing Gladehart it cannot pay for yet: the land is still played first, then the creature cast', () => {
    let s = sc({ p2: { ...NO_LAND_DRAW, hand: ['Forest', 'Grazing Gladehart'], battlefield: ['Forest', 'Forest'] } });
    s = run(s, 2);
    expect(zone(s, 'Grazing Gladehart')).toBe('battlefield');
    expect(handOf(s, 'p2')).not.toContain('Forest');
  });
});
