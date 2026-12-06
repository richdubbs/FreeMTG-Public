import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type Action, type GameState, type OracleCard } from '../../src/index';
import { find, mpScenario } from '../m12/rules/helpers';

const card = (c: Partial<OracleCard>) => compileCard({ layout: 'normal', ...c } as OracleCard);
const defs = [
  card({ name: 'Sanguine Bond', mana_cost: '{3}{B}{B}', type_line: 'Enchantment', colors: ['B'], oracle_text: 'Whenever you gain life, target opponent loses that much life.' }),
  card({ name: 'Exquisite Blood', mana_cost: '{4}{B}', type_line: 'Enchantment', colors: ['B'], oracle_text: 'Whenever an opponent loses life, you gain that much life.' }),
  card({ name: 'Platinum Angel', mana_cost: '{7}', type_line: 'Artifact Creature — Angel', power: '4', toughness: '4', colors: [], oracle_text: "Flying\nYou can't lose the game and your opponents can't win the game." }),
];

const next = (s: GameState): Action => {
  const d = s.pending!;
  if (d.kind === 'priority') return { type: 'pass', player: d.player };
  if (d.kind === 'payCost') return { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'payCost', auto: true } };
  if (d.kind === 'chooseTargets') return { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } };
  throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
};

describe('a mandatory loop that asks for a target each round is a draw (CR 104.4b)', () => {
  it('Sanguine Bond + Exquisite Blood against Platinum Angel, a target question each round: a draw within 400 answers, in seconds', () => {
    let s = mpScenario({ players: 2, cards: ['Lightning Bolt', 'Mountain'], defs, autoPass: ['p1', 'p2'], options: { multiplayer: undefined },
      zones: { p1: { battlefield: ['Sanguine Bond', 'Exquisite Blood', 'Mountain'], hand: ['Lightning Bolt'] }, p2: { battlefield: ['Platinum Angel'] } } });
    const t0 = performance.now();
    s = applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') }).state;
    let asked = 0;
    for (let i = 0; i < 400 && !s.result; i++) {
      if (s.pending?.kind === 'chooseTargets') asked++;
      const r = applyAction(s, next(s));
      if (r.error) throw new Error(r.error.message);
      s = r.state;
    }
    expect(asked).toBeGreaterThan(100); // the loop really asks each round
    expect(s.result).toMatchObject({ winner: null, reason: 'the game is in a loop of mandatory actions that no player can stop' });
    expect(performance.now() - t0).toBeLessThan(15_000);
  }, 300_000);

  it('the same loop started by a pass (Alice held priority over her Bolt) is a draw too', () => {
    let s = mpScenario({ players: 2, cards: ['Lightning Bolt', 'Mountain'], defs, autoPass: ['p1', 'p2'], options: { multiplayer: undefined },
      zones: { p1: { battlefield: ['Sanguine Bond', 'Exquisite Blood', 'Mountain'], hand: ['Lightning Bolt'] }, p2: { battlefield: ['Platinum Angel'] } } });
    const stops = s.players[0]!.stops;
    s = applyAction(s, { type: 'setStops', player: 'p1', stops: { ...stops, holdPriority: true } }).state;
    s = applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') }).state;
    while (s.pending?.kind !== 'priority') s = applyAction(s, next(s)).state;
    expect(s.zones.stack.length).toBe(1);
    s = applyAction(s, { type: 'setStops', player: 'p1', stops: { ...stops, holdPriority: false } }).state;
    const t0 = performance.now();
    for (let i = 0; i < 400 && !s.result; i++) s = applyAction(s, next(s)).state;
    expect(s.result).toMatchObject({ winner: null });
    expect(performance.now() - t0).toBeLessThan(15_000);
  }, 300_000);
});
