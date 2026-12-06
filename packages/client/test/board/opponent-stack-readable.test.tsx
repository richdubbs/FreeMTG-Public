/**
 * The other player's spell on the stack, as the player who must respond reads it: a divided spell says how much each target gets (CR 601.2d), and the
 * priority prompt names whose the top object is and what it targets (CR 601.2c), so nothing the computer chose goes by unseen.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { stackItems } from '../../src/board/model';
import { topOfStackText } from '../../src/prompts/PriorityPrompt';
import { act, answer, find, renderPrompt, scenario } from '../prompts/harness';
import { inStack } from './stack-zoom';

const bolt = compileCard({
  name: 'Test Split Bolt', oracle_id: '00000000-0000-4000-8000-0000000005a1', layout: 'normal', type_line: 'Instant', mana_cost: '{R}',
  oracle_text: 'Test Split Bolt deals 3 damage divided as you choose among one or two targets.',
} as OracleCard);

/** Bob casts the divided bolt at Alice (2) and her Grizzly Bears (1); Alice has priority. */
function boltAtAlice(): GameState {
  let s = scenario(['Grizzly Bears', 'Mountain'], { defs: [bolt], p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Test Split Bolt'], battlefield: ['Mountain'] } });
  s = act(s, { type: 'pass', player: 'p1' });
  s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Split Bolt', 'hand', 'p2') });
  s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }, { kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield', 'p1') }] });
  s = answer(s, { kind: 'chooseDivision', amounts: [2, 1] });
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  while (s.pending?.kind === 'priority' && s.pending.player === 'p2') s = act(s, { type: 'pass', player: 'p2' });
  return s;
}

describe("the other player's divided spell on the stack", () => {
  it('each target chip says its share of the damage', () => {
    const s = boltAtAlice();
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    const view = viewFor(s, 'p1');
    expect(stackItems(view)[0]!.amounts).toEqual([2, 1]);
    render(<GameBoard view={view} />);
    const chips = inStack('.target-chip').map((c) => c.textContent);
    expect(chips).toEqual(['Alice (2)', expect.stringMatching(/^Grizzly Bears.* \(1\)$/)]);
  });

  it('the priority prompt names whose it is and what it does to whom', () => {
    const s = boltAtAlice();
    const view = viewFor(s, 'p1');
    const top = view.zones.stack[view.zones.stack.length - 1]!;
    expect(topOfStackText(view, top)).toMatch(/^Test Split Bolt \(Bob's\), targeting you \(2\), Grizzly Bears.* \(1\)$/);
    renderPrompt(s);
    expect(document.querySelector('.prompt-stack-top')).toBeNull();
  });

  it('a spell with no division shows no amounts', () => {
    const view = structuredClone(viewFor(boltAtAlice(), 'p1'));
    const top = view.zones.stack[view.zones.stack.length - 1]!;
    delete (view.objects[top]!.stack as { division?: unknown }).division;
    expect(stackItems(view)[0]!.amounts).toBeUndefined();
    render(<GameBoard view={view} />);
    expect(inStack('.target-chip').map((c) => c.textContent)).toEqual(['Alice', expect.stringMatching(/^Grizzly Bears[^(]*$/)]);
  });
});

const choice = compileCard({
  name: 'Test Forced Choice', oracle_id: '00000000-0000-4000-8000-0000000005a2', layout: 'normal', type_line: 'Sorcery', mana_cost: '{B}',
  oracle_text: 'An opponent chooses one —\n• You gain 3 life.\n• Each opponent loses 3 life.',
} as OracleCard);

describe('modes an opponent chose (CR 700.2e)', () => {
  it('the stack says who chose them', () => {
    let s = scenario(['Swamp'], { defs: [choice], p2: { hand: ['Test Forced Choice'], battlefield: ['Swamp'] } });
    // Bob's main phase: Alice passes her turn away
    for (let i = 0; i < 200 && !(s.turn.activePlayer === 'p2' && s.turn.step === 'main1' && s.pending?.player === 'p2' && s.pending.kind === 'priority'); i++) {
      s = s.pending?.kind === 'priority' ? act(s, { type: 'pass', player: s.pending.player }) : answer(s, { kind: 'skip' } as never);
    }
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Forced Choice', 'hand', 'p2') });
    for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
      if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (s.pending.kind === 'chooseOption') {
        // the modes are offered to Alice, the opponent who chooses (CR 700.2e)
        expect(s.pending.player).toBe('p1');
        s = answer(s, { kind: 'chooseOption', ids: [s.pending.options[1]!.id] });
      }
      else throw new Error(`unexpected ${s.pending.kind}`);
    }
    const view = viewFor(s, 'p1');
    const item = stackItems(view)[0]!;
    expect(item.chosenModes).toEqual(['Each opponent loses 3 life.']);
    expect(item.modeChooser).toBe('p1');
    render(<GameBoard view={view} />);
    expect(inStack('.stack-modes')[0]?.textContent).toBe('Chosen by Alice: Each opponent loses 3 life.');
    expect(topOfStackText(view, item.id)).toBe("Test Forced Choice (Bob's), chosen by you: Each opponent loses 3 life");
  });
});
