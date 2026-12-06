/**
 * Game objects outside the battlefield, shown as visible text (the app shows no hover text): a dungeon card in the command zone names the room its venture
 * marker is on and what the next venture does (CR 309.4-309.7), the player's disc names the dungeons they completed (CR 309.7), and a face-down hidden
 * agenda conspiracy shows its owner, and only its owner, the name they secretly chose (CR 702.106a).
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { applyAction, compileCard, createGame, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { answer, castAuto, passBoth, scenario } from '../../../engine/test/m3/scenario';
import { compiledDefs } from '../../../engine/test/fixtures';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const NADAAR = card('Nadaar, Selfless Paladin', 'Legendary Creature — Dragon Knight', "Vigilance\nWhenever Nadaar enters or attacks, venture into the dungeon. (Enter the first room or advance to the next room.)\nOther creatures you control get +1/+1 as long as you've completed a dungeon.", ['3', '3']);

/** Alice casts Nadaar and enters Dungeon of the Mad Mage (Yawning Portal). */
function ventured(): GameState {
  let s = castAuto(scenario([], { p1: { hand: ['Nadaar, Selfless Paladin'] }, defs: [NADAAR] }), 'Nadaar, Selfless Paladin');
  for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
    s = s.pending?.kind === 'chooseOption' ? answer(s, { kind: 'chooseOption', ids: ['Dungeon of the Mad Mage'] }) : passBoth(s);
  }
  return s;
}
function commandPile(s: GameState, viewer: 'p1' | 'p2'): HTMLElement {
  render(<GameBoard view={viewFor(s, viewer)} />);
  fireEvent.click(screen.getByRole('button', { name: /Alice's command/ }));
  return screen.getByRole('dialog');
}

describe('a dungeon in the command zone: the venture marker and the next venture (CR 309.4-309.7)', () => {
  const s = ventured();
  const dungeon = s.zones.command.find((id) => s.objects[id]!.defId === 'dungeon:Dungeon of the Mad Mage')!;
  it('both players see the room the marker is on and where the next venture goes', () => {
    expect(s.objects[dungeon]!.ventureRoom ?? 0).toBe(0);
    for (const viewer of ['p1', 'p2'] as const) {
      const pile = commandPile(s, viewer);
      expect(within(pile).getByText('Venture marker: Yawning Portal (You gain 1 life)')).toBeTruthy();
      expect(within(pile).getByText('Next venture: Dungeon Level (Scry 1)')).toBeTruthy();
      document.body.innerHTML = '';
    }
  });
  it('two arrows: the next venture is a choice of rooms', () => {
    const t = structuredClone(s);
    t.objects[dungeon]!.ventureRoom = 1;
    expect(within(commandPile(t, 'p2')).getByText('Next venture: choose Goblin Bazaar (Create a Treasure token) or Twisted Caverns (Target creature can\'t attack until your next turn)')).toBeTruthy();
    document.body.innerHTML = '';
  });
  it('the bottommost room says the dungeon is about to be completed', () => {
    const t = structuredClone(s);
    t.objects[dungeon]!.ventureRoom = 8;
    const pile = commandPile(t, 'p1');
    expect(within(pile).getByText(/^Venture marker: Mad Wizard's Lair \(Draw three cards/)).toBeTruthy();
    expect(within(pile).getByText(/^Last room: the dungeon is completed/)).toBeTruthy();
    document.body.innerHTML = '';
  });
  it('the disc names the completed dungeons, not only their number', () => {
    const t = structuredClone(s);
    t.designations.completedDungeons = { p1: ['Tomb of Annihilation', 'Lost Mine of Phandelver'] };
    render(<GameBoard view={viewFor(t, 'p2')} />);
    expect(screen.getByText('Dungeons 2: Tomb of Annihilation, Lost Mine of Phandelver')).toBeTruthy();
    document.body.innerHTML = '';
  });
});

describe('a face-down hidden agenda conspiracy (CR 702.106a)', () => {
  const AGENDA = compileCard({ name: 'Test Agenda', layout: 'normal', mana_cost: '', type_line: 'Conspiracy', oracle_text: 'Hidden agenda\nCreatures you control with the chosen name have haste.', colors: [], keywords: [] } as unknown as OracleCard);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  let s = createGame({
    seed: 'ha', defs: [...compiledDefs(['Plains']), AGENDA, BEAR],
    players: [
      { name: 'Alice', deck: Array(40).fill('Plains') as string[], stops: { fullControl: true }, conspiracies: ['Test Agenda'] },
      { name: 'Bob', deck: Array(40).fill('Plains') as string[], stops: { fullControl: true } },
    ],
    options: { startingPlayer: 'p1', skipMulligans: true },
  });
  s = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'chooseName', name: 'Test Bear' } }).state;
  it('its owner sees the secretly chosen name; the opponent sees neither name nor card', () => {
    expect(within(commandPile(s, 'p1')).getByText('Secretly named: Test Bear')).toBeTruthy();
    document.body.innerHTML = '';
    const pile = commandPile(s, 'p2');
    expect(pile.textContent).not.toMatch(/Test Bear|Test Agenda|Secretly named/);
    expect(pile.innerHTML).not.toMatch(/Test Bear|Test Agenda/);
    document.body.innerHTML = '';
  });
});
