/**
 * With a creature with first strike or double strike in the combat, the turn has two combat damage steps (CR 510.4): the phase bar, the centre line and
 * the game bar name the one the game is in ("First-strike damage", then "Regular damage"), as the priority prompt and the log do. Driven with the real
 * engine: Fencing Ace (double strike) attacks alone.
 */
import { render } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { currentStepLabel } from '../../src/board/model';
import { answer, find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard);
}
const ACE = card('Fencing Ace', 'Creature — Human Soldier', 'Double strike', ['1', '1']);
const BEARS = card('Grizzly Bears', 'Creature — Bear', '', ['2', '2']);

function attack(name: string): GameState {
  let s: GameState = scenario([], { p1: { battlefield: [name] }, defs: [ACE, BEARS] });
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  return answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, name, 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
}
function toStep(s: GameState, done: (s: GameState) => boolean): GameState {
  for (let i = 0; i < 20 && !done(s); i++) s = pass(s);
  return s;
}
const lit = (c: HTMLElement): string => c.querySelector('.phase-step.is-current .step-long')?.textContent ?? '';

describe('the two combat damage steps on the phase bar (CR 510.4)', () => {
  it('names the first-strike step, then the regular step', () => {
    let s = toStep(attack('Fencing Ace'), (x) => x.turn.step === 'combatDamage' && x.pending?.kind === 'priority');
    expect(s.combat?.extraDamageStep).toBe(true);
    expect(s.pending?.prompt).toContain('First-strike combat damage step');
    for (const p of ['p1', 'p2'] as const) expect(currentStepLabel(viewFor(s, p))).toBe('First-strike damage');
    let r = render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(lit(r.container)).toBe('First-strike damage');
    r.unmount();

    s = toStep(pass(s), (x) => x.turn.step === 'combatDamage' && x.combat?.extraDamageStep === false && x.pending?.kind === 'priority');
    expect(s.turn.step).toBe('combatDamage');
    expect(s.pending?.prompt).toContain('Regular combat damage step');
    expect(currentStepLabel(viewFor(s, 'p2'))).toBe('Regular damage');
    expect(currentStepLabel(viewFor(s, 'p2'), true)).toBe('Reg');
    r = render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(lit(r.container)).toBe('Regular damage');
    r.unmount();
  });
  it('keeps the one "Damage" step when no creature in the combat has first strike or double strike', () => {
    const s = toStep(attack('Grizzly Bears'), (x) => x.turn.step === 'combatDamage' && x.pending?.kind === 'priority');
    expect(currentStepLabel(viewFor(s, 'p1'))).toBe('Damage');
    const r = render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(lit(r.container)).toBe('Damage');
  });
});
