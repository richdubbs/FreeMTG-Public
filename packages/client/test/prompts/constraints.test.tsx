/**
 * The prompts keep OK off for answers the engine refuses: the optional constraints a decision carries beyond min and max (a total, card types, "none or
 * exactly N" modes, trample over planeswalkers, attack and block restrictions).
 */
import { screen } from '@testing-library/react';
import type { AssignDamageDecision, Decision, DeclareAttackersDecision, DeclareBlockersDecision, GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { assignmentProblem, attackProblem, blockProblem } from '../../src/prompts/combat';
import { click, findAll, renderPrompt, scenario, tweak } from './harness';

const okButton = (name: string | RegExp = 'OK') => screen.getByRole('button', { name }) as HTMLButtonElement;

/** A board with three Grizzly Bears for p1, and `decision` pending (shown only: never answered). */
function asked(make: (bears: string[]) => Decision): { s: GameState; bears: string[] } {
  const base = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] } });
  const bears = findAll(base, 'Grizzly Bears', 'battlefield', 'p1');
  const s = tweak(base, (t) => {
    t.pending = make(bears);
  });
  return { s, bears };
}

describe('chooseObjects with a total limit and card types (CR 608.2d, 205.2a)', () => {
  it('OK waits for a set whose total keeps the limit; the running total is shown', async () => {
    const { s, bears } = asked((b) => ({
      kind: 'chooseObjects', id: 'd1', player: 'p1', prompt: 'Choose up to two with total mana value 3 or less.', options: b, min: 0, max: 2,
      limit: { stat: 'manaValue', op: '<=', value: 3, values: { [b[0]!]: 2, [b[1]!]: 2, [b[2]!]: 1 } },
    }));
    renderPrompt(s);
    expect(okButton().disabled).toBe(false);
    await click(`Board ${bears[0]}`);
    expect(screen.getByText(/Total mana value: 2 \(must be at most 3\)/)).toBeTruthy();
    expect(okButton().disabled).toBe(false);
    await click(`Board ${bears[1]}`);
    expect(screen.getByText(/Total mana value: 4/)).toBeTruthy();
    expect(okButton().disabled).toBe(true);
    await click(`Board ${bears[1]}`);
    await click(`Board ${bears[2]}`);
    expect(okButton().disabled).toBe(false);
  });

  it('OK waits for enough card types among a nonempty set', async () => {
    const { s, bears } = asked((b) => ({
      kind: 'chooseObjects', id: 'd1', player: 'p1', prompt: 'Choose any number with two card types among them.', options: b, min: 0, max: 3,
      typesAtLeast: { n: 2, types: Object.fromEntries(b.map((id) => [id, ['Creature']])) },
    }));
    renderPrompt(s);
    expect(okButton().disabled).toBe(false);
    await click(`Board ${bears[0]}`);
    expect(okButton().disabled).toBe(true);
  });
});

describe('chooseOption "you may choose two" (noneOrAll, CR 700.2)', () => {
  it('OK with no mode or exactly two, not with one', async () => {
    const { s } = asked(() => ({
      kind: 'chooseOption', id: 'd1', player: 'p1', prompt: 'Choose 0 to 2 modes for Test Dragon.', min: 0, max: 2, noneOrAll: true,
      options: [{ id: '0', label: 'Draw a card' }, { id: '1', label: 'Gain 2 life' }, { id: '2', label: 'Scry 1' }],
    }));
    renderPrompt(s);
    expect(screen.getByText(/Choose none or exactly 2/)).toBeTruthy();
    expect(okButton().disabled).toBe(false);
    await click(/Draw a card/);
    expect(okButton().disabled).toBe(true);
    await click(/Gain 2 life/);
    expect(okButton().disabled).toBe(false);
  });
});

describe('assignDamage with trample over planeswalkers (CR 702.19c)', () => {
  it('refuses damage on the planeswalker attacked while a blocker is short of lethal', () => {
    const d: AssignDamageDecision = {
      kind: 'assignDamage', id: 'd1', player: 'p1', prompt: 'Assign damage.', attacker: 'a', amount: 5, canTrample: true,
      recipients: [{ id: 'b1', lethal: 2 }, { id: 'pw', lethal: 3, attacked: true }, { id: 'p2', lethal: 0, trampleTarget: true }],
    };
    expect(assignmentProblem(d, { b1: 0, pw: 5, p2: 0 })).toMatch(/planeswalker it attacks/);
    expect(assignmentProblem(d, { b1: 2, pw: 3, p2: 0 })).toBeNull();
    expect(assignmentProblem(d, { b1: 5, pw: 0, p2: 0 })).toBeNull();
  });
});

