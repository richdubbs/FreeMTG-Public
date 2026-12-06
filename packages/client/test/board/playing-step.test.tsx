/**
 * A change in which nobody stops in the combat damage step (CR 510) is played on the board as it was (the declare blockers step) before the new view is
 * shown: the step bar, the band across the table and the game bar name the step the damage is dealt in while it plays, not the old step. With first strike
 * (CR 510.4) the two damage steps are named apart. Driven with the real engine: every pass from declaring attackers to the second main phase is one change.
 */
import { act as rtl, render } from '@testing-library/react';
import { applyAction, compileCard, viewFor, type CardDef, type DecisionAnswer, type GameEvent, type GameState, type OracleCard } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { planBatch } from '../../src/board/fx/plan';
import { playingStepOn, setPlayingStep } from '../../src/board/fx/playingStep';
import { shownStepLabel } from '../../src/board/model';
import { answer, find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard);
}
const ACE = card('Fencing Ace', 'Creature — Human Soldier', 'Double strike', ['1', '1']);
const BEARS = card('Grizzly Bears', 'Creature — Bear', '', ['2', '2']);

/** Attack with `name`, then pass every priority up to the second main phase, as auto-pass does: one change with all its events. */
function combatChange(name: string): { from: GameState; to: GameState; events: GameEvent[] } {
  let s: GameState = scenario([], { p1: { battlefield: [name] }, defs: [ACE, BEARS] });
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  const from = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, name, 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
  const events: GameEvent[] = [];
  let to = from;
  for (let i = 0; i < 40 && to.turn.step !== 'main2'; i++) {
    const d = to.pending!;
    const r = applyAction(to, d.kind === 'declareBlockers' ? { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [] } as DecisionAnswer } : { type: 'pass', player: d.player });
    expect(r.error).toBeUndefined();
    events.push(...r.events);
    to = r.state;
  }
  expect(to.turn.step).toBe('main2');
  return { from, to, events };
}

const lit = (c: HTMLElement): string => c.querySelector('.phase-step.is-current .step-long')?.textContent ?? '';
const band = (c: HTMLElement): string => c.querySelector('.center-step')?.textContent ?? '';

afterEach(() => setPlayingStep(null, null));

describe('the step bar while a change plays combat damage on the old board', () => {
  it('names the damage step during the blow, and lets the new view take over', () => {
    const { from, to, events } = combatChange('Grizzly Bears');
    const v = viewFor(from, 'p1');
    expect(v.turn.step).not.toBe('combatDamage');
    const plan = planBatch(events, v, viewFor(to, 'p1'));
    const i = plan.a.findIndex((x) => x.kind === 'combat');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(plan.during?.[i]).toEqual({ step: 'combatDamage' });

    const r = render(<GameBoard view={v} />);
    const before = lit(r.container);
    expect(before).not.toBe('Damage');
    rtl(() => setPlayingStep(v, plan.during![i]!));
    expect(lit(r.container)).toBe('Damage');
    expect(band(r.container)).toBe('Damage');
    // The note belongs to the view it plays on: the next view is shown as it is.
    const after = viewFor(to, 'p1');
    expect(playingStepOn(after)).toBeNull();
    r.rerender(<GameBoard view={after} />);
    expect(lit(r.container)).toBe(shownStepLabel(after, null));
    rtl(() => setPlayingStep(null, null));
    r.rerender(<GameBoard view={v} />);
    expect(lit(r.container)).toBe(before);
  });

  it('names the first-strike and the regular damage step apart (CR 510.4)', () => {
    const { from, to, events } = combatChange('Fencing Ace');
    const v = viewFor(from, 'p1');
    const plan = planBatch(events, v, viewFor(to, 'p1'));
    const steps = plan.a.flatMap((x, i) => (x.kind === 'combat' ? [plan.during?.[i] ?? null] : []));
    expect(steps).toEqual([
      { step: 'combatDamage', damage: 'first' },
      { step: 'combatDamage', damage: 'regular' },
    ]);
    expect(steps.map((p) => shownStepLabel(v, p))).toEqual(['First-strike damage', 'Regular damage']);
    expect(steps.map((p) => shownStepLabel(v, p, true))).toEqual(['FS', 'Reg']);
  });

  it('keeps naming the last step of the old turn while the next turn plays inside the same change', () => {
    const { from, to, events } = combatChange('Grizzly Bears');
    const v = viewFor(from, 'p1');
    const more: GameEvent[] = [
      ...events,
      { type: 'turnBegan', turn: to.turn.number + 1, activePlayer: 'p2' },
      { type: 'stepBegan', step: 'upkeep', activePlayer: 'p2' },
      { type: 'lifeChanged', player: 'p2', delta: -1, life: 10 },
    ];
    const plan = planBatch(more, v, viewFor(to, 'p1'));
    expect(plan.a.at(-1)?.kind).toBe('life');
    expect(plan.during?.at(-1)?.step).toBe('main2');
  });

  it('leaves a change with no new step alone', () => {
    const { from, events } = combatChange('Grizzly Bears');
    const v = viewFor(from, 'p1');
    const plan = planBatch(events.filter((e) => e.type !== 'stepBegan'), v, v);
    expect(plan.during?.every((p) => p === null)).toBe(true);
  });
});
