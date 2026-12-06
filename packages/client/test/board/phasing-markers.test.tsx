/**
 * Phasing on the board (CR 702.26, 610.3): a creature Oubliette phased out "until Oubliette leaves the battlefield" says it is phased out until then, not
 * exiled, and Oubliette says what it keeps phased out; Teferi's Protection's "your life total can't change and you gain protection from everything" shows on
 * the player's panel; the log says what phased out and in. Driven with the real engine and the cards' Oracle wordings.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { lastingMarkers, playerShieldMarkers } from '../../src/board/lasting';
import { act, advanceTo, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Oubliette', 'Enchantment', 'When Oubliette enters, target creature phases out until Oubliette leaves the battlefield. Tap that creature as it phases in this way.'),
  card("Teferi's Protection", 'Instant', "Until your next turn, your life total can't change and you gain protection from everything. All permanents you control phase out. (While they're phased out, they're treated as though they don't exist. They phase in before you untap during your untap step.)\nExile Teferi's Protection."),
  card('Slip Out the Back', 'Instant', "Put a +1/+1 counter on target creature. It phases out. (Treat it and anything attached to it as though they don't exist until its controller's next untap step.)"),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
];

let picks: ObjectId[] = [];
function settle(s: GameState): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: picks.shift()! }] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
}
function play(s: GameState, label: string, targets: ObjectId[] = []): GameState {
  picks = targets;
  s = settle(act(s, legal(s, 'p1').find((a) => a.label.includes(label))!.action));
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = settle(pass(s));
  return s;
}
function start(): GameState {
  let s = scenario([], { p1: { battlefield: ['Test Bear'], hand: ['Oubliette', "Teferi's Protection", 'Slip Out the Back'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}

describe('phasing on the board', () => {
  it('CR 702.26b, 610.3: the creature Oubliette phased out is "phased out until Oubliette leaves", not exiled; Oubliette says what it keeps', () => {
    let s = start();
    const theirs = find(s, 'Test Bear', 'battlefield', 'p2');
    s = play(s, 'Cast Oubliette', [theirs]);
    const ou = find(s, 'Oubliette', 'battlefield', 'p1');
    for (const who of ['p1', 'p2'] as const) {
      const v = viewFor(s, who);
      expect(v.objects[theirs]!.phasedOut).toBe(true);
      expect(lastingMarkers(v, v.objects[theirs]!).map((m) => m.text)).toEqual(['Phased out until Oubliette leaves the battlefield, then phases in tapped']);
      expect(lastingMarkers(v, v.objects[ou]!).map((m) => m.text)).toEqual(['Keeps phased out Test Bear until it leaves the battlefield']);
    }
    expect(viewFor(s, 'p1').log.map((e) => e.text)).toContain('The ability of Oubliette resolves: Test Bear phases out.');
  });

  it("CR 702.16, 119.8: Teferi's Protection shows on its caster's panel, and everything they control phases out", () => {
    let s = start();
    const mine = find(s, 'Test Bear', 'battlefield', 'p1');
    s = play(s, "Cast Teferi's Protection");
    const v = viewFor(s, 'p2');
    expect(v.objects[mine]!.phasedOut).toBe(true);
    expect(playerShieldMarkers(v, 'p1').map((m) => m.text)).toEqual([
      "Life total can't change, can't be enchanted, can't be targeted, damage to them is prevented until Alice's next turn (Teferi's Protection)",
    ]);
    expect(playerShieldMarkers(v, 'p2')).toEqual([]);
    expect(lastingMarkers(v, v.objects[mine]!)).toEqual([]);
    render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.getAllByText(/Life total can't change.*until your next turn \(Teferi's Protection\)/).length).toBeGreaterThan(0);
  });

  it('CR 502.1: Slip Out the Back phases its target out and the log says it phases in during the next untap step', () => {
    let s = start();
    const mine = find(s, 'Test Bear', 'battlefield', 'p1');
    s = play(s, 'Cast Slip Out the Back', [mine]);
    expect(viewFor(s, 'p1').objects[mine]!.phasedOut).toBe(true);
    s = advanceTo(s, s.turn.number + 2, 'upkeep');
    expect(s.objects[mine]!.phasedOut).toBe(false);
    expect(viewFor(s, 'p1').log.map((e) => e.text)).toContain('Test Bear phases in.');
  });
});
