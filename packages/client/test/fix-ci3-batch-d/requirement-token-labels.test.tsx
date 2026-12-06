/**
 * CR 508.1d, 702.141a: encore's token copies read alike; each must attack another player. The requirement list leads each line with the token's label (the
 * same "#1" / "#2" as its chips), so the player can see which token must attack which player.
 */
import { render, screen } from '@testing-library/react';
import type { DeclareAttackersDecision } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { RequirementHint } from '../../src/prompts/CombatPrompts';

const req = (id: string, creature: string, player: string) => ({ id, creature, kind: 'attack', player, sourceName: 'Tenacious Underdog', text: `Tenacious Underdog attacks ${player} if able.` });

describe('CR 508.1d: requirements of creatures that read alike', () => {
  it('each line names its token', () => {
    const d = { kind: 'declareAttackers', player: 'p1', prompt: '', requirements: [req('r1', 'a', 'Player 2'), req('r2', 'b', 'Player 3')], mustObey: 2 } as unknown as DeclareAttackersDecision;
    render(<RequirementHint d={d} decl={{ attacks: [] }} names={{ a: 'Tenacious Underdog (token copy) #1', b: 'Tenacious Underdog (token copy) #2' }} />);
    const items = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(items[0]).toContain('Tenacious Underdog (token copy) #1: Tenacious Underdog attacks Player 2 if able.');
    expect(items[1]).toContain('Tenacious Underdog (token copy) #2: Tenacious Underdog attacks Player 3 if able.');
  });
  it('negative: creatures with their own names are not led by their label', () => {
    const d = { kind: 'declareAttackers', player: 'p1', prompt: '', requirements: [req('r1', 'a', 'Player 2'), { ...req('r2', 'b', 'Player 3'), text: 'Goblin Brigand attacks each combat if able.' }], mustObey: 2 } as unknown as DeclareAttackersDecision;
    render(<RequirementHint d={d} decl={{ attacks: [] }} names={{ a: 'Tenacious Underdog', b: 'Goblin Brigand' }} />);
    const items = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(items[0]!.startsWith('○ Tenacious Underdog attacks')).toBe(true);
  });
});
