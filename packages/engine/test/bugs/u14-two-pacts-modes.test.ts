/**
 * "At the beginning of your upkeep, choose one that hasn't been chosen --" (Demonic Pact) on two permanents of one name: the mode question says which one it is
 * for by the modes that one has used (CR 700.2, 400.7; cites from memory, unverified); with one such permanent the question is as before.
 */
import { describe, expect, it } from 'vitest';
import { advanceTo, answer, scenario } from '../m3/scenario';
import { card } from '../cloud/r3-cost/support';
import type { GameState } from '../../src/index';

const PACT = card('Test Pact', 'Enchantment', "At the beginning of your upkeep, choose one that hasn't been chosen —\n• This enchantment deals 4 damage to any target and you gain 4 life.\n• Target opponent discards two cards.\n• Draw two cards.\n• You lose the game.");

/** Answers every mode question with the first mode that can be chosen among "Draw two cards" and "Target opponent discards two cards", recording each prompt. */
function upkeep(s0: GameState, turn: number, prompts: string[]): GameState {
  let s = advanceTo(s0, turn, 'upkeep');
  for (let i = 0; i < 12 && s.pending && s.pending.kind !== 'priority'; i++) {
    const p = s.pending;
    if (p.kind === 'chooseOption') {
      prompts.push(p.prompt);
      const pick = p.options.find((o) => !o.disabled && o.id === '2') ?? p.options.find((o) => !o.disabled && o.id === '1')!;
      s = answer(s, { kind: 'chooseOption', ids: [pick.id] });
    } else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else throw new Error(p.kind);
  }
  return s;
}

describe('two "choose one that hasn\'t been chosen" permanents of one name (CR 700.2)', () => {
  it('each mode question names the one it is for by its used modes', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Pact', 'Test Pact'] }, p2: {}, defs: [PACT] });
    const prompts: string[] = [];
    upkeep(s0, 3, prompts);
    expect(prompts).toEqual([
      "Choose a mode for Test Pact's ability (the one that has used no mode yet).",
      "Choose a mode for Test Pact's ability (the one that has used no mode yet).",
    ]);
  });
  it('the modes are remembered on each permanent, and the next question says them', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Pact', 'Test Pact'] }, p2: {}, defs: [PACT] });
    let s = advanceTo(s0, 3, 'upkeep');
    // the first Pact: draw (mode 3); the second: discard (mode 2)
    const picks = ['2', '1'];
    for (let i = 0; i < 12 && s.pending && s.pending.kind !== 'priority'; i++) {
      const p = s.pending;
      if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [picks.shift()!] });
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else throw new Error(p.kind);
    }
    const prompts: string[] = [];
    upkeep(s, 5, prompts);
    expect([...prompts].sort()).toEqual([
      "Choose a mode for Test Pact's ability (the one that has used mode 2).",
      "Choose a mode for Test Pact's ability (the one that has used mode 3).",
    ]);
  });
  it('one such permanent: the question is as before', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Pact'] }, p2: {}, defs: [PACT] });
    const prompts: string[] = [];
    upkeep(s0, 3, prompts);
    expect(prompts).toEqual(["Choose a mode for Test Pact's ability."]);
  });
  it('"choose one that hasn\'t been chosen this turn" is remembered for the turn only, not shown on the board: the question is as before', () => {
    const TURN = card('Test Turn Pact', 'Enchantment', "At the beginning of your upkeep, choose one that hasn't been chosen this turn —\n• Draw two cards.\n• Target opponent discards two cards.");
    const s0 = scenario([], { p1: { battlefield: ['Test Turn Pact', 'Test Turn Pact'] }, p2: {}, defs: [TURN] });
    let s = advanceTo(s0, 3, 'upkeep');
    const prompts: string[] = [];
    for (let i = 0; i < 12 && s.pending && s.pending.kind !== 'priority'; i++) {
      const p = s.pending;
      if (p.kind === 'chooseOption') { prompts.push(p.prompt); s = answer(s, { kind: 'chooseOption', ids: ['0'] }); }
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else throw new Error(p.kind);
    }
    expect(prompts).toEqual(["Choose a mode for Test Turn Pact's ability.", "Choose a mode for Test Turn Pact's ability."]);
  });
});
