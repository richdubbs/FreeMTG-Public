/**
 * The computer starts and runs its own two-card untap loop (CR 732.1a; ai combos.ts): the copy's "you may tap or untap target permanent" untaps the
 * tapped Kiki-Jiki, Mirror Breaker (or the Splinter Twin-enchanted Deceiver Exarch) so it can make another hasty copy, in its precombat main phase, until
 * its attackers have power enough; then it attacks. Before, every copy tapped one of the opponent's lands instead: one copy a turn.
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, until: (s: S) => boolean): S {
  for (let i = 0; i < 3000 && !s.result && !until(s); i++) {
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    const k = s.pending.kind;
    s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];

const untaps = (s: GameState, name: string): number => s.log.filter((e) => e.text === `${name} becomes untapped.`).length;
const bobsMain = (battlefield: string[], hand: string[] = []): S =>
  sc({ turn: { active: 'p2', step: 'main1' }, p1: { battlefield: lands(3, 'Plains'), library: lands(5, 'Plains') }, p2: { battlefield, hand, library: lands(5, 'Mountain') } } as never);

describe('the computer runs its own two-card loop', () => {
  it('Kiki-Jiki, Mirror Breaker with Pestermite: the copies untap Kiki-Jiki, and it wins on its next turn', () => {
    const s = run(bobsMain(['Kiki-Jiki, Mirror Breaker', 'Pestermite', ...lands(3, 'Mountain')]), (x) => x.turn.number > 2);
    expect(s.result?.winner).toBe('p2');
    expect(s.turn.number).toBe(2);
    // the loop ends once the attackers deal twice the opponent's life (20 copies and the Pestermite: 42 power for 20 life)
    expect(untaps(s, 'Kiki-Jiki, Mirror Breaker')).toBeGreaterThanOrEqual(10);
    expect(untaps(s, 'Kiki-Jiki, Mirror Breaker')).toBeLessThanOrEqual(25);
  });

  it('Splinter Twin cast on its own Deceiver Exarch: each copy untaps the enchanted Exarch', () => {
    const s = run(bobsMain(['Deceiver Exarch', ...lands(4, 'Mountain')], ['Splinter Twin']), (x) => x.turn.number > 4);
    expect(untaps(s, 'Deceiver Exarch')).toBeGreaterThanOrEqual(10);
    expect(s.result?.winner).toBe('p2');
  });

  it('a lone Pestermite copy with no loop still taps an opponent\'s land', () => {
    const s = run(bobsMain(['Pestermite', ...lands(3, 'Island')]), (x) => x.turn.number > 2);
    expect(untaps(s, 'Pestermite')).toBe(0);
  });
});
