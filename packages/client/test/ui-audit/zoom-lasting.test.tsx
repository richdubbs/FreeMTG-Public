/**
 * What lasts on a permanent ("+3/+3 until end of turn", "can't block until end of turn") is in the card zoom: on the battlefield the marker strip that
 * names it is for screen readers only, and there is no hover text, so the zoom (a finger held on the card on a touch screen) is where a player reads it
 * (CR 611.2). Driven with the real engine.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Test Growth', 'Instant', 'Target creature gets +3/+3 until end of turn.'),
  card('Test Falter', 'Instant', 'Target creature can\'t block this turn.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
];

function play(s: GameState, label: string, target: ObjectId): GameState {
  s = act(s, legal(s, 'p1').find((a) => a.label.includes(label))!.action);
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('lasting effects in the card zoom', () => {
  it('CR 611.2: the zoom of a pumped creature and of one that can\'t block says so, with until when and from what', () => {
    let s = scenario([], { p1: { battlefield: ['Test Bear'], hand: ['Test Growth', 'Test Falter'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
    const mine = find(s, 'Test Bear', 'battlefield', 'p1');
    const theirs = find(s, 'Test Bear', 'battlefield', 'p2');
    s = play(s, 'Cast Test Growth', mine);
    s = play(s, 'Cast Test Falter', theirs);
    const { container } = render(<GameBoard view={viewFor(s, 'p1')} />);
    const zoomOf = (id: ObjectId): string => {
      fireEvent.mouseOver(container.querySelector(`.board-card[data-object-id="${id}"]`)!);
      const text = screen.getByLabelText('Card zoom').querySelector('.zoom-status')?.textContent ?? '';
      fireEvent.mouseOut(container.querySelector(`.board-card[data-object-id="${id}"]`)!);
      return text;
    };
    expect(zoomOf(mine)).toContain('+3/+3 until end of turn (Test Growth)');
    expect(zoomOf(theirs)).toContain('Can\'t block until end of turn (Test Falter)');
  });
});
