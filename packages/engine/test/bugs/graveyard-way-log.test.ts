/**
 * The log names the card's own way from its graveyard (CR 702.133a jump-start, 702.81a retrace, 702.127a aftermath), as it does for flashback and escape:
 * "casts Chemister's Insight from their graveyard with jump-start", not the card's own name in brackets as if another card had let it be cast.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const DEFS = [
  card("Chemister's Insight", 'Instant', 'Draw two cards.\nJump-start (You may cast this card from your graveyard by discarding a card in addition to paying its other costs. Then exile this card.)', '{3}{U}'),
  card("Raven's Crime", 'Sorcery', 'Target player discards a card.\nRetrace (You may cast this card from your graveyard by discarding a land card in addition to paying its other costs.)', '{B}'),
];
const castLine = (s: GameState, name: string) => s.log.map((l) => l.text).find((t) => t.includes(`casts ${name}`));
function castFromGraveyard(s: GameState, name: string, face?: number): GameState {
  s = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'graveyard', 'p1'), ...(face !== undefined ? { face } : {}) });
  for (let i = 0; i < 10 && s.pending?.kind !== 'priority'; i++) {
    const d = s.pending!;
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
    else s = answer(s, { kind: 'payCost', auto: true });
  }
  return s;
}

describe('the log names jump-start, retrace and aftermath', () => {
  it('jump-start', () => {
    const s = castFromGraveyard(scenario(['Island'], { defs: DEFS, p1: { battlefield: Array(4).fill('Island'), hand: ['Island'], graveyard: ["Chemister's Insight"] } }), "Chemister's Insight");
    expect(castLine(s, "Chemister's Insight")).toBe("Alice casts Chemister's Insight from their graveyard with jump-start.");
  });
  it('retrace', () => {
    const s = castFromGraveyard(scenario(['Swamp'], { defs: DEFS, p1: { battlefield: ['Swamp'], hand: ['Swamp'], graveyard: ["Raven's Crime"] } }), "Raven's Crime");
    expect(castLine(s, "Raven's Crime")).toBe("Alice casts Raven's Crime from their graveyard with retrace targeting Bob.");
  });
  it('aftermath', () => {
    const s = castFromGraveyard(scenario(['Commit // Memory', 'Island'], { p1: { graveyard: ['Commit // Memory'], battlefield: Array(6).fill('Island') } }), 'Commit // Memory', 1);
    expect(castLine(s, 'Memory')).toBe('Alice casts Memory from their graveyard with aftermath.');
  });
});
