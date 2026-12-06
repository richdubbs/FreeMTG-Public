/**
 * Game-wide marks that are not on a card, as visible text: the dungeon a player's venture marker is in on their disc (CR 309.4), the room's effect and the
 * rooms it can move to next in the dungeon card's zoom (CR 309.5a), and what the Ring-bearer gets from The Ring emblem now (CR 701.54c).
 */
import { render, screen } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { ringBearerRule, statusLines } from '../../src/cards/objectStatus';
import { answer, castAuto, find, passBoth, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DELVER = card('Test Delver', 'Creature — Human', 'When Test Delver enters, venture into the dungeon.', ['1', '1']);
const ADVENTURER = card('Test Adventurer', 'Creature — Human', 'When Test Adventurer enters, you take the initiative.', ['2', '2']);
const RINGER = card('Test Ringer', 'Creature — Human', 'When Test Ringer enters, the Ring tempts you.', ['1', '1']);

/** Casts `name` from p1's hand and resolves everything, entering Dungeon of the Mad Mage when asked and finding nothing in a library search. */
function enter(name: string): GameState {
  let s = castAuto(scenario([], { p1: { hand: [name] }, defs: [DELVER, ADVENTURER, RINGER] }), name);
  for (let i = 0; i < 14 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
    const p = s.pending as { kind: string; options?: { id: string }[] } | undefined;
    if (p?.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [p.options!.find((o) => o.id === 'Dungeon of the Mad Mage')?.id ?? p.options![0]!.id] } as DecisionAnswer);
    else if (p && p.kind !== 'priority') s = answer(s, { kind: 'chooseObjects', ids: [] } as DecisionAnswer);
    else s = passBoth(s);
  }
  return s;
}
const dungeonId = (s: GameState) => s.zones.command.find((id) => s.objects[id]?.defId.startsWith('dungeon:'))!;

describe('the dungeon and its venture marker, for both players', () => {
  it('the disc names the dungeon before the room (Dungeon of the Mad Mage, Yawning Portal)', () => {
    const s = enter('Test Delver');
    for (const viewer of ['p1', 'p2'] as const) {
      const { container, unmount } = render(<GameBoard view={viewFor(s, viewer)} />);
      expect(container.querySelector('.stat-dungeon')?.textContent).toBe('Mad Mage: Yawning Portal');
      unmount();
    }
  }, 120_000);
  it("the dungeon card's zoom says the room's effect and where the marker goes next", () => {
    const s = enter('Test Delver');
    for (const viewer of ['p1', 'p2'] as const) {
      const v = viewFor(s, viewer);
      const [line] = statusLines(v, v.objects[dungeonId(s)]!);
      expect(line?.text).toBe('Venture marker on Yawning Portal (room 1 of 9): You gain 1 life.');
      expect(line?.rule).toBe('CR 309.5a: next venture moves to Dungeon Level (Scry 1.)');
    }
  }, 120_000);
  it('a branching room lists both paths, and the initiative shows Undercity by name', () => {
    let s = enter('Test Delver');
    s.objects[dungeonId(s)]!.ventureRoom = 1; // Dungeon Level
    const v = viewFor(s, 'p2');
    expect(statusLines(v, v.objects[dungeonId(s)]!)[0]?.rule).toMatch(/^CR 309\.5a: next venture moves to Goblin Bazaar \(Create a Treasure token\.\) or Twisted Caverns \(/);
    s = enter('Test Adventurer');
    const { container } = render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(container.querySelector('.stat-dungeon')?.textContent).toBe('Undercity: Secret Entrance');
    expect(screen.getByText('Secret Entrance')).toBeTruthy();
  }, 120_000);
});

describe('the Ring-bearer says what The Ring emblem gives it now (CR 701.54c)', () => {
  it('after one temptation: the first ability, and what the next temptation adds', () => {
    const s = enter('Test Ringer');
    const id = find(s, 'Test Ringer', 'battlefield', 'p1');
    for (const viewer of ['p1', 'p2'] as const) {
      const v = viewFor(s, viewer);
      const ring = statusLines(v, v.objects[id]!).find((l) => l.key === 'ring');
      expect(ring?.rule).toBe("CR 701.54c: The Ring emblem gives it 1 of 4: it is legendary and can't be blocked by creatures with greater power; when the Ring tempts again: whenever it attacks, its controller draws a card, then discards a card");
    }
  }, 120_000);
  it('at four temptations or more: all four abilities, nothing more to come', () => {
    expect(ringBearerRule(6)).toMatch(/gives it 4 of 4: .*each opponent loses 3 life$/);
    expect(ringBearerRule(2)).toContain('when the Ring tempts again: whenever it becomes blocked by a creature');
  });
});
