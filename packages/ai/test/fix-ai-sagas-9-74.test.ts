/**
 * The computer and Sagas whose chapters hurt it (CR 715.2-715.4: each chapter triggers in turn and none can be skipped):
 *  - Phyrexian Scriptures ("II -- Destroy all nonartifact creatures") is not cast when only the computer has creatures, and is cast when only the
 *    opponent has;
 *  - Fall of the Thran ("I -- Destroy all lands") is not cast when the computer has more lands, and is cast when the opponent has far more;
 *  - a Saga with no mass effect (History of Benalia) is cast as before.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, advanceTo, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as any[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer (Bob) decides, until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') {
      const v = viewFor(s, 'p2');
      s = step(s, chooseAction(v, v.pending!, 'seed'));
    } else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const L = (n: number, x: string): string[] => Array(n).fill(x) as string[];
const lib = { library: L(10, 'Island') };
const onBattlefield = (s: GameState, name: string, owner: string): string[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name && s.objects[id]!.controller === owner);
const bobsTurn = (opts: Opts): S => run(advanceTo(sc(opts), 2, 'upkeep') as S, 2);

describe('Sagas whose chapters hurt the computer', () => {
  it('Phyrexian Scriptures with only its own creatures: kept in hand', () => {
    const s = bobsTurn({ p1: { battlefield: L(3, 'Forest') }, p2: { hand: ['Phyrexian Scriptures'], battlefield: [...L(4, 'Swamp'), ...L(3, 'Grizzly Bears')], ...lib } });
    expect(onBattlefield(s, 'Phyrexian Scriptures', 'p2')).toHaveLength(0);
  });

  it('Phyrexian Scriptures with only the opponent\'s creatures: cast', () => {
    const s = bobsTurn({ p1: { battlefield: [...L(3, 'Forest'), ...L(3, 'Grizzly Bears')] }, p2: { hand: ['Phyrexian Scriptures'], battlefield: L(4, 'Swamp'), ...lib } });
    expect(onBattlefield(s, 'Phyrexian Scriptures', 'p2')).toHaveLength(1);
  });

  it('Fall of the Thran with more lands than the opponent: kept in hand', () => {
    const s = bobsTurn({ p1: { battlefield: L(3, 'Forest') }, p2: { hand: ['Fall of the Thran'], battlefield: L(6, 'Plains'), ...lib } });
    expect(onBattlefield(s, 'Fall of the Thran', 'p2')).toHaveLength(0);
    expect(onBattlefield(s, 'Plains', 'p2')).toHaveLength(6);
  });

  it('Fall of the Thran against far more lands: cast', () => {
    const s = bobsTurn({ p1: { battlefield: L(10, 'Forest') }, p2: { hand: ['Fall of the Thran'], battlefield: L(6, 'Plains'), ...lib } });
    expect(onBattlefield(s, 'Fall of the Thran', 'p2')).toHaveLength(1);
  });

  it('History of Benalia (no mass effect): cast', () => {
    const s = bobsTurn({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['History of Benalia'], battlefield: [...L(3, 'Plains'), 'Grizzly Bears'], ...lib } });
    expect(onBattlefield(s, 'History of Benalia', 'p2')).toHaveLength(1);
  });
});
