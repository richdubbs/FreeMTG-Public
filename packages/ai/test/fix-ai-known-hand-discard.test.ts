/**
 * The computer's "reveal your hand, I choose a card of some kind, you discard it" spells (CR 701.9a, 608.2d) at a hand it has already seen in full:
 * after Thoughtseize showed only lands, it does not cast Duress (a noncreature, nonland card) into that hand, where it would take nothing.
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
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as string[]) ?? []) names.add(x);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const casts = (s: GameState, name: string): boolean => s.log.some((e) => new RegExp(`Bob casts ${name}`).test(e.text));

describe('fix-ai-known-hand-discard', () => {
  it('Thoughtseize shows a hand of lands and a creature: it takes the creature, then keeps Duress', () => {
    let s = sc({ p1: { hand: ['Plains', 'Plains', 'Island', 'Grizzly Bears'], battlefield: ['Plains'] }, p2: { hand: ['Thoughtseize', 'Duress'], battlefield: ['Swamp', 'Swamp'] } });
    s = run(s, 2);
    expect(casts(s, 'Thoughtseize')).toBe(true);
    expect(casts(s, 'Duress')).toBe(false);
  });
  it('a hand it has not seen: Duress is cast', () => {
    let s = sc({ p1: { hand: ['Plains', 'Plains', 'Island', 'Lightning Bolt'], battlefield: ['Plains'] }, p2: { hand: ['Duress'], battlefield: ['Swamp'] } });
    s = run(s, 2);
    expect(casts(s, 'Duress')).toBe(true);
  });
});
