/**
 * Round edh-j-611: "For as long as any of those cards remain exiled, at the beginning of each player's upkeep, that player returns one of the exiled cards they own to the battlefield."
 * played through the engine with synthetic cards (invented names, design 6.10). Alice (p1) is the active player of turn 1, Bob (p2) of turn 2.
 * CR cites are from memory of the Comprehensive Rules (unverified).
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, advanceTo, answer, card, find, full, resolveAll, scenario } from '../r3-cost/support';

const SWEEP = card('Test Rift Sweep', 'Sorcery', "Exile all creatures. For as long as any of those cards remain exiled, at the beginning of each player's upkeep, that player returns one of the exiled cards they own to the battlefield.");
const mk = (n: string) => card(n, 'Creature — Bear', '', '{0}', ['1', '1']);
const DEFS = [SWEEP, mk('Test Bear A1'), mk('Test Bear A2'), mk('Test Bear B1')];
const inZone = (s: GameState, name: string, zone: 'battlefield' | 'exile'): boolean => s.zones[zone].some((id) => s.objects[id]!.defId === name);

function swept(): GameState {
  const s0 = scenario([], { p1: { hand: ['Test Rift Sweep'], battlefield: ['Test Bear A1', 'Test Bear A2'] }, p2: { battlefield: ['Test Bear B1'] }, defs: DEFS });
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Rift Sweep', 'hand', 'p1') });
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  return resolveAll(s);
}

describe('"for as long as any of those cards remain exiled, at the beginning of each player\'s upkeep, that player returns one of the exiled cards they own" (CR 603.7, 608.2c, 400.7; Dimensional Breach)', () => {
  it('has no manual part', () => expect(full(SWEEP)).toBe(true));
  it('the cards are exiled first', () => {
    const s = swept();
    for (const n of ['Test Bear A1', 'Test Bear A2', 'Test Bear B1']) expect(inZone(s, n, 'exile'), n).toBe(true);
  });
  it("at its owner's upkeep a player chooses one of their own exiled cards only, and it comes back to the battlefield", () => {
    let s = advanceTo(swept(), 2, 'upkeep');
    s = resolveAllUpkeep(s);
    // Bob owns one exiled card, so there is nothing to choose between (CR 608.2d); none of Alice's three cards is his to return
    expect(inZone(s, 'Test Bear B1', 'battlefield')).toBe(true);
    expect(inZone(s, 'Test Bear A1', 'exile') && inZone(s, 'Test Bear A2', 'exile')).toBe(true);
    expect(inZone(s, 'Test Bear A1', 'battlefield') || inZone(s, 'Test Bear A2', 'battlefield')).toBe(false);
  });
  it('a player with two exiled cards is asked which one comes back', () => {
    let s = advanceTo(swept(), 3, 'upkeep');
    s = resolveAllUpkeep(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    const p = s.pending as { options: string[]; player: string };
    expect(p.player).toBe('p1');
    expect(p.options.map((id) => s.objects[id]!.defId).sort()).toEqual(['Test Bear A1', 'Test Bear A2']);
    s = answer(s, { kind: 'chooseObjects', ids: [p.options.find((id) => s.objects[id]!.defId === 'Test Bear A2')!] });
    expect(inZone(s, 'Test Bear A2', 'battlefield')).toBe(true);
    expect(inZone(s, 'Test Bear A1', 'exile')).toBe(true);
  });
  it('a player with several exiled cards returns exactly one each upkeep, and the effect stops once nothing is left exiled', () => {
    let s = advanceTo(swept(), 2, 'upkeep');
    s = answerUpkeep(s);
    s = advanceTo(s, 3, 'upkeep');
    s = answerUpkeep(s);
    expect([inZone(s, 'Test Bear A1', 'battlefield'), inZone(s, 'Test Bear A2', 'battlefield')].filter(Boolean).length).toBe(1);
    s = advanceTo(s, 5, 'upkeep');
    s = answerUpkeep(s);
    expect(inZone(s, 'Test Bear A1', 'battlefield') && inZone(s, 'Test Bear A2', 'battlefield')).toBe(true);
    expect(s.delayedTriggers.length).toBe(0);
    s = advanceTo(s, 7, 'upkeep');
    expect(s.pending?.kind).toBe('priority');
  });
});

/** Pass priority at an upkeep until the trigger's decision comes up (or the step passes with none). */
function resolveAllUpkeep(s: GameState): GameState {
  for (let i = 0; i < 6 && s.pending && s.pending.kind === 'priority' && s.turn.step === 'upkeep'; i++) s = act(s, { type: 'pass', player: s.pending.player });
  return s;
}
function answerUpkeep(s: GameState): GameState {
  s = resolveAllUpkeep(s);
  if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (s.pending as { options: string[] }).options.slice(0, 1) });
  return s;
}
