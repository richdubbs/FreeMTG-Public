/**
 * The ability-word condition of a triggered ability on the stack (board/StackPanel.tsx): the ability carries its text without the ability word, so its
 * intervening "if" (checked again as it resolves, CR 603.4) is matched to its source's "Ferocious —" line. A player deciding whether to respond (kill the
 * big creature) sees whether the trigger would still do anything.
 */
import { cleanup, render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { castAuto, find, pass, passBoth, scenario } from '../../../engine/test/m3/scenario';
import { pointAtStack, stackDetails } from './stack-zoom';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Test Scout', 'Creature — Human Warrior', 'Ferocious — When this creature enters, if you control a creature with power 4 or greater, you gain 2 life.', ['2', '2']),
  card('Test Pilgrim', 'Creature — Human Cleric', 'When this creature enters, if you control a creature with power 4 or greater, you gain 2 life.', ['1', '1']),
  card('Test Giant', 'Creature — Giant', '', ['4', '4']),
  card('Test Kill', 'Instant', 'Destroy target creature.'),
  card('Atarka Beastbreaker', 'Creature — Human Warrior', 'Formidable — {4}{G}: This creature gets +4/+4 until end of turn. Activate only if creatures you control have total power 8 or greater.', ['2', '2']),
  card('Searslicer Goblin', 'Creature — Goblin Warrior', 'Raid — At the beginning of your end step, if you attacked this turn, create a 1/1 red Goblin creature token.', ['2', '1']),
  card('Mardu Heart-Piercer', 'Creature — Human Archer', 'Raid — When this creature enters, if you attacked this turn, this creature deals 2 damage to any target.', ['2', '3']),
];

function toMain(s: GameState): GameState {
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
function toTrigger(s: GameState): GameState {
  for (let i = 0; i < 4 && !s.zones.stack.some((id) => s.objects[id]?.kind === 'ability'); i++) s = pass(s);
  return s;
}

afterEach(cleanup);

/** What the stack says only: the zoom of each card on the table's pile (a card in hand carries its own hint). */
function stackText(s: GameState): string {
  const { container } = render(<GameBoard view={viewFor(s, 'p1')} cardsMayOverlap />);
  const text = stackDetails(container).map((d) => d.textContent ?? '').join(' ');
  cleanup();
  return text;
}

describe('the condition of a triggered ability on the stack', () => {
  it('CR 603.4: a ferocious enters trigger shows met, then not met once the 4-power creature is destroyed in response', () => {
    let s = toMain(scenario([], { p1: { battlefield: ['Test Giant'], hand: ['Test Scout'] }, p2: { hand: ['Test Kill'] }, defs: DEFS }));
    s = toTrigger(castAuto(s, 'Test Scout'));
    expect(s.zones.stack.some((id) => s.objects[id]?.kind === 'ability')).toBe(true);
    render(<GameBoard view={viewFor(s, 'p2')} />);
    pointAtStack();
    expect(screen.getAllByText('Ferocious: met (Alice controls a creature with power 4)').length).toBeGreaterThan(0);
    cleanup();

    s = pass(s); // Alice passes; Bob destroys the Giant in response
    const giant = find(s, 'Test Giant', 'battlefield', 'p1');
    s = castAuto(s, 'Test Kill', { player: 'p2', answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: giant }] } as DecisionAnswer] });
    s = pass(pass(s));
    expect(s.zones.battlefield.includes(giant)).toBe(false);
    expect(s.zones.stack.some((id) => s.objects[id]?.kind === 'ability')).toBe(true);
    render(<GameBoard view={viewFor(s, 'p1')} />);
    pointAtStack();
    expect(screen.getAllByText('Ferocious: not met (your greatest power is 2, needs 4)').length).toBeGreaterThan(0);
  });

  it('a trigger whose source has no ability-word line gets no hint', () => {
    let s = toMain(scenario([], { p1: { battlefield: ['Test Giant'], hand: ['Test Pilgrim'] }, defs: DEFS }));
    s = toTrigger(castAuto(s, 'Test Pilgrim'));
    expect(s.zones.stack.some((id) => s.objects[id]?.kind === 'ability')).toBe(true);
    render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.queryAllByText(/^Ferocious:/).length).toBe(0);
  });

  it('CR 113.6: a creature spell shows only the conditions read as it enters, not its activated or end-step abilities', () => {
    let s = toMain(scenario([], { p1: { hand: ['Atarka Beastbreaker', 'Searslicer Goblin', 'Mardu Heart-Piercer'] }, defs: DEFS }));
    s = castAuto(s, 'Atarka Beastbreaker');
    expect(stackText(s)).not.toMatch(/Formidable:/);
    s = castAuto(passBoth(s), 'Searslicer Goblin');
    expect(stackText(s)).not.toMatch(/Raid:/);
    s = castAuto(passBoth(s), 'Mardu Heart-Piercer');
    expect(stackText(s)).toMatch('Raid: not met (you have not attacked this turn)');
  });
});
