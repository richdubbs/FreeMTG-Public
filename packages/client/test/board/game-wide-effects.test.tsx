/**
 * Lasting rule-changing effects on a group of creatures that names no card (CR 611.2c covers only characteristic and control changes, so these also cover
 * creatures that arrive later): Falter's "Creatures without flying can't block this turn" and Gideon Jura's "+2: During target opponent's next turn,
 * creatures that player controls attack Gideon Jura if able". Listed above the prompt for both players, with source, controller and end
 * (board/GameWideNotice.tsx). Real engine games; real Oracle wordings.
 */
import { render, screen } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameWideNotice, gameWideLines } from '../../src/board/GameWideNotice';
import { BoardContext } from '../../src/board/context';
import { act, advanceTo, answer, castAuto, legal, passBoth, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, cost: string, text: string, loyalty?: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(loyalty ? { loyalty } : {}) } as OracleCard);
}
const DEFS = [
  card('Falter', 'Instant', '{0}', "Creatures without flying can't block this turn."),
  card('Gideon Jura', 'Legendary Planeswalker — Gideon', '{3}{W}{W}', "+2: During target opponent's next turn, creatures that player controls attack Gideon Jura if able.\n−2: Destroy target tapped creature.\n0: Until end of turn, Gideon Jura becomes a 6/6 Human Soldier creature that's still a planeswalker. Prevent all damage that would be dealt to him this turn.", '6'),
];
const lines = (s: GameState, viewer: 'p1' | 'p2') => gameWideLines(viewFor(s, viewer)).map((l) => l.text);

function gideon(): GameState {
  let s = scenario(['Grizzly Bears'], { p1: { battlefield: [{ name: 'Gideon Jura', counters: { loyalty: 6 } }] }, p2: { battlefield: ['Grizzly Bears'] }, defs: DEFS });
  s = act(s, legal(s, 'p1').find((x) => x.label.startsWith('Gideon Jura: +2'))!.action);
  if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
  return passBoth(s);
}

describe('lasting effects on a group of creatures are listed for every player', () => {
  it("Falter: both players see that creatures without flying can't block this turn, and the line ends with the turn", () => {
    let s = passBoth(castAuto(scenario(['Grizzly Bears'], { p1: { hand: ['Falter'] }, p2: { battlefield: ['Grizzly Bears'] }, defs: DEFS }), 'Falter'));
    expect(lines(s, 'p1')).toEqual(["Falter (your effect): All creatures without flying can't block until end of turn."]);
    expect(lines(s, 'p2')).toEqual(["Falter (Alice's effect): “All creatures without flying can't block until end of turn.”"]);
    const view = viewFor(s, 'p2');
    render(
      <BoardContext.Provider value={{ view } as never}>
        <GameWideNotice />
      </BoardContext.Provider>,
    );
    expect(screen.getByLabelText('Lasting effects on the game').textContent).toContain("can't block until end of turn");
    for (let i = 0; i < 40 && s.turn.number === 1; i++) s = passBoth(s);
    expect(lines(s, 'p2')).toEqual([]);
  });

  it("Gideon Jura +2: Bob's creatures must attack Gideon during Bob's next turn, still shown when that turn begins", () => {
    let s = gideon();
    expect(lines(s, 'p1')).toEqual(['Gideon Jura (your effect): Creatures Bob controls attack Gideon Jura if able during Bob\'s next turn.']);
    expect(lines(s, 'p2')).toEqual(["Gideon Jura (Alice's effect): “Creatures you control attack Gideon Jura if able during your next turn.”"]);
    const view = viewFor(s, 'p1');
    render(
      <BoardContext.Provider value={{ view } as never}>
        <GameWideNotice />
      </BoardContext.Provider>,
    );
    expect(screen.getAllByText(/attack Gideon Jura if able during Bob's next turn/).length).toBeGreaterThan(0);
    s = advanceTo(s, 2, 'upkeep');
    expect(lines(s, 'p2')).toHaveLength(1);
  });
});
