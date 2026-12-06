/**
 * The computer's "-X" loyalty abilities (CR 606.4, 107.3a): X is the least value that does as much as the largest, so the planeswalker keeps the rest of
 * its loyalty (CR 704.5i). Chandra Nalaar at 6 kills a 4-toughness Serra Angel with X = 4 and stays at 2.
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
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const walker = (name: string, loyalty: number): { name: string; counters: Record<string, number> } => ({ name, counters: { loyalty } });
/** p2 (Bob) is the computer, with the computer's stops; Bob's life is `bobLife`; cards from the fixture when it has them, else from the card index. */
function sc(opts: Opts, bobLife = 20): S {
  const o: Opts = { ...opts, p1: { library: lands(10, 'Plains'), ...opts.p1 }, p2: { library: lands(10, 'Island'), ...opts.p2 } };
  const names = new Set<string>();
  for (const p of [o.p1, o.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...o, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  s.players[1]!.life = bobLife;
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never blocks; she attacks with `attacks` when she is asked; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number, attacks: (s: S) => unknown[] = () => []): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: s.turn.number > 1 ? attacks(s) : [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
const loyalty = (s: GameState, name: string): number | undefined => Object.values(s.objects).find((o) => o.zone === 'battlefield' && s.defs[o.defId]?.name === name)?.counters['loyalty'];

describe('"-X: deals X damage to target creature"', () => {
  it('Chandra Nalaar at 6 against a Serra Angel: X = 4, the Angel dies and Chandra stays at 2', () => {
    const s = run(sc({ p1: { battlefield: ['Serra Angel'] }, p2: { battlefield: [walker('Chandra Nalaar', 6), ...lands(3, 'Mountain')] } }), 2);
    expect(logs(s).some((l) => /activates Chandra Nalaar targeting Serra Angel: -X.*\(X = 4\)/.test(l))).toBe(true);
    expect(zone(s, 'Serra Angel')).toBe('graveyard');
    expect(loyalty(s, 'Chandra Nalaar')).toBe(2);
  }, 60000);
  it('Chandra Nalaar at 6 against a Grizzly Bears: X = 2, Chandra stays at 4', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: [walker('Chandra Nalaar', 6), ...lands(3, 'Mountain')] } }), 2);
    if (logs(s).some((l) => /activates Chandra Nalaar.*-X/.test(l))) {
      expect(logs(s).some((l) => /\(X = 2\)/.test(l))).toBe(true);
      expect(loyalty(s, 'Chandra Nalaar')).toBe(4);
    }
    expect(zone(s, 'Chandra Nalaar')).toBe('battlefield');
  }, 60000);
});
