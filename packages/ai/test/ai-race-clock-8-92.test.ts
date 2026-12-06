/**
 * A wide attack: with more attackers than the opponent has creatures to block (CR 509.1a: each blocks one attacker), the creatures that would not attack on
 * their own (each one blocked and killed for free) join when what gets past every block is at least half the opponent's life, and the crack-back stays
 * covered (CR 506-510 next turn).
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const CARDS = ['Forest', 'Grizzly Bears', 'Hill Giant', 'Craw Wurm', 'Air Elemental'];

/** The bot (p1) declares attackers with these boards and life totals: the names of its attackers. */
function attacks(p1: string[], p2: string[], life1: number, life2: number): string[] {
  let s: GameState = scenario(CARDS, { stops: AI_STOPS, p1: { battlefield: [...p1, 'Forest'] }, p2: { battlefield: p2 } });
  s.players.find((p) => p.id === 'p1')!.life = life1;
  s.players.find((p) => p.id === 'p2')!.life = life2;
  for (let i = 0; i < 10 && s.pending?.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  const v = viewFor(s, 'p1');
  const a = chooseAction(v, v.pending!, 'race-clock');
  if (a.type !== 'answer' || a.answer.kind !== 'declareAttackers') throw new Error('no attack answer');
  return a.answer.attacks.map((x) => s.defs[s.objects[x.attacker]!.defId]!.name).sort();
}

describe('going wide past too few blockers', () => {
  it('five Grizzly Bears against one Hill Giant, the opponent at 9: all five attack (one is blocked, 8 gets through)', () => {
    expect(attacks(Array(5).fill('Grizzly Bears'), ['Hill Giant'], 20, 9)).toEqual(Array(5).fill('Grizzly Bears'));
  });
  it('three Hill Giants against one Craw Wurm, the opponent at 10: all three attack (6 gets through)', () => {
    expect(attacks(Array(3).fill('Hill Giant'), ['Craw Wurm'], 20, 10)).toEqual(Array(3).fill('Hill Giant'));
  });
  it('the same five Bears with the opponent at 20 (8 is less than half): none attack into the Hill Giant', () => {
    expect(attacks(Array(5).fill('Grizzly Bears'), ['Hill Giant'], 20, 20)).toEqual([]);
  });
  it('a Bears that adds nothing (the Craw Wurm just blocks it) stays home beside an Air Elemental', () => {
    expect(attacks(['Air Elemental', 'Grizzly Bears'], ['Craw Wurm'], 7, 8)).toEqual(['Air Elemental']);
  });
  it('the crack-back still counts: three Hill Giants against two Craw Wurms at 12 life do not go wide', () => {
    expect(attacks(Array(3).fill('Hill Giant'), ['Craw Wurm', 'Craw Wurm'], 12, 6)).toEqual([]);
  });
});
