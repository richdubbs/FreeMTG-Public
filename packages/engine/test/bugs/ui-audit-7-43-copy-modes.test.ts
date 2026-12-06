/**
 * A copy of a modal spell keeps the original's chosen modes (CR 707.10, 700.2); the log line that puts the copy on the stack names them, as the cast line does.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';
import { card } from '../cloud/r3-cost/support';

const COMMAND = card('Kolaghan\'s Command', 'Instant', 'Choose two —\n• Return target creature card from your graveyard to your hand.\n• Target player discards a card.\n• Destroy target artifact.\n• Kolaghan\'s Command deals 2 damage to any target.', '{1}{B}{R}');
const SHOCK = card('Test Shock', 'Instant', 'Test Shock deals 2 damage to any target.', '{R}');
const TWINCAST = card('Twincast', 'Instant', 'Copy target instant or sorcery spell. You may choose new targets for the copy.', '{U}{U}');
const BRUTALITY = card('Collective Brutality', 'Sorcery', 'Escalate—Discard a card. (Pay this cost for each mode chosen beyond the first.)\nChoose one or more —\n• Target opponent reveals their hand. You choose an instant or sorcery card from it. That player discards that card.\n• Target creature gets -2/-2 until end of turn.\n• Target opponent loses 2 life and you gain 2 life.', '{1}{B}');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);

/** Bob casts `spell` at Alice (modes `modes`), Alice copies it with Twincast and keeps the targets; the state after Twincast resolves. */
function copied(spell: string, modes?: string[]): GameState {
  let s = scenario(['Island', 'Swamp', 'Mountain'], { p1: { hand: ['Twincast'], battlefield: ['Island', 'Island'] }, p2: { hand: [spell, 'Test Bear'], battlefield: ['Swamp', 'Mountain', 'Mountain', 'Test Bear'] }, defs: [COMMAND, SHOCK, TWINCAST, BRUTALITY, BEAR] });
  s = act(s, { type: 'pass', player: 'p1' });
  s = act(s, { type: 'cast', player: 'p2', card: find(s, spell, 'hand', 'p2') });
  while (s.pending && s.pending.kind !== 'priority') {
    const d = s.pending;
    if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: modes ?? [] });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
    else s = answer(s, { kind: 'payCost', auto: true });
  }
  s = act(s, { type: 'pass', player: 'p2' });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Twincast', 'hand', 'p1') });
  while (s.pending && s.pending.kind !== 'priority') s = s.pending.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, spell, 'stack') }] }) : answer(s, { kind: 'payCost', auto: true });
  s = act(s, { type: 'pass', player: 'p1' });
  s = act(s, { type: 'pass', player: 'p2' });
  while (s.pending && s.pending.kind !== 'priority') s = answer(s, { kind: 'yesNo', yes: false });
  return s;
}
const copyLine = (s: GameState) => s.log.map((l) => l.text).find((t) => t.includes('puts a copy of'));

describe('a copy of a modal spell names its modes in the log', () => {
  it('Twincast on Kolaghan\'s Command: the copy line lists the two chosen modes', () => {
    const s = copied('Kolaghan\'s Command', ['1', '3']);
    expect(copyLine(s)).toBe('Twincast resolves: Alice puts a copy of Kolaghan\'s Command onto the stack (modes: Target player discards a card; Kolaghan\'s Command deals 2 damage to any target) targeting Alice, Alice.');
  });

  it('a spell without modes: the copy line is unchanged', () => {
    const s = copied('Test Shock');
    expect(copyLine(s)).toBe('Twincast resolves: Alice puts a copy of Test Shock onto the stack targeting Alice.');
  });
});

describe('the escalate note in the mode question', () => {
  it('a discard escalate cost reads as an action, not "pay Discard"', () => {
    let s = scenario(['Swamp'], { p1: { hand: ['Collective Brutality', 'Test Bear', 'Test Bear'], battlefield: ['Swamp', 'Swamp'] }, p2: { battlefield: ['Test Bear'] }, defs: [BRUTALITY, BEAR] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Collective Brutality', 'hand', 'p1') });
    const prompt = (s.pending as { prompt: string }).prompt;
    expect(prompt).toMatch(/\(escalate: discard 1 card for each mode beyond the first\)\.$/);
    expect(prompt).not.toMatch(/pay Discard/);
  });
});
