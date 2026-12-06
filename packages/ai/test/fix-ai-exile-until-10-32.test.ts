/**
 * The computer's "exile until this leaves" permanents with nothing to exile:
 *  - Ixalan's Binding (a static ability about the exiled card), Cast Out (flash, cycling) and Conclave Tribunal (convoke) do nothing when their enter
 *    trigger has no target (CR 603.3d): with only lands on the opponent's side they stay in hand, as Oblivion Ring already did;
 *  - with an opponent's creature to exile they are still cast.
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
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
const bot1 = (s: S): S => { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); };
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;

describe('fix-ai-exile-until-10-32', () => {
  for (const card of ["Ixalan's Binding", 'Cast Out', 'Conclave Tribunal']) {
    it(`${card} stays in hand while the opponent has only lands`, () => {
      let s = sc({ p1: { battlefield: [...lands(2, 'Plains')] }, p2: { hand: [card], battlefield: [...lands(6, 'Plains')] } });
      s = run(s, 4);
      expect(zone(s, card)).toBe('hand');
    });
    it(`${card} still exiles the opponent's Serra Angel`, () => {
      let s = sc({ p1: { battlefield: ['Serra Angel', ...lands(2, 'Plains')] }, p2: { hand: [card], battlefield: [...lands(6, 'Plains')] } });
      s = run(s, 4);
      expect(zone(s, 'Serra Angel')).toBe('exile');
    });
  }
});
