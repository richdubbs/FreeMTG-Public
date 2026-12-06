/**
 * A spell with two target words (a fight spell: "Target creature you control fights target creature you don't control", CR 601.2c): while the second
 * target is chosen, the prompt names the creature chosen for the first. Real engine game.
 */
import { render } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type ChooseTargetsDecision, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { ChooseTargetsPrompt } from '../../src/prompts/ChoicePrompts';
import { act, answer, find, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, o: Record<string, unknown> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...o } as unknown as OracleCard);
}
const PUNCH = card('Test Punch', 'Sorcery', "Target creature you control fights target creature you don't control.");
const BEARS = card('Grizzly Bears', 'Creature — Bear', '', { power: '2', toughness: '2' });
const GIANT = card('Hill Giant', 'Creature — Giant', '', { power: '3', toughness: '3' });

const show = (s: GameState) => {
  const view = viewFor(s, 'p1');
  const d = view.pending as ChooseTargetsDecision;
  expect(d.kind).toBe('chooseTargets');
  return render(<ChooseTargetsPrompt d={d} view={view} legal={[]} answer={() => {}} act={() => {}} busy={false} />);
};

describe('targets chosen earlier', () => {
  it('the second target question of a fight spell says which creature was chosen first; the first question says nothing of it', () => {
    let s: GameState = scenario([], { p1: { hand: ['Test Punch'], battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] }, defs: [PUNCH, BEARS, GIANT] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Punch', 'hand', 'p1') });
    const first = show(s);
    expect(first.container.querySelector('[aria-label="Chosen already"]')).toBeNull();
    first.unmount();
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield', 'p1') }] });
    const { container } = show(s);
    expect(container.querySelector('[aria-label="Chosen already"]')!.textContent).toBe('Chosen already: Grizzly Bears (target creature you control).');
  });
});
