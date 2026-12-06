/**
 * The log names whose permanent a spell or triggered ability targets: in a game of three or more players always, in a two-player game when both players
 * control one of that name (targets are public, CR 601.2c, 115.1, 603.3d).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, findAll, mpScenario, pass } from '../m12/rules/helpers';

const PINGER = compileCard({
  name: 'Test Pinger', layout: 'normal', mana_cost: '{W}', type_line: 'Creature — Human', colors: ['W'], power: '1', toughness: '1',
  oracle_text: 'When this creature enters, it deals 1 damage to target creature.',
} as OracleCard);

function drive(s: GameState, target: string): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else break;
  }
  return s;
}
const line = (s: GameState, re: RegExp): string => [...s.log].reverse().find((e) => re.test(e.text))!.text;

describe('whose target in a four-player log', () => {
  it('a spell at a creature only one player has: "targeting Grizzly Bears (Carol\'s)"', () => {
    let s = mpScenario({ cards: ['Lightning Bolt', 'Mountain', 'Grizzly Bears'], zones: { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p3: { battlefield: ['Grizzly Bears'] } } });
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') }), find(s, 'Grizzly Bears', 'battlefield', 'p3'));
    expect(line(s, / casts Lightning Bolt/)).toMatch(/^Alice casts Lightning Bolt targeting Grizzly Bears \(Carol's\)\.$/);
  });

  it('a triggered ability says whose creature it targets', () => {
    let s = mpScenario({ cards: ['Grizzly Bears'], defs: [PINGER], zones: { p1: { hand: ['Test Pinger'], battlefield: ['Plains'] }, p2: { battlefield: ['Grizzly Bears'] }, p4: { battlefield: ['Grizzly Bears'] } } });
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Pinger', 'hand', 'p1') }), '');
    for (let i = 0; i < 8 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    s = drive(s, findAll(s, 'Grizzly Bears', 'battlefield', 'p4')[0]!);
    expect(line(s, /Test Pinger triggers/)).toMatch(/targeting Grizzly Bears \(Dan's\): /);
  });

  it('a player target is named alone', () => {
    let s = mpScenario({ cards: ['Lightning Bolt', 'Mountain'], zones: { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') });
    for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else break;
    }
    expect(line(s, / casts Lightning Bolt/)).toBe('Alice casts Lightning Bolt targeting Bob.');
  });
});
