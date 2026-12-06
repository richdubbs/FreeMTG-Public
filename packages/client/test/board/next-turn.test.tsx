/**
 * Who takes the next turn, shown on the phase bar in a game of three or more players, with the real engine and real card wordings (CR 101.4, 500.7):
 * - the next player in turn order after the active one, whoever looks (the seat plates say "next" from the viewer's own seat, not after the active player);
 * - a player who left the game is passed over (CR 800.4a);
 * - Aeon Engine ("Reverse the game's turn order."): the order runs the other way, the bar says so and the seat plates swap "next" and "previous";
 * - Lethal Vapors ("You skip your next turn."): the player who skips is passed over and named.
 */
import { render, screen } from '@testing-library/react';
import { compileCard, legalActions, viewFor, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { nextTurnOf } from '../../src/board/PhaseBar';
import { tableSeating } from '../../src/board/table/seats';
import { act, answer } from '../../../engine/test/m3/scenario';
import { mpScenario, passUntil } from '../../../engine/test/m12/rules/helpers';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const AEON = card('Aeon Engine', 'Artifact', "Aeon Engine enters tapped.\n{T}, Exile Aeon Engine: Reverse the game's turn order.");
const VAPORS = card('Lethal Vapors', 'Enchantment', 'Whenever a creature enters, destroy it.\n{0}: Destroy Lethal Vapors. You skip your next turn. Any player may activate this ability.');

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const idOn = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((x) => nameOf(s, x) === name)!;
function activate(s: GameState, name: string, player: PlayerId = 'p1'): GameState {
  const id = idOn(s, name);
  const hit = legalActions(s, player).find((l) => l.kind === 'activate' && l.object === id);
  if (!hit) throw new Error(`no ability of ${name} offered`);
  s = act(s, { type: 'activate', player, source: id, ability: (hit.action as { ability: string }).ability } as never);
  for (let i = 0; i < 20 && s.pending; i++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
    else if (s.pending.kind === 'priority' && s.zones.stack.length > 0) s = act(s, { type: 'pass', player: s.pending.player });
    else break;
  }
  return s;
}
const turn = (s: GameState, n: number): GameState => passUntil(s, (t) => t.turn.number >= n && t.turn.step === 'main1', `turn ${n}`);
const everyone = ['p1', 'p2', 'p3', 'p4'] as const;
const relations = (s: GameState, viewer: PlayerId) => Object.fromEntries(tableSeating(viewFor(s, viewer), viewer).all.map((x) => [x.player.name, x.relation]));

describe('the next turn on the phase bar (CR 101.4, 500.7)', () => {
  it("during Bob's turn every player sees that Carol plays next; Alice's own plates still count from her seat", () => {
    const s = turn(mpScenario(), 2);
    expect(s.turn.activePlayer).toBe('p2');
    for (const p of everyone) expect(nextTurnOf(viewFor(s, p))).toEqual({ player: 'p3', skips: [] });
    render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.getByText('Next turn: Carol')).toBeTruthy();
    expect(relations(s, 'p1')).toEqual({ Alice: 'you', Bob: 'next', Carol: 'across', Dan: 'previous' });
    // the engine agrees
    expect(turn(s, 3).turn.activePlayer).toBe('p3');
  });

  it('a player who left is passed over (CR 800.4a); with two players left the line is not shown', () => {
    let s = turn(mpScenario(), 2);
    s = structuredClone(s);
    s.players.find((p) => p.id === 'p3')!.hasLost = true;
    expect(nextTurnOf(viewFor(s, 'p1'))).toEqual({ player: 'p4', skips: [] });
    render(<GameBoard view={viewFor(s, 'p4')} />);
    expect(screen.getByText('Next turn: you')).toBeTruthy();
    const two = mpScenario({ players: 3 });
    two.players.find((p) => p.id === 'p3')!.hasLost = true;
    const { container } = render(<GameBoard view={viewFor(two, 'p1')} />);
    expect(container.querySelector('.phase-next-turn')).toBeNull();
  });

  it("Aeon Engine: the order runs the other way; the bar says so, Dan is next after Alice and the plates swap next and previous", () => {
    const s0 = mpScenario({ defs: [AEON], zones: { p1: { battlefield: [{ name: 'Aeon Engine' }] } } });
    expect(nextTurnOf(viewFor(s0, 'p3'))).toEqual({ player: 'p2', skips: [] });
    const s = activate(s0, 'Aeon Engine');
    expect(s.turn.reversed).toBe(true);
    for (const p of everyone) expect(nextTurnOf(viewFor(s, p))).toEqual({ player: 'p4', skips: [] });
    render(<GameBoard view={viewFor(s, 'p3')} />);
    expect(screen.getByText('Turn order reversed')).toBeTruthy();
    expect(screen.getByText('Next turn: Dan')).toBeTruthy();
    expect(relations(s, 'p1')).toEqual({ Alice: 'you', Bob: 'previous', Carol: 'across', Dan: 'next' });
    const s2 = turn(s, 2);
    expect(s2.turn.activePlayer).toBe('p4');
    expect(nextTurnOf(viewFor(s2, 'p1'))).toEqual({ player: 'p3', skips: [] });
  });

  it('Lethal Vapors: "You skip your next turn." Alice is passed over and named while Dan plays', () => {
    let s = mpScenario({ defs: [VAPORS], zones: { p1: { battlefield: [{ name: 'Lethal Vapors' }] } } });
    s = activate(s, 'Lethal Vapors');
    s = turn(s, 4);
    expect(s.turn.activePlayer).toBe('p4');
    expect(nextTurnOf(viewFor(s, 'p3'))).toEqual({ player: 'p2', skips: ['p1'] });
    render(<GameBoard view={viewFor(s, 'p3')} />);
    expect(screen.getByText('Next turn: Bob (Alice skips theirs)')).toBeTruthy();
    render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.getByText('Next turn: Bob (you skip yours)')).toBeTruthy();
    expect(turn(s, 5).turn.activePlayer).toBe('p2');
  });
});
