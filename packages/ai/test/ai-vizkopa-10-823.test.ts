/**
 * Vizkopa Guildmage's "{1}{W}{B}: Whenever you gain life this turn, each opponent loses that much life" sets up a delayed trigger that waits for life
 * gain this turn (CR 603.7a, 603.7c). The computer no longer pays for it at the end of the opponent's turn, when no life gain can follow, nor in its own
 * turn without a lifelink attacker (CR 702.15b).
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
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const tail = (s: GameState): string => logs(s).slice(-14).join(' | ');
const activations = (s: GameState): number => logs(s).filter((l) => /activates Vizkopa Guildmage: \{1\}\{W\}\{B\}: Whenever you gain life/.test(l)).length;

describe('10-823: Vizkopa Guildmage waits for life gain', () => {
  it('does not use "whenever you gain life this turn" in the opponent\'s turn with nothing to gain life', () => {
    let s = sc({ p2: { battlefield: ['Vizkopa Guildmage', 'Soul Warden', ...lands(3, 'Plains'), ...lands(3, 'Swamp')], library: lands(6, 'Plains') } });
    s = run(s, 1);
    expect(activations(s), tail(s)).toBe(0);
  });
  it('nor in its own turn without a lifelink attacker, and still attacks', () => {
    let s = sc({ p2: { battlefield: ['Vizkopa Guildmage', 'Grizzly Bears', ...lands(3, 'Plains'), ...lands(3, 'Swamp')], library: lands(6, 'Plains') } });
    s = run(s, 2);
    expect(activations(s), tail(s)).toBe(0);
    expect(lifeOf(s, 'p1')).toBeLessThan(20);
  });
});
