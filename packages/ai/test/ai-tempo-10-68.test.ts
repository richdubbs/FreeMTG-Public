/**
 * The computer's tempo deck: a flash creature whose "enters" ability taps a permanent (Pestermite, "you may tap or untap target permanent") is held in
 * the computer's own main phase when the tap does nothing there (the opponent's lands are tapped already, or untap at their next untap step, CR 502.3),
 * and cast in the opponent's turn instead (CR 702.8a). Before its own attack, the same tap on the opponent's only blocker still lets it cast the
 * creature first. Faerie Duelist's "-2/-0 until end of turn" waits for the opponent's turn the same way, and so does Restoration Angel when
 * blinking Faerie Duelist is all it would do.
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
type Card = string | { name: string; tapped?: boolean };
const nameOf = (x: Card): string => (typeof x === 'string' ? x : x.name);
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as Card[]) ?? []) names.add(nameOf(x));
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const turnOf = (s: GameState, re: RegExp): number | undefined => s.log.find((e) => re.test(e.text))?.turn;
const before = (s: GameState, a: RegExp, b: RegExp): boolean => { const l = logs(s); const i = l.findIndex((x) => a.test(x)); const j = l.findIndex((x) => b.test(x)); return i >= 0 && j >= 0 && i < j; };
const lands = (n: number, name: string, tapped = false): Card[] => Array.from({ length: n }, () => (tapped ? { name, tapped } : name));
const tail = (s: GameState): string => logs(s).slice(-16).join(' | ');

describe('10-68: Pestermite is held when its tap does nothing on the computer\'s own turn', () => {
  it('the opponent tapped out: no Pestermite in the computer\'s turn 2; it comes down in the opponent\'s turn 3', () => {
    let s = sc({
      p1: { battlefield: lands(6, 'Forest', true), hand: ['Craw Wurm', 'Forest', 'Forest'], library: lands(5, 'Forest') },
      p2: { hand: ['Pestermite', 'Island'], battlefield: ['Brineborn Cutthroat', ...lands(5, 'Island', true)], library: lands(6, 'Island') },
    });
    s = run(s, 3);
    expect(turnOf(s, /Bob casts Pestermite/), tail(s)).toBe(3);
  });
  it('before its attack, Pestermite taps the opponent\'s only untapped blocker and Hill Giant gets in', () => {
    let s = sc({
      p1: { battlefield: ['Centaur Courser', ...lands(3, 'Forest', true)], library: lands(5, 'Forest') },
      p2: { hand: ['Pestermite'], battlefield: ['Hill Giant', ...lands(3, 'Island', true)], library: lands(6, 'Island') },
    });
    s = run(s, 2);
    expect(before(s, /Bob casts Pestermite/, /Bob attacks with Hill Giant/), tail(s)).toBe(true);
    expect(s.players.find((p) => p.id === 'p1')!.life, tail(s)).toBe(17);
  });
  it('Faerie Duelist ("-2/-0 until end of turn") is not cast after the computer\'s own attack, where the cut does nothing; it comes down in the opponent\'s turn', () => {
    let s = sc({
      p1: { battlefield: ['Grizzly Bears', ...lands(6, 'Forest', true)], hand: ['Craw Wurm', 'Forest'], library: lands(5, 'Forest') },
      p2: { hand: ['Faerie Duelist', 'Island'], battlefield: ['Spectral Sailor', ...lands(5, 'Island', true)], library: lands(6, 'Island') },
    });
    s = run(s, 3);
    expect(turnOf(s, /Bob casts Faerie Duelist/), tail(s)).toBe(3);
  });
  it('Restoration Angel is not cast after the computer\'s own attack only to blink Faerie Duelist (a cut that does nothing there)', () => {
    let s = sc({
      p1: { battlefield: ['Centaur Courser', ...lands(6, 'Forest', true)], hand: ['Forest'], library: lands(5, 'Forest') },
      p2: { hand: ['Restoration Angel', 'Island'], battlefield: ['Faerie Duelist', 'Spectral Sailor', ...lands(4, 'Plains', true)], library: lands(6, 'Plains') },
    });
    s = run(s, 2);
    expect(turnOf(s, /Bob casts Restoration Angel/), tail(s)).toBeUndefined();
  });
});
