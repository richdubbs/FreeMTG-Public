/**
 * The target prompt (CR 702.21a, 601.2f) says which offered permanents cost extra to target, before the choice: ward {2} and Kopala's "cost {2} more".
 * Real engine games; real wordings (Shock, Waterfall Aerialist, Kopala, Warden of Waves).
 */
import { render, screen } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type ChooseTargetsDecision, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { ChooseTargetsPrompt } from '../../src/prompts/ChoicePrompts';
import { act, find, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, o: Record<string, unknown> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...o } as unknown as OracleCard);
}
const DEFS = [
  card('Shock', 'Instant', 'Shock deals 2 damage to any target.'),
  card('Waterfall Aerialist', 'Creature — Djinn Wizard', 'Flying\nWard {2}', { power: '3', toughness: '1', keywords: ['Flying', 'Ward'] }),
  card('Kopala, Warden of Waves', 'Legendary Creature — Merfolk Wizard', 'Spells your opponents cast that target a Merfolk you control cost {2} more to cast.', { power: '2', toughness: '2' }),
  card('Grizzly Bears', 'Creature — Bear', '', { power: '2', toughness: '2' }),
];

describe('the target prompt names what a target costs extra', () => {
  it('Shock: the ward creature and the Merfolk are named with their cost; nothing for the Bears', () => {
    let s: GameState = scenario([], { p1: { hand: ['Shock'] }, p2: { battlefield: ['Waterfall Aerialist', 'Kopala, Warden of Waves', 'Grizzly Bears'] }, defs: DEFS });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Shock', 'hand', 'p1') });
    const view = viewFor(s, 'p1');
    const d = view.pending as ChooseTargetsDecision;
    expect(d.kind).toBe('chooseTargets');
    render(<ChooseTargetsPrompt d={d} view={view} legal={[]} answer={() => {}} act={() => {}} busy={false} />);
    const line = screen.getByLabelText('Costs extra to target').textContent!;
    expect(line).toBe('Costs extra to target: Waterfall Aerialist (ward: pay {2} or Shock is countered), Kopala, Warden of Waves (Kopala, Warden of Waves: "Spells your opponents cast that target a Merfolk you control cost {2} more to cast.").');
    expect(line).not.toContain('Grizzly Bears');
  });
});
