/**
 * The computer's level-ups and read-ahead chapters:
 *  - read ahead (CR 702.155b, 715.3b): The Elder Dragon War starts on chapter II when chapter I's 2 damage to each creature would only kill the computer's
 *    own creatures; with the opponent's small creatures to kill it starts on chapter I;
 *  - level up (CR 702.87a) is a sorcery-speed mana sink: in the precombat main phase it waits when the mana is needed for a creature held for the second main
 *    phase (Attended Knight), and is still used when nothing else wants the mana.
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

describe('read ahead: the chapter the computer starts its Saga on', () => {
  it('The Elder Dragon War against an empty board: chapter II, so its own three creatures are not dealt 2 damage each', () => {
    const s = bobsTurn({ p2: { hand: ['The Elder Dragon War'], battlefield: [...L(5, 'Mountain'), 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'], ...lib } });
    const saga = onBattlefield(s, 'The Elder Dragon War', 'p2');
    expect(saga).toHaveLength(1);
    expect(s.objects[saga[0]!]!.counters['lore']).toBe(2);
    expect(onBattlefield(s, 'Grizzly Bears', 'p2')).toHaveLength(3);
  });

  it('The Elder Dragon War against the opponent\'s small creatures: chapter I', () => {
    const s = bobsTurn({ p1: { battlefield: ['Grizzly Bears', 'Llanowar Elves'] }, p2: { hand: ['The Elder Dragon War'], battlefield: L(5, 'Mountain'), ...lib } });
    expect(s.objects[onBattlefield(s, 'The Elder Dragon War', 'p2')[0]!]!.counters['lore']).toBe(1);
    expect(onBattlefield(s, 'Grizzly Bears', 'p1')).toHaveLength(0);
  });
});

describe('level up: spare mana only', () => {
  it('Student of Warfare is not leveled before combat with the mana Attended Knight needs after combat', () => {
    const s = bobsTurn({ p2: { battlefield: ['Student of Warfare', 'Plains', 'Plains'], hand: ['Attended Knight'], ...lib } });
    expect(onBattlefield(s, 'Attended Knight', 'p2')).toHaveLength(1);
  });

  it('with nothing else to cast, Student of Warfare is leveled with every white mana before combat', () => {
    const s = bobsTurn({ p2: { battlefield: ['Student of Warfare', ...L(4, 'Plains')], ...lib } });
    expect(s.objects[onBattlefield(s, 'Student of Warfare', 'p2')[0]!]!.counters['level']).toBe(4);
  });
});
