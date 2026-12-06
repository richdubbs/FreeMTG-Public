/**
 * The computer with the Ring and the initiative's cards:
 *  - "you may pay 2 life. If you do, draw a card" (Call of the Ring): not when the draw empties its library (CR 121.4, 704.5b);
 *  - "untap a creature you control" (White Plume Adventurer): a tapped one.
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
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

/** Runs to the computer's "pay 2 life ... draw a card?" question in its upkeep (turn 2) and returns its answer. */
function paysToDraw(library: number): boolean {
  let s = sc({ p1: { battlefield: lands(2) }, p2: { battlefield: ['Call of the Ring', 'Grizzly Bears', ...lands(2, 'Swamp')] } });
  // the scenario fills each library with 20 cards: the computer's keeps only `library` of them
  for (const id of s.zones.library['p2']!.splice(library)) delete s.objects[id];
  for (let i = 0; i < 400; i++) {
    if (s.pending.player === 'p2' && s.pending.kind === 'yesNo' && /pay 2 life/i.test((s.pending as { prompt?: string }).prompt ?? '')) {
      const v = viewFor(s, 'p2');
      return (chooseAction(v, v.pending!, 'seed') as { answer: { yes: boolean } }).answer.yes;
    }
    if (s.turn.number > 2) throw new Error('no question');
    s = s.pending.player === 'p2' ? bot1(s) : s.pending.kind === 'declareAttackers' ? ans(s, { kind: 'declareAttackers', attacks: [] }) : pass1(s);
  }
  throw new Error('no question');
}

describe('Call of the Ring: the computer pays 2 life to draw only when its library can spare the card', () => {
  it('with a full library it pays and draws', () => {
    expect(paysToDraw(10)).toBe(true);
  });
  it('with one card left (its draw step would then find the library empty) it does not pay', () => {
    expect(paysToDraw(1)).toBe(false);
  });
});

describe('White Plume Adventurer: "untap a creature you control" untaps a tapped one (10-30)', () => {
  it("in the opponent's upkeep the computer untaps its tapped Grizzly Bears, not the untapped Adventurer", () => {
    // Alice's Craw Wurm keeps the Adventurer home; the Bears are tapped at the end of Bob's turn (as after an attack)
    let s = sc({ p1: { battlefield: ['Craw Wurm', ...lands(2)] }, p2: { battlefield: ['White Plume Adventurer', 'Grizzly Bears', ...lands(2, 'Plains')] } });
    let tappedBears = false;
    for (let i = 0; i < 600; i++) {
      if (!tappedBears && s.turn.number === 2 && s.turn.step === 'end') {
        s.objects[s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Grizzly Bears')!]!.tapped = true;
        tappedBears = true;
      }
      if (s.pending.player === 'p2' && s.pending.kind === 'chooseObjects' && /to untap/.test((s.pending as { prompt: string }).prompt)) {
        const v = viewFor(s, 'p2');
        const ids = (chooseAction(v, v.pending!, 'seed') as { answer: { ids: string[] } }).answer.ids;
        expect(ids.map((id) => s.defs[s.objects[id]!.defId]!.name)).toEqual(['Grizzly Bears']);
        return;
      }
      if (s.turn.number > 3) throw new Error('no question');
      s = s.pending.player === 'p2' ? bot1(s) : s.pending.kind === 'declareAttackers' ? ans(s, { kind: 'declareAttackers', attacks: [] }) : s.pending.kind === 'declareBlockers' ? ans(s, { kind: 'declareBlockers', blocks: [] }) : pass1(s);
    }
    throw new Error('no question');
  });
});
