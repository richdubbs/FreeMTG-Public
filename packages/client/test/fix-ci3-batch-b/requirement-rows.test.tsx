/**
 * CR 508.1d: several permanents of one name each make the same requirement of one creature ("Other Goblin creatures you control attack each combat if able",
 * three of them): the requirements list shows one row for them with how many there are, not identical rows that can't be told apart.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { creature, renderPrompt, scenario, toDeclareAttackers } from '../prompts/harness';

const RABBLE = creature('Test Rabble', ['2', '2'], 'Other Goblin creatures you control attack each combat if able.', '{2}', 'Creature — Goblin');
const GOBLIN = creature('Test Goblin', ['1', '1'], '', '{1}', 'Creature — Goblin');

describe('the requirements list (CR 508.1d)', () => {
  it('three Test Rabbles make the same requirement of Test Goblin: one row, "Test Rabble ×3"', () => {
    let s = scenario([], { p1: { battlefield: ['Test Rabble', 'Test Rabble', 'Test Rabble', 'Test Goblin'] }, defs: [RABBLE, GOBLIN] });
    s = toDeclareAttackers(s);
    const reqs = (s.pending as { requirements?: { creature: string }[] }).requirements ?? [];
    const goblin = Object.values(s.objects).find((o) => s.defs[o.defId]?.name === 'Test Goblin')!.id;
    expect(reqs.filter((r) => r.creature === goblin)).toHaveLength(3);
    renderPrompt(s);
    const list = screen.getByRole('group', { name: /^Requirements/ });
    const rows = [...list.querySelectorAll('li')].map((li) => li.textContent ?? '');
    const goblinRows = rows.filter((t) => t.includes('Test Goblin'));
    expect(goblinRows).toHaveLength(1);
    expect(goblinRows[0]).toContain('(Test Rabble ×3,');
    expect(new Set(rows).size).toBe(rows.length); // no two rows read the same
  });
});
