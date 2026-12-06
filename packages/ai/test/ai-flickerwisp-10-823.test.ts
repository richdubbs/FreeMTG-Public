/**
 * Flickerwisp ("exile another target permanent. Return that card to the battlefield under its owner's control at the beginning of the next end step",
 * CR 603.7a) is not removal: the card comes back the same turn. The computer aims it at its own permanent with an "enters" ability (Wall of Omens draws
 * again, CR 603.6a) when no attack gains from it, and at the opponent's blocker before its own attack when one does. Felidar Guardian, whose blink makes
 * Ravenous Chupacabra destroy a blocker, is cast before the attack.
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
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as string[]) ?? []) names.add(x);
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
const has = (s: GameState, re: RegExp): boolean => logs(s).some((l) => re.test(l));
const before = (s: GameState, a: RegExp, b: RegExp): boolean => { const l = logs(s); const i = l.findIndex((x) => a.test(x)); const j = l.findIndex((x) => b.test(x)); return i >= 0 && j >= 0 && i < j; };
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const tail = (s: GameState): string => logs(s).slice(-14).join(' | ');

describe('10-823: Flickerwisp is not removal', () => {
  it('with nothing able to attack, it blinks its own Wall of Omens (a card) rather than the opponent\'s Grizzly Bears', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Flickerwisp'], battlefield: ['Wall of Omens', ...lands(3, 'Plains')], library: lands(6, 'Plains') } });
    s = run(s, 2);
    expect(has(s, /Flickerwisp triggers targeting Wall of Omens/), tail(s)).toBe(true);
    expect(has(s, /Flickerwisp triggers targeting Grizzly Bears/), tail(s)).toBe(false);
  });
  it('before its attack, it takes away the opponent\'s Serra Angel so Hill Giant gets in', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Flickerwisp'], battlefield: ['Hill Giant', ...lands(3, 'Plains')], library: lands(6, 'Plains') } });
    s = run(s, 2);
    expect(before(s, /Flickerwisp triggers targeting Serra Angel/, /Bob attacks with Hill Giant/), tail(s)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(17);
  });
  it('Felidar Guardian goes down before the attack when its blink of Ravenous Chupacabra destroys the only blocker, and Hill Giant gets in', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Felidar Guardian'], battlefield: ['Ravenous Chupacabra', 'Hill Giant', ...lands(4, 'Plains')], library: lands(6, 'Plains') } });
    s = run(s, 2);
    expect(before(s, /Bob casts Felidar Guardian/, /Bob attacks with/), tail(s)).toBe(true);
    expect(has(s, /Felidar Guardian triggers targeting Ravenous Chupacabra/), tail(s)).toBe(true);
    expect(has(s, /Serra Angel is destroyed/)).toBe(true);
    // the blinked Chupacabra is summoning sick (CR 302.6); the Giant attacks alone
    expect(lifeOf(s, 'p1')).toBe(17);
  });
});
