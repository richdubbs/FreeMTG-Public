/**
 * Counts and ability-word conditions on the stack (board/StackPanel.tsx): a spell or ability whose number is read as it resolves (CR 608.2h) shows the count
 * now, so a player deciding whether to respond (kill the creature, destroy the artifact or land) sees the number it would resolve with. Real card wordings.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { stackConditionMarkers } from '../../src/board/conditions';
import { stackCountMarkers } from '../../src/board/counts';
import { castAuto, pass, scenario } from '../../../engine/test/m3/scenario';
import { pointAtStack } from './stack-zoom';

function card(name: string, cost: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const MERCHANT_TEXT = 'When this creature enters, each opponent loses X life, where X is your devotion to black. You gain life equal to the life lost this way. (Each {B} in the mana costs of permanents you control counts toward your devotion to black.)';
const DEFS = [
  card('Gray Merchant of Asphodel', '{3}{B}{B}', 'Creature — Zombie', MERCHANT_TEXT, ['2', '4']),
  card('Test Merchant', '{0}', 'Creature — Zombie', MERCHANT_TEXT, ['2', '4']),
  card('Test Rogue', '{B}', 'Creature — Human Rogue', '', ['1', '1']),
  card('Test Rock', '{1}', 'Artifact', ''),
  card('Test Blast', '{0}', 'Sorcery', 'You gain 2 life.\nMetalcraft — You gain 4 life instead if you control three or more artifacts.'),
  card('Test Hoof', '{0}', 'Sorcery', 'Creatures you control gain trample and get +X/+X until end of turn, where X is the number of creatures you control.'),
];

function toMain(s: GameState): GameState {
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}

describe('counts and conditions on the stack', () => {
  it('CR 700.5, 608.2h: an enters trigger counting devotion shows the devotion now, for both players', () => {
    let s = toMain(scenario([], { p1: { battlefield: ['Gray Merchant of Asphodel', 'Test Rogue'], hand: ['Test Merchant'] }, defs: DEFS }));
    s = castAuto(s, 'Test Merchant');
    for (let i = 0; i < 4 && !s.zones.stack.some((id) => s.objects[id]?.kind === 'ability'); i++) s = pass(s);
    expect(s.zones.stack.some((id) => s.objects[id]?.kind === 'ability')).toBe(true);
    // B B (Gray Merchant) + B (Rogue); the Test Merchant's own {0} adds nothing
    expect(stackCountMarkers(viewFor(s, 'p1'), MERCHANT_TEXT, 'p1').map((m) => m.text)).toEqual(['Devotion to black: 3']);
    render(<GameBoard view={viewFor(s, 'p2')} />);
    pointAtStack();
    expect(screen.getAllByText('Devotion to black: 3').length).toBeGreaterThan(0);
  });

  it('CR 608.2c: a metalcraft spell on the stack says whether the condition is met now; X counted from creatures', () => {
    let s = toMain(scenario([], { p1: { battlefield: ['Test Rock', 'Test Rock', 'Test Rogue'], hand: ['Test Blast', 'Test Hoof'] }, defs: DEFS }));
    const blast = 'You gain 2 life.\nMetalcraft — You gain 4 life instead if you control three or more artifacts.';
    expect(stackConditionMarkers(viewFor(s, 'p1'), blast, 'p1').map((m) => m.text)).toEqual(['Metalcraft: not met (2 of 3 artifacts you control)']);
    // the opponent reads it as the caster's
    expect(stackConditionMarkers(viewFor(s, 'p2'), blast, 'p1').map((m) => m.text)).toEqual(['Metalcraft: not met (2 of 3 artifacts Alice controls)']);
    s = castAuto(s, 'Test Blast');
    render(<GameBoard view={viewFor(s, 'p1')} />);
    pointAtStack();
    expect(screen.getAllByText('Metalcraft: not met (2 of 3 artifacts you control)').length).toBeGreaterThan(0);
    expect(stackCountMarkers(viewFor(s, 'p1'), 'Creatures you control gain trample and get +X/+X until end of turn, where X is the number of creatures you control.', 'p1').map((m) => m.text)).toEqual(['X = 1 (1 creature you control)']);
  });
});
