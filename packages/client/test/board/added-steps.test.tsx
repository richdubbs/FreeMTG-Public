/**
 * Steps an effect adds to the turn are named on the phase bar and the band across the table (CR 500.9), with the real engine and the real wording of
 * Paradox Haze: "Enchant player / At the beginning of enchanted player's first upkeep each turn, that player gets an additional upkeep step after this step."
 * Before the added upkeep begins the bar says it is still to come; during it, the bar and the band say it is the additional upkeep step, not the first one.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { addedPhaseNote } from '../../src/board/PhaseBar';
import { act, answer, find, pass, scenario } from '../../../engine/test/m3/scenario';

const HAZE: CardDef = compileCard({
  name: 'Paradox Haze', layout: 'normal', mana_cost: '{2}{U}', type_line: 'Enchantment — Aura', colors: ['U'], keywords: ['Enchant'],
  oracle_text: "Enchant player\nAt the beginning of enchanted player's first upkeep each turn, that player gets an additional upkeep step after this step.",
} as OracleCard);

function until(s: GameState, ok: (s: GameState) => boolean): GameState {
  for (let i = 0; i < 300 && !ok(s); i++) {
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer);
    else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] } as DecisionAnswer);
    else s = pass(s);
  }
  expect(ok(s)).toBe(true);
  return s;
}

/** Alice casts Paradox Haze on herself in turn 1 and the game goes on to her next upkeep, with the Haze's trigger on the stack. */
function hazeUpkeep(): GameState {
  let s = scenario(['Island'], { p1: { hand: ['Paradox Haze'], battlefield: ['Island', 'Island', 'Island'] }, defs: [HAZE] });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Paradox Haze', 'hand', 'p1') });
  for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${s.pending.kind}`);
  }
  for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = pass(s);
  return until(s, (x) => x.turn.number === 3 && x.turn.step === 'upkeep' && x.zones.stack.length > 0 && x.pending?.kind === 'priority');
}

describe('an added upkeep step (Paradox Haze)', () => {
  it('CR 500.9: the first upkeep has no note while the trigger waits; once it resolves the added step is still to come', () => {
    let s = hazeUpkeep();
    expect(addedPhaseNote(viewFor(s, 'p1'))).toBeNull();
    s = until(s, (x) => x.zones.stack.length === 0 && x.pending?.kind === 'priority');
    expect(s.turn.step).toBe('upkeep');
    expect(s.log.some((l) => l.text === 'An additional upkeep step begins.')).toBe(false);
    for (const p of ['p1', 'p2'] as const) expect(addedPhaseNote(viewFor(s, p))).toEqual({ now: null, next: 'Still this turn: an additional upkeep step' });
  });
  it('CR 500.9: during the added upkeep step the phase bar and the band say so; the draw step after it has no note', () => {
    let s = hazeUpkeep();
    s = pass(s);
    s = until(s, (x) => x.log.some((l) => l.text === 'An additional upkeep step begins.') && x.pending?.kind === 'priority');
    expect(s.turn.step).toBe('upkeep');
    for (const p of ['p1', 'p2'] as const) expect(addedPhaseNote(viewFor(s, p))).toEqual({ now: 'Additional upkeep step of the turn', next: null });
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(screen.getByText('Additional upkeep step of the turn')).toBeTruthy();
    s = until(s, (x) => x.turn.step === 'draw');
    expect(addedPhaseNote(viewFor(s, 'p1'))).toBeNull();
  });
});
