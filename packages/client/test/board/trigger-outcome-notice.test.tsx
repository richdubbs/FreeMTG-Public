/**
 * The notice of abilities that did nothing this turn (game/TriggerOutcomeNotice.tsx): Tersa Lightshatter attacking with six cards in the graveyard does not
 * trigger (CR 603.4), and the notice above the prompt says why, to both players.
 */
import { render, screen } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { TriggerOutcomeNotice, triggerOutcomeLines } from '../../src/game/TriggerOutcomeNotice';
import { answer, find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const TERSA = card('Tersa Lightshatter', 'Legendary Creature — Orc Wizard', 'Haste\nWhenever Tersa Lightshatter attacks, if there are seven or more cards in your graveyard, exile a card at random from your graveyard. You may play that card this turn.', ['3', '3']);
const FILLER = card('Test Filler', 'Artifact', '');

function attack(graveyard: number): GameState {
  let s: GameState = scenario([], { p1: { battlefield: ['Tersa Lightshatter'], graveyard: Array(graveyard).fill('Test Filler') }, defs: [TERSA, FILLER] });
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  return answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Tersa Lightshatter', 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
}

describe('abilities that did nothing this turn', () => {
  it('names the ability and the condition that was not met, to both players', () => {
    const s = attack(6);
    for (const p of ['p1', 'p2'] as const) {
      expect(triggerOutcomeLines(viewFor(s, p))).toEqual(['Tersa Lightshatter\'s ability doesn\'t trigger: "if there are seven or more cards in your graveyard" is not true.']);
    }
    render(<TriggerOutcomeNotice view={viewFor(s, 'p1')} />);
    expect(screen.getByRole('status', { name: 'Abilities that did nothing' }).textContent).toContain('if there are seven or more cards in your graveyard');
  });
  it('shows nothing when the ability triggered', () => {
    const s = attack(7);
    expect(triggerOutcomeLines(viewFor(s, 'p1'))).toEqual([]);
    const { container } = render(<TriggerOutcomeNotice view={viewFor(s, 'p1')} />);
    expect(container.textContent).toBe('');
  });
});
