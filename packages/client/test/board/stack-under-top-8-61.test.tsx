/**
 * The respond question with more than one object on the stack: a trigger on top (prowess) names only itself, so the question also says what waits under
 * it (CR 405.5), the spell a counterspell would aim at.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { underTopText } from '../../src/prompts/PriorityPrompt';
import { act, answer, find, renderPrompt, scenario } from '../prompts/harness';

const shock = compileCard({
  name: 'Test Under Shock', oracle_id: '00000000-0000-4000-8000-0000000086a1', layout: 'normal', type_line: 'Instant', mana_cost: '{R}',
  oracle_text: 'Test Under Shock deals 2 damage to any target.',
} as OracleCard);
const monk = compileCard({
  name: 'Test Under Monk', oracle_id: '00000000-0000-4000-8000-0000000086a2', layout: 'normal', type_line: 'Creature — Human Monk', mana_cost: '{R}',
  oracle_text: 'Whenever you cast a noncreature spell, Test Under Monk gets +1/+1 until end of turn.', power: '1', toughness: '2',
} as OracleCard);

/** Bob, with the monk out, casts the Shock at Alice; the monk's trigger goes on the stack above it; Alice has priority. */
function shockUnderTrigger(): GameState {
  let s = scenario(['Mountain', 'Island'], { defs: [shock, monk], p1: { battlefield: ['Island'] }, p2: { hand: ['Test Under Shock'], battlefield: ['Test Under Monk', 'Mountain'] } });
  s = act(s, { type: 'pass', player: 'p1' });
  s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Under Shock', 'hand', 'p2') });
  s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  for (let i = 0; i < 6 && s.pending?.player === 'p2'; i++) s = s.pending.kind === 'priority' ? act(s, { type: 'pass', player: 'p2' }) : answer(s, { kind: 'skip' } as never);
  return s;
}

describe('what waits under the top of the stack', () => {
  it("a trigger over the other player's spell: the question names the spell under it", () => {
    const s = shockUnderTrigger();
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    expect(s.zones.stack.length).toBe(2);
    const view = viewFor(s, 'p1');
    expect(underTopText(view)).toBe("Under it: Test Under Shock (Bob's), targeting you.");
    renderPrompt(s);
    expect(document.querySelector('.prompt-stack-top')).toBeNull();
    expect(document.querySelector('.prompt-stack-under')?.textContent).toBe("Under it: Test Under Shock (Bob's), targeting you.");
  });

  it('one object on the stack: no such line', () => {
    let s = shockUnderTrigger();
    // the trigger resolves; the Shock is alone
    s = act(s, { type: 'pass', player: 'p1' });
    for (let i = 0; i < 6 && s.pending?.player === 'p2'; i++) s = act(s, { type: 'pass', player: 'p2' });
    expect(s.zones.stack.length).toBe(1);
    expect(underTopText(viewFor(s, 'p1'))).toBeNull();
    renderPrompt(s);
    expect(document.querySelector('.prompt-stack-under')).toBeNull();
  });
});
