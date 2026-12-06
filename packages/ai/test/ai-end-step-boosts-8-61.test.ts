/**
 * The computer's "until end of turn" group boosts at the opponent's end step: Brave the Elements ("Choose a color. White creatures you control gain
 * protection from the chosen color until end of turn.") ends with the turn (CR 611.2a, 514.2), so cast in the opponent's end step it wastes the card.
 * It stays an answer to a spell aimed at one of the computer's white creatures (CR 702.16b, 608.2b).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { mpScenario } from '../../engine/test/m12/rules/helpers';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** Every player but p1 is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2, (opts as { p3?: unknown }).p3]) for (const z of Object.values((p ?? {}) as object)) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const p3 = (opts as { p3?: NonNullable<Opts>['p1'] }).p3;
  const s = p3 ? mpScenario({ players: 3, cards: fixture, defs: index, zones: { p1: opts.p1, p2: opts.p2, p3 } })
    : scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  for (const p of s.players.slice(1)) p.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function botStep(s: S): S { const v = viewFor(s, s.pending.player); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** p1 passes and never attacks or blocks; the computers decide; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player !== 'p1' ? botStep(s)
      : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const count = (s: GameState, re: RegExp): number => logs(s).filter((t) => re.test(t)).length;
const onField = (s: GameState, name: string, owner: string): number =>
  Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name && o.owner === owner && o.zone === 'battlefield').length;
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];

describe('Brave the Elements is not spent at the opponent\'s end step', () => {
  it('nothing threatens the computer\'s white creatures during Alice\'s turn: Brave the Elements stays in hand', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel', ...lands(4, 'Island')] }, p2: { hand: ['Brave the Elements'], battlefield: ['Seeker of the Way', 'Savannah Lions', ...lands(5, 'Plains')] } });
    s = run(s, 1);
    expect(s.turn.number).toBe(2);
    expect(count(s, /casts Brave the Elements/)).toBe(0);
  });
  it('Alice bolts Seeker of the Way: Brave the Elements answers it, naming red, and the Bolt fizzles', () => {
    let s = sc({ p1: { hand: ['Lightning Bolt'], battlefield: lands(4, 'Mountain') }, p2: { hand: ['Brave the Elements'], battlefield: ['Seeker of the Way', ...lands(5, 'Plains')] } });
    s = step(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') });
    while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
      const k = s.pending.kind;
      s = k === 'chooseTargets' ? ans(s, { kind: k, targets: [{ kind: 'object', id: find(s, 'Seeker of the Way', 'battlefield', 'p2') }] }) : ans(s, { kind: 'payCost', auto: true });
    }
    s = run(s, 1, (t) => t.zones.stack.length === 0);
    expect(count(s, /casts Brave the Elements/)).toBe(1);
    expect(count(s, /chooses red/)).toBe(1);
    expect(onField(s, 'Seeker of the Way', 'p2')).toBe(1);
  });
});
