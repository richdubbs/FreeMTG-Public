import { describe, it, expect } from 'vitest';
import { applyAction, compileCard, type OracleCard } from '../../src/index';
import { mpScenario, find } from '../m12/rules/helpers';

const manor = compileCard({ name: 'Neglected Manor', layout: 'normal', type_line: 'Land',
  oracle_text: 'This land enters tapped unless a player has 13 or less life.\n{T}: Add {W} or {B}.', colors: [] } as OracleCard);

describe('"a player has 13 or less life" in a game of three or more players (CR 614.1d, 614.12)', () => {
  for (const n of [3, 4]) {
    it(`${n} players: enters tapped when nobody is at 13 or less`, () => {
      const s = mpScenario({ players: n, defs: [manor], zones: { p1: { hand: ['Neglected Manor'] } } });
      const r = applyAction(s, { type: 'playLand', player: 'p1', card: find(s, 'Neglected Manor', 'hand', 'p1') });
      expect(r.error).toBeUndefined();
      const id = find(r.state, 'Neglected Manor', 'battlefield', 'p1');
      expect(r.state.objects[id]!.tapped).toBe(true);
    });
    it(`${n} players: enters untapped when the last opponent is at 13`, () => {
      const s = mpScenario({ players: n, defs: [manor], zones: { p1: { hand: ['Neglected Manor'] } } });
      s.players[n - 1]!.life = 13;
      const r = applyAction(s, { type: 'playLand', player: 'p1', card: find(s, 'Neglected Manor', 'hand', 'p1') });
      expect(r.error).toBeUndefined();
      const id = find(r.state, 'Neglected Manor', 'battlefield', 'p1');
      expect(r.state.objects[id]!.tapped).toBe(false);
    });
  }
});
