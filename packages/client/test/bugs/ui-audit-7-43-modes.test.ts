/**
 * The priority prompt's line about the spell on top of the stack lists its chosen modes (CR 700.2) without each mode's own full stop, so the line reads on
 * ("..., targeting you." / "... life. It resolves ...") without ". ," or "..".
 */
import { describe, expect, it } from 'vitest';
import { viewFor } from '@openmtg/engine';
import { topOfStackText } from '../../src/prompts/PriorityPrompt';
import { stackItems } from '../../src/board/model';
import { act, answer, find, scenario } from '../prompts/harness';
import { card } from '../../../engine/test/cloud/r3-cost/support';

const COMMAND = card('Kolaghan\'s Command', 'Instant', 'Choose two —\n• Return target creature card from your graveyard to your hand.\n• Target player discards a card.\n• Destroy target artifact.\n• Kolaghan\'s Command deals 2 damage to any target.', '{1}{B}{R}');

describe('the top of the stack with chosen modes', () => {
  it('Bob\'s Kolaghan\'s Command: the modes read as one line with its targets', () => {
    let s = scenario(['Swamp', 'Mountain'], { p2: { hand: ['Kolaghan\'s Command'], battlefield: ['Swamp', 'Mountain', 'Mountain'] }, defs: [COMMAND] });
    s = act(s, { type: 'pass', player: 'p1' });
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Kolaghan\'s Command', 'hand', 'p2') });
    while (s.pending && s.pending.kind !== 'priority') {
      const d = s.pending;
      if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: ['1', '3'] });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
      else s = answer(s, { kind: 'payCost', auto: true });
    }
    const view = viewFor(s, 'p1');
    const top = stackItems(view)[0]!;
    expect(top.chosenModes).toEqual(['Target player discards a card.', 'Kolaghan\'s Command deals 2 damage to any target.']);
    expect(topOfStackText(view, top.id)).toBe('Kolaghan\'s Command (Bob\'s), chosen: Target player discards a card / Kolaghan\'s Command deals 2 damage to any target, targeting you, you');
  });
});
