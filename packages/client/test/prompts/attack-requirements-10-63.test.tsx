/**
 * Attack and block requirements the screen can't let through (CR 508.1c-d, 509.1b-c):
 *  - a declaration that obeys fewer requirements than the engine asks for is refused by the engine, so "No attacks" is not offered after Clear (as on the
 *    block screen);
 *  - Mogg Flunkies ("can't attack or block alone") alone under Grand Melee: the most requirements that can be obeyed is 0, so it is not marked "must attack" /
 *    "must block", and a lone attack or block with it is refused on the screen, as the engine refuses it.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { compileCard, type DeclareAttackersDecision, type DeclareBlockersDecision, type ObjectId, type OracleCard } from '@openmtg/engine';
import { attackProblem, blockProblem } from '../../src/prompts/combat';
import { cards } from '../../../engine/test/m6/combat/cards';
import { declareAttackers, find, renderPrompt, scenario, toDeclareAttackers, toDeclareBlockers, click } from './harness';

const GRAND_MELEE = compileCard({ layout: 'normal', name: 'Grand Melee', mana_cost: '{3}{R}', type_line: 'Enchantment', oracle_text: 'All creatures attack each combat if able.\nAll creatures block each combat if able.', colors: ['R'] } as OracleCard);
const defs = [...cards('Goblin Brigand', 'Mogg Flunkies'), GRAND_MELEE];
const primary = () => document.querySelector('.button-primary') as HTMLButtonElement;

describe('attack and block requirements on the declare screens', () => {
  it('CR 508.1d: after Clear, "No attacks" (fewer requirements obeyed than the engine asks for) is not offered; the warning says why', async () => {
    const s = toDeclareAttackers(scenario(['Grizzly Bears'], { defs, p1: { battlefield: [{ name: 'Goblin Brigand', since: 0 }, { name: 'Goblin Brigand', since: 0 }] } }));
    const { conn } = renderPrompt(s);
    expect(primary().textContent).toBe('Attack with 2');
    expect(primary().disabled).toBe(false);
    await click('Clear');
    expect(primary().textContent).toBe('No attacks');
    expect(primary().disabled).toBe(true);
    expect(screen.getByRole('group', { name: 'Requirements' }).textContent).toContain('obeys 0 of the 2 requirements it must obey');
    await click('Attack with all');
    expect(primary().disabled).toBe(false);
    expect(conn.errors).toEqual([]);
  });

  it('CR 508.1c-d: Mogg Flunkies alone under Grand Melee obeys 0 requirements: not marked "must attack", No attacks is accepted, a lone attack is refused', async () => {
    const s = toDeclareAttackers(scenario(['Grizzly Bears'], { defs, p1: { battlefield: [{ name: 'Mogg Flunkies', since: 0 }, 'Grand Melee'] } }));
    const d = s.pending as DeclareAttackersDecision;
    const flunkies = find(s, 'Mogg Flunkies', 'battlefield');
    expect(d.mustObey).toBe(0);
    expect(d.candidates.find((c) => c.id === flunkies)?.mustAttack).toBe(true);
    expect(attackProblem(d, [flunkies], () => 'Mogg Flunkies')).toBe("Mogg Flunkies can't attack alone.");
    const { conn } = renderPrompt(s);
    expect(screen.getByRole('button', { name: `Board ${flunkies}` }).getAttribute('data-mark')).not.toBe('must attack');
    expect(primary().textContent).toBe('No attacks');
    expect(primary().disabled).toBe(false);
    await click('Attack with all');
    expect(primary().disabled).toBe(true);
    expect(screen.getByText("Mogg Flunkies can't attack alone.")).toBeTruthy();
    expect(conn.errors).toEqual([]);
  });

  it('CR 509.1b-c: Mogg Flunkies alone under Grand Melee is not marked "must block" and can\'t be declared as the only blocker', async () => {
    let s = scenario(['Grizzly Bears'], { defs, p1: { battlefield: [{ name: 'Goblin Brigand', since: 0 }] }, p2: { battlefield: ['Mogg Flunkies', 'Grand Melee'] } });
    s = toDeclareAttackers(s);
    s = declareAttackers(s, [[find(s, 'Goblin Brigand', 'battlefield', 'p1') as ObjectId]]);
    s = toDeclareBlockers(s);
    const d = s.pending as DeclareBlockersDecision;
    const flunkies = find(s, 'Mogg Flunkies', 'battlefield', 'p2');
    expect(d.mustObey).toBe(0);
    expect(blockProblem(d, [{ blocker: flunkies, attacker: find(s, 'Goblin Brigand', 'battlefield', 'p1') }], () => 'Mogg Flunkies')).toBe("Mogg Flunkies can't block alone.");
    renderPrompt(s);
    expect(screen.getByRole('button', { name: `Board ${flunkies}` }).getAttribute('data-mark')).not.toBe('must block');
    expect(primary().textContent).toMatch(/No blocks/);
    expect(primary().disabled).toBe(false);
  });
});
