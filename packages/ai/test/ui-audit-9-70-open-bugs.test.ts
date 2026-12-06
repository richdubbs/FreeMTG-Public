/**
 * Spells with a discard or sacrifice the computer may decline, and a "when you do" sweep after it (CR 603.5, 603.12, 608.2d):
 *  - Ill-Timed Explosion is cast for its two cards; the discard is made only when the sweep it buys pays off;
 *  - Shrapnel Slinger is cast; its optional sacrifice is not read as a forced loss.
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

type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; through turn `turn`. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const zoneOf = (s: GameState, name: string, owner: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === owner)?.zone;
const show = (s: GameState): string => logs(s).slice(-30).join('\n');
const cast = (s: GameState, re: RegExp): boolean => logs(s).some((t) => re.test(t));
const OPP = { battlefield: ['Grizzly Bears', 'Hill Giant', 'Island'], library: L(20, 'Island') };
const UR = [...L(3, 'Mountain'), ...L(3, 'Island')];

describe('ui-audit 9-70: a sweep the computer may decline', () => {
  it('Ill-Timed Explosion is cast for its draws; with only lands to discard it declines the discard', () => {
    const s = run(sc({ p1: OPP, p2: { hand: ['Ill-Timed Explosion'], battlefield: UR, library: L(20, 'Mountain') } }), 3);
    expect(cast(s, /casts Ill-Timed Explosion/), show(s)).toBe(true);
    expect(cast(s, /chooses not to: discard two cards/), show(s)).toBe(true);
    expect(zoneOf(s, 'Hill Giant', 'p1')).toBe('battlefield');
  });
  it('Ill-Timed Explosion discards two big cards when the damage clears the opponent\'s creatures', () => {
    const s = run(sc({ p1: OPP, p2: { hand: ['Ill-Timed Explosion', 'Craw Wurm'], battlefield: UR, library: L(20, 'Craw Wurm') } }), 3);
    expect(cast(s, /casts Ill-Timed Explosion/), show(s)).toBe(true);
    expect(cast(s, /chooses to: discard two cards/), show(s)).toBe(true);
    expect(zoneOf(s, 'Hill Giant', 'p1')).toBe('graveyard');
    expect(zoneOf(s, 'Grizzly Bears', 'p1')).toBe('graveyard');
  });
  it('Shrapnel Slinger is cast; its "you may sacrifice" is not a forced loss', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears', 'Ornithopter', 'Island'], library: L(20, 'Island') }, p2: { hand: ['Shrapnel Slinger'], battlefield: [...L(6, 'Mountain'), 'Grizzly Bears'], library: L(20, 'Mountain') } }), 3);
    expect(cast(s, /casts Shrapnel Slinger/), show(s)).toBe(true);
  });
});
