/**
 * What the AI gives up to an edict (CR 701.21a): a creature that leaves at the next end step anyway (its own "sacrifice ~" trigger, CR 513.1a, or a
 * delayed trigger, CR 603.7) before a creature it keeps, and a creature that leaves something behind when it dies (CR 603.10a) before a plain one.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, viewFor, type GameState } from '@openmtg/engine';
import { act, answer, find, scenario } from '../../engine/test/m3/scenario';
import { card } from '../../engine/test/cloud/cmd3/helpers';
import { chooseAction } from '../src/index';

const EDICT = card('Test Edict', 'Instant', 'Target player sacrifices a creature.');
const SNEAK = card('Test Sneak', 'Sorcery', 'Create a 3/3 red Elemental creature token with haste. Sacrifice it at the beginning of the next end step.');
const BALL = card('Test Ball', 'Creature — Elemental', 'Trample, haste\nAt the beginning of the end step, sacrifice this creature.', ['6', '1']);
const GOLEM = card('Test Golem', 'Creature — Golem', 'When this creature dies, you may draw a card.', ['2', '2']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DEFS = [EDICT, SNEAK, BALL, GOLEM, BEAR];

const onField = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.objects[id]!.defId).sort();

/** The AI plays for whoever has a decision until the stack is empty again. */
function aiUntilResolved(s: GameState, n = 40): GameState {
  for (let i = 0; i < n && s.pending && !s.result; i++) {
    const v = viewFor(s, s.pending.player);
    const r = applyAction(s, chooseAction(v, v.pending!, 'sac'));
    expect(r.error, JSON.stringify(r.error)).toBeUndefined();
    s = r.state;
    if (s.zones.stack.length === 0 && s.pending?.kind === 'priority') break;
  }
  return s;
}

function cast(s: GameState, player: 'p1' | 'p2', spell: string, target?: { kind: 'player'; id: string }): GameState {
  s = act(s, { type: 'cast', player, card: find(s, spell, 'hand', player) });
  while (s.pending && s.pending.kind !== 'priority') s = answer(s, s.pending.kind === 'payCost' ? { kind: 'payCost', auto: true } : ({ kind: s.pending.kind, targets: [target] } as never));
  return s;
}

function edictOn(battlefield: string[]): string[] {
  let s = scenario([], { defs: DEFS, p1: { hand: ['Test Edict'] }, p2: { battlefield } });
  s = cast(s, 'p1', 'Test Edict', { kind: 'player', id: 'p2' });
  return onField(aiUntilResolved(s), 'p2');
}

describe('the AI gives up what it loses anyway', () => {
  it('an edict: the creature it sacrifices at the end step goes, not the 2/2', () => {
    expect(edictOn(['Test Ball', 'Test Bear'])).toEqual(['Test Bear']);
  });

  it('an edict: the token a delayed trigger sacrifices at the next end step goes, not the 2/2', () => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Sneak'], battlefield: ['Test Bear'] }, p2: { hand: ['Test Edict'] } });
    s = cast(s, 'p1', 'Test Sneak');
    s = act(s, { type: 'pass', player: 'p1' });
    s = act(s, { type: 'pass', player: 'p2' });
    expect(onField(s, 'p1')).toHaveLength(2);
    s = act(s, { type: 'pass', player: 'p1' });
    s = cast(s, 'p2', 'Test Edict', { kind: 'player', id: 'p1' });
    expect(onField(aiUntilResolved(s), 'p1')).toEqual(['Test Bear']);
  });

  it('an edict: the 2/2 that draws a card when it dies goes, not the plain 2/2', () => {
    expect(edictOn(['Test Golem', 'Test Bear'])).toEqual(['Test Bear']);
  });
});
