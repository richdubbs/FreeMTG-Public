/**
 * The target prompt (CR 603.2) says which offered permanents counter the first spell or ability that targets them each turn (Glyph Keeper; the ability
 * Kira, Great Glass-Spinner gives every creature its controller controls), for the caster's own permanents too; once one has been targeted this turn, it is
 * no longer named. Real engine games; real wordings.
 */
import { render, screen } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type ChooseTargetsDecision, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { ChooseTargetsPrompt } from '../../src/prompts/ChoicePrompts';
import { act, answer, find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, o: Record<string, unknown> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...o } as unknown as OracleCard);
}
const DEFS = [
  card('Shock', 'Instant', 'Shock deals 2 damage to any target.'),
  card('Kira, Great Glass-Spinner', 'Legendary Creature — Spirit', 'Flying\nCreatures you control have "Whenever this creature becomes the target of a spell or ability for the first time each turn, counter that spell or ability."', { power: '2', toughness: '2', keywords: ['Flying'] }),
  card('Glyph Keeper', 'Creature — Sphinx', 'Flying\nWhenever this creature becomes the target of a spell or ability for the first time each turn, counter that spell or ability.', { power: '5', toughness: '3', keywords: ['Flying'] }),
  card('Grizzly Bears', 'Creature — Bear', '', { power: '2', toughness: '2' }),
];

function shockPrompt(s: GameState): string | null {
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Shock', 'hand', 'p1') });
  const view = viewFor(s, 'p1');
  const d = view.pending as ChooseTargetsDecision;
  render(<ChooseTargetsPrompt d={d} view={view} legal={[]} answer={() => {}} act={() => {}} busy={false} />);
  return screen.queryByLabelText('Counters the first spell or ability that targets it each turn')?.textContent ?? null;
}

describe('the target prompt names "counter the first spell or ability that targets it each turn"', () => {
  it("Shock: the other player's Glyph Keeper and my own Kira-protected Bears are named; their Bears are not", () => {
    const s = scenario([], { p1: { hand: ['Shock'], battlefield: ['Kira, Great Glass-Spinner', 'Grizzly Bears'] }, p2: { battlefield: ['Glyph Keeper', 'Grizzly Bears'] }, defs: DEFS });
    const line = shockPrompt(s)!;
    expect(line).toBe('Counters the first spell or ability that targets it each turn: Kira, Great Glass-Spinner, Grizzly Bears, Glyph Keeper (Shock is countered: nothing has targeted it yet this turn).');
  });
  it('Glyph Keeper already targeted this turn: not named', () => {
    let s = scenario([], { p1: { hand: ['Shock', 'Shock'] }, p2: { battlefield: ['Glyph Keeper'] }, defs: DEFS });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Shock', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Glyph Keeper', 'battlefield', 'p2') }] });
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.log.map((l) => l.text)).toContain('The ability of Glyph Keeper resolves: Shock is countered.');
    expect(shockPrompt(s)).toBeNull();
  });
});
