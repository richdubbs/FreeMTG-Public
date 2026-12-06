/**
 * A Case's "To solve" condition on the card while it is unsolved (board/conditions.ts, CR 720.3a): how far it is from being met, next to the "Not solved"
 * marker; nothing once it is solved or off the battlefield. Real Case wordings, driven with the real engine.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { conditionMarkers } from '../../src/board/conditions';
import { find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, layout = 'normal'): CardDef {
  return compileCard({ name, layout, mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const DEFS = [
  card('Case of the Locked Hothouse', 'Enchantment — Case', 'You may play an additional land on each of your turns.\nTo solve — You control seven or more lands. (If unsolved, solve at the beginning of your end step.)\nSolved — You may look at the top card of your library any time, and you may play lands and cast creature and enchantment spells from the top of your library.', 'case'),
  card('Case of the Filched Falcon', 'Enchantment — Case', 'When this Case enters, investigate. (Create a Clue token. It\'s an artifact with "{2}, Sacrifice this token: Draw a card.")\nTo solve — You control three or more artifacts. (If unsolved, solve at the beginning of your end step.)\nSolved — {2}{U}, Sacrifice this Case: Put a +1/+1 counter on each of up to four target creatures.', 'case'),
  card('Case of the Crimson Pulse', 'Enchantment — Case', 'When this Case enters, discard a card, then draw two cards.\nTo solve — You have no cards in hand. (If unsolved, solve at the beginning of your end step.)\nSolved — At the beginning of your upkeep, discard your hand, then draw two cards.', 'case'),
  card('Test Land', 'Land', ''),
  card('Test Rock', 'Artifact', ''),
];

function toMain(s: GameState): GameState {
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const texts = (v: GameView, id: ObjectId): string[] => (v.objects[id] ? conditionMarkers(v, v.objects[id]).map((m) => m.text) : []);

describe('Case "To solve" hints', () => {
  it('CR 720.3a: an unsolved Case shows how far its condition is, to both players', () => {
    const s = toMain(scenario([], {
      p1: { battlefield: ['Case of the Locked Hothouse', 'Case of the Filched Falcon', 'Case of the Crimson Pulse', 'Test Land', 'Test Land', 'Test Land', 'Test Land', 'Test Land', 'Test Rock'] },
      p2: { battlefield: ['Test Rock', 'Test Rock'] },
      defs: DEFS,
    }));
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Case of the Locked Hothouse', 'battlefield', 'p1'))).toEqual(['To solve: not met (5 of 7 lands you control)']);
    // the opponent's artifacts don't count; the opponent reads the hint with Alice's name
    expect(texts(v, find(s, 'Case of the Filched Falcon', 'battlefield', 'p1'))).toEqual(['To solve: not met (1 of 3 artifacts you control)']);
    const hand = v.zones.hand['p1']?.length ?? 0;
    expect(texts(v, find(s, 'Case of the Crimson Pulse', 'battlefield', 'p1'))).toEqual([hand === 0 ? 'To solve: met (no cards in your hand)' : `To solve: not met (${hand} card${hand === 1 ? '' : 's'} in your hand)`]);
    expect(texts(viewFor(s, 'p2'), find(s, 'Case of the Locked Hothouse', 'battlefield', 'p1'))).toEqual(['To solve: not met (5 of 7 lands Alice controls)']);
    render(<GameBoard view={v} />);
    expect(screen.getAllByText('To solve: not met (5 of 7 lands you control)').length).toBeGreaterThan(0);
  });

  it('CR 720.3a: met shows "met"; a solved Case and a Case in hand show nothing', () => {
    let s = toMain(scenario([], { p1: { battlefield: ['Case of the Locked Hothouse', ...Array(7).fill('Test Land')], hand: ['Case of the Filched Falcon'] }, defs: DEFS }));
    const id = find(s, 'Case of the Locked Hothouse', 'battlefield', 'p1');
    expect(texts(viewFor(s, 'p1'), id)).toEqual(['To solve: met (7 lands you control)']);
    expect(texts(viewFor(s, 'p1'), find(s, 'Case of the Filched Falcon', 'hand', 'p1'))).toEqual([]);
    for (let i = 0; i < 40 && s.turn.number === 1; i++) s = pass(s);
    expect(s.objects[id]!.solved).toBe(true);
    expect(texts(viewFor(s, 'p1'), id)).toEqual([]);
  });
});
