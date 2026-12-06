/**
 * The computer's mana held on its own turn for the opponent's turn:
 *  - a sorcery-speed mana sink (level up, CR 702.87a) in its own main phase does not spend the mana a flash creature held for the opponent's end step
 *    needs (Benalish Knight, CR 702.8a), and is still used with the mana left over, or when nothing is held;
 *  - a creature is not held back to keep mana open for a counterspell the computer's mana can't pay (Cancel's {U}{U} with one blue source).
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
/** Bob's turn 2 (an Island drawn and played) and Alice's turn 3. */
const throughAlicesTurn = (opts: Opts): S => run(advanceTo(sc({ ...opts, p2: { ...lib, ...opts.p2 } }), 2, 'upkeep') as S, 3);

describe('level up leaves the mana a held flash creature needs', () => {
  it('Student of Warfare is leveled once, not twice, so Benalish Knight is still cast at the end of Alice\'s turn', () => {
    const s = throughAlicesTurn({ p2: { battlefield: ['Student of Warfare', 'Plains', 'Plains', 'Island'], hand: ['Benalish Knight'] } });
    expect(onBattlefield(s, 'Benalish Knight', 'p2')).toHaveLength(1);
    expect(s.objects[onBattlefield(s, 'Student of Warfare', 'p2')[0]!]!.counters['level']).toBe(1);
  });

  it('with no flash card held, Student of Warfare is still leveled with every white mana', () => {
    const s = throughAlicesTurn({ p2: { battlefield: ['Student of Warfare', 'Plains', 'Plains', 'Island'] } });
    expect(s.objects[onBattlefield(s, 'Student of Warfare', 'p2')[0]!]!.counters['level']).toBe(2);
  });
});

describe('mana kept open only for a counterspell it can cast', () => {
  it('Hill Giant is cast when the Cancel in hand has only one blue source to pay {U}{U}', () => {
    const s = throughAlicesTurn({ p1: { hand: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears', ...L(4, 'Mountain')], hand: ['Hill Giant', 'Cancel'] } });
    expect(onBattlefield(s, 'Hill Giant', 'p2')).toHaveLength(1);
  });

  it('with blue mana for Cancel, the mana is still kept open', () => {
    const s = throughAlicesTurn({ p1: { hand: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears', ...L(4, 'Island')], hand: ['Hill Giant', 'Cancel'] } });
    expect(onBattlefield(s, 'Hill Giant', 'p2')).toHaveLength(0);
  });
});