describe('attack and block restrictions (CR 506.5, 508.1b-c, 509.1b)', () => {
  const name = (id: string) => id.toUpperCase();
  const attackers = (candidates: DeclareAttackersDecision['candidates'], more: Partial<DeclareAttackersDecision> = {}): DeclareAttackersDecision =>
    ({ kind: 'declareAttackers', id: 'd1', player: 'p1', prompt: 'Declare attackers.', candidates, ...more }) as DeclareAttackersDecision;
  it('allAttack, onlyAlone, onlyWithOthers and onlyWith (with a count)', () => {
    expect(attackProblem(attackers([{ id: 'a', defenders: ['p2'] }, { id: 'b', defenders: ['p2'] }], { allAttack: true }), ['a'], name)).toMatch(/B attacks/);
    expect(attackProblem(attackers([{ id: 'a', defenders: ['p2'] }, { id: 'b', defenders: ['p2'] }], { allAttack: true }), ['a', 'b'], name)).toBeNull();
    expect(attackProblem(attackers([{ id: 'a', defenders: ['p2'], onlyAlone: true }, { id: 'b', defenders: ['p2'] }]), ['a', 'b'], name)).toMatch(/A can only attack alone/);
    expect(attackProblem(attackers([{ id: 'a', defenders: ['p2'], onlyAlone: true }, { id: 'b', defenders: ['p2'] }]), ['a'], name)).toBeNull();
    expect(attackProblem(attackers([{ id: 'a', defenders: ['p2'], onlyWithOthers: true }]), ['a'], name)).toMatch(/can't attack alone/);
    // an attack requirement on it (goaded, Grand Melee) does not lift the restriction: the engine refuses it alone (CR 508.1c-d), so the screen does too
    expect(attackProblem(attackers([{ id: 'a', defenders: ['p2'], onlyWithOthers: true, mustAttack: true }]), ['a'], name)).toMatch(/can't attack alone/);
    expect(attackProblem(attackers([{ id: 'a', defenders: ['p2'], onlyWithOthers: true }], { requirements: [{ id: 'r1', creature: 'a', kind: 'attack', group: ['a'] }] } as never), ['a'], name)).toMatch(/can't attack alone/);
    const conscripts = attackers([{ id: 'a', defenders: ['p2'], onlyWith: ['b', 'c'], onlyWithCount: 2 }, { id: 'b', defenders: ['p2'] }, { id: 'c', defenders: ['p2'] }]);
    expect(attackProblem(conscripts, ['a', 'b'], name)).toMatch(/only if 2 of B, C also attack/);
    expect(attackProblem(conscripts, ['a', 'b', 'c'], name)).toBeNull();
    expect(attackProblem(conscripts, ['b'], name)).toBeNull();
  });

  it('blocks: onlyWithOthers and onlyWith', () => {
    const d = { kind: 'declareBlockers', id: 'd1', player: 'p2', prompt: 'Declare blockers.', needsMultiple: [], candidates: [
      { id: 'x', attackers: ['a'], maxBlocks: 1, onlyWithOthers: true }, { id: 'y', attackers: ['a'], maxBlocks: 1, onlyWith: ['z'] }, { id: 'z', attackers: ['a'], maxBlocks: 1 },
    ] } as unknown as DeclareBlockersDecision;
    expect(blockProblem(d, [{ blocker: 'x', attacker: 'a' }], name)).toMatch(/X can't block alone/);
    expect(blockProblem({ ...d, requirements: [{ id: 'r1', creature: 'x', kind: 'block' }] } as DeclareBlockersDecision, [{ blocker: 'x', attacker: 'a' }], name)).toMatch(/X can't block alone/); // a block requirement (Lure) does not lift it (CR 509.1b-c)
    expect(blockProblem(d, [{ blocker: 'x', attacker: 'a' }, { blocker: 'z', attacker: 'a' }], name)).toBeNull();
    expect(blockProblem(d, [{ blocker: 'y', attacker: 'a' }, { blocker: 'x', attacker: 'a' }], name)).toMatch(/Y can block only if one of Z also blocks/);
    expect(blockProblem(d, [{ blocker: 'y', attacker: 'a' }, { blocker: 'z', attacker: 'a' }], name)).toBeNull();
  });
});
