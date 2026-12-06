/**
 * The command pile beside each player's piles says in visible words what it holds (its pile name is for screen readers only): "Emblem" / "Emblems",
 * "Dungeon", or "Command zone" for a mix; the same words for both players, under the owner's piles.
 */
import { cleanup, render } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { commandPileCaption } from '../../src/board/PlayerPanel';
import { answer, castAuto, passBoth, scenario } from '../../../engine/test/m3/scenario';

afterEach(cleanup);

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DELVER = card('Test Delver', 'Creature — Human', 'When Test Delver enters, venture into the dungeon.', ['1', '1']);
const RINGER = card('Test Ringer', 'Creature — Human', 'When Test Ringer enters, the Ring tempts you.', ['1', '1']);
const BOON = card('Test Boon', 'Sorcery', 'You get an emblem with "Creatures you control get +1/+0."');

/** Casts each named card from p1's hand in turn and resolves everything (Dungeon of the Mad Mage when asked; nothing chosen otherwise). */
function play(...names: string[]): GameState {
  let s = scenario([], { p1: { hand: names }, defs: [DELVER, RINGER, BOON] });
  for (const name of names) {
    s = castAuto(s, name);
    for (let i = 0; i < 14 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const p = s.pending as { kind: string; options?: { id: string }[] } | undefined;
      if (p?.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [p.options!.find((o) => o.id === 'Dungeon of the Mad Mage')?.id ?? p.options![0]!.id] } as DecisionAnswer);
      else if (p && p.kind !== 'priority') s = answer(s, { kind: 'chooseObjects', ids: [] } as DecisionAnswer);
      else s = passBoth(s);
    }
  }
  return s;
}

function captions(s: GameState, viewer: 'p1' | 'p2'): string[] {
  const { container, unmount } = render(<GameBoard view={viewFor(s, viewer)} />);
  const out = [...container.querySelectorAll('.piles[data-player-id="p1"] .command-pile-caption')].map((e) => e.textContent ?? '');
  expect(container.querySelectorAll('.piles[data-player-id="p2"] .command-pile-caption')).toHaveLength(0);
  unmount();
  return out;
}

describe('the command pile says what it holds', () => {
  it('The Ring alone: "Emblem", for its owner and for the opponent', () => {
    const s = play('Test Ringer');
    for (const viewer of ['p1', 'p2'] as const) expect(captions(s, viewer)).toEqual(['Emblem']);
  }, 120_000);

  it('The Ring and an emblem from a spell: "Emblems"; with a dungeon as well: "Command zone"; a dungeon alone: "Dungeon"', () => {
    const s = play('Test Ringer', 'Test Boon');
    expect(captions(s, 'p2')).toEqual(['Emblems']);
    const mixed = play('Test Ringer', 'Test Delver');
    expect(captions(mixed, 'p2')).toEqual(['Command zone']);
    const dungeon = play('Test Delver');
    expect(captions(dungeon, 'p1')).toEqual(['Dungeon']);
    const v = viewFor(dungeon, 'p2');
    expect(commandPileCaption(v, v.zones.command)).toBe('Dungeon');
  }, 120_000);
});
