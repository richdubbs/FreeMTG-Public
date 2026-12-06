/**
 * With two or more chosen modes that have targets, each targets question names the mode it is for (CR 700.2, 601.2c): two modes of Prismari Command both
 * read "target player", so the question must tell them apart.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';
import { card } from '../cloud/r3-cost/support';

const COMMAND = card('Prismari Command', 'Instant', 'Choose two —\n• Prismari Command deals 2 damage to any target.\n• Target player draws two cards, then discards two cards.\n• Target player creates a Treasure token.\n• Destroy target artifact.', '{1}{U}{R}');
const TWINCAST = card('Twincast', 'Instant', 'Copy target instant or sorcery spell. You may choose new targets for the copy.', '{U}{U}');
const SHOCK = card('Test Shock', 'Instant', 'Test Shock deals 2 damage to any target.', '{R}');

/** Alice casts `spell` with `modes`; the prompts of the targets questions, in order. */
function targetPrompts(spell: string, modes: string[]): string[] {
  let s: GameState = scenario(['Island', 'Mountain'], { p1: { hand: [spell], battlefield: ['Island', 'Mountain', 'Mountain'] }, defs: [COMMAND, SHOCK] });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  const out: string[] = [];
  while (s.pending && s.pending.kind !== 'priority') {
    const d = s.pending;
    if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: modes });
    else if (d.kind === 'chooseTargets') { out.push(d.prompt); s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }); }
    else s = answer(s, { kind: 'payCost', auto: true });
  }
  return out;
}

describe('targets questions of a spell with several chosen modes', () => {
  it('Prismari Command, draw-and-discard plus Treasure: each "target player" question names its mode', () => {
    expect(targetPrompts('Prismari Command', ['1', '2'])).toEqual([
      'Choose 1 target: target player (for Prismari Command, mode "Target player draws two cards, then discards two cards").',
      'Choose 1 target: target player (for Prismari Command, mode "Target player creates a Treasure token").',
    ]);
  });
  it('a spell with one target keeps the plain question', () => {
    expect(targetPrompts('Test Shock', [])).toEqual(['Choose 1 target: any target (for Test Shock).']);
  });
  it('a copy of it: each "choose the targets of the copy" question names its mode too', () => {
    let s: GameState = scenario(['Island', 'Mountain'], { p1: { hand: ['Twincast'], battlefield: ['Island', 'Island'] }, p2: { hand: ['Prismari Command'], battlefield: ['Island', 'Mountain', 'Mountain'] }, defs: [COMMAND, TWINCAST] });
    s = act(s, { type: 'pass', player: 'p1' });
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Prismari Command', 'hand', 'p2') });
    while (s.pending && s.pending.kind !== 'priority') {
      const d = s.pending;
      if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: ['1', '2'] });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else s = answer(s, { kind: 'payCost', auto: true });
    }
    s = act(s, { type: 'pass', player: 'p2' });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Twincast', 'hand', 'p1') });
    while (s.pending && s.pending.kind !== 'priority') s = s.pending.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Prismari Command', 'stack') }] }) : answer(s, { kind: 'payCost', auto: true });
    s = act(s, { type: 'pass', player: 'p1' });
    s = act(s, { type: 'pass', player: 'p2' });
    const asked: string[] = [];
    while (s.pending && s.pending.kind !== 'priority') {
      const d = s.pending;
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseTargets') { asked.push(d.prompt); s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] }); }
      else break;
    }
    expect(asked).toEqual([
      'Choose the targets of the copy (target player, mode "Target player draws two cards, then discards two cards"). Now it targets Bob.',
      'Choose the targets of the copy (target player, mode "Target player creates a Treasure token"). Now it targets Bob.',
    ]);
  });
});
