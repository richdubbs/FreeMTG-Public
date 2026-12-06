/**
 * The computer's hand attacks:
 *  - Cabal Therapy (CR 201.3, 701.9a): the name is one of the cards it has seen in the opponent's hand (Duress two turns earlier), not a creature
 *    already on the battlefield;
 *  - Thoughtseize (CR 701.9a, 601.2f): a card the opponent's mana is many turns from casting is not taken over one they can use soon.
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
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];
const gy = (s: GameState, p: string): string[] => s.zones.graveyard[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);
describe('ai-hand-attack-7-86', () => {
  it('Cabal Therapy names the Lightning Bolt it saw with Duress, not the Shivan Dragon on the battlefield', () => {
    let s = sc({ p1: { hand: ['Lightning Bolt', 'Lightning Bolt', 'Counterspell', 'Swamp'], battlefield: [...lands(2, 'Mountain'), 'Shivan Dragon'] }, p2: { hand: ['Duress'], library: ['Plains', 'Cabal Therapy', 'Plains', 'Plains', 'Plains'], battlefield: lands(3, 'Swamp') } });
    s = run(s, 6, (x) => logs(x).some((t) => /Cabal Therapy resolves/.test(t)));
    expect(logs(s).some((t) => /Cabal Therapy resolves/.test(t))).toBe(true);
    expect(gy(s, 'p1')).toEqual(['Counterspell', 'Lightning Bolt', 'Lightning Bolt']);
  });
  it('Thoughtseize does not take an Emrakul the opponent is many turns from casting', () => {
    let s = sc({ p1: { hand: ['Forest', 'Emrakul, the Aeons Torn', 'Lightning Bolt', 'Llanowar Elves'], battlefield: lands(2, 'Mountain') }, p2: { hand: ['Thoughtseize'], battlefield: [...lands(3, 'Swamp'), 'Grizzly Bears'] } });
    s = run(s, 2, (x) => gy(x, 'p1').length >= 1);
    expect(gy(s, 'p1')).toHaveLength(1);
    expect(gy(s, 'p1')).not.toContain('Emrakul, the Aeons Torn');
  });
  it('Thoughtseize still takes a big spell the opponent can cast next turn', () => {
    let s = sc({ p1: { hand: ['Forest', 'Shivan Dragon', 'Lightning Bolt', 'Llanowar Elves'], battlefield: lands(5, 'Mountain') }, p2: { hand: ['Thoughtseize'], battlefield: lands(3, 'Swamp') } });
    s = run(s, 2, (x) => gy(x, 'p1').length >= 1);
    expect(gy(s, 'p1')).toEqual(['Shivan Dragon']);
  });
});
