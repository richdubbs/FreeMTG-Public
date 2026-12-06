/**
 * What the AI gives up when it must sacrifice (CR 701.21a, 601.2h, 608.2h): the creature whose power wins the game for a Fling-style spell, a creature
 * it only borrowed before one of its own, and its least valuable creature to an edict.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, viewFor, type GameState } from '@openmtg/engine';
import { act, answer, find, scenario } from '../../engine/test/m3/scenario';
import { card } from '../../engine/test/cloud/cmd3/helpers';
import { chooseAction } from '../src/index';

const EDICT = card('Test Edict', 'Instant', 'Target player sacrifices a creature.');
const BORROW = card('Test Borrow', 'Sorcery', 'Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn.');
const HURL = card('Test Hurl', 'Instant', "As an additional cost to cast this spell, sacrifice a creature.\nThis spell deals damage equal to the sacrificed creature's power to any target.");
const BIG = card('Test Big', 'Creature — Giant', 'Trample', ['6', '6']);
const SMALL = card('Test Small', 'Creature — Soldier', '', ['1', '1']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DEFS = [EDICT, BORROW, HURL, BIG, SMALL, BEAR];

const onField = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.objects[id]!.defId).sort();

/** The AI plays for whoever has a decision until the stack is empty again (at most `n` steps). */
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

function castOn(s: GameState, player: 'p1' | 'p2', spell: string, target: { kind: 'object' | 'player'; id: string }): GameState {
  s = act(s, { type: 'cast', player, card: find(s, spell, 'hand', player) });
  while (s.pending && s.pending.kind !== 'priority') s = answer(s, s.pending.kind === 'payCost' ? { kind: 'payCost', auto: true } : ({ kind: s.pending.kind, targets: [target] } as never));
  return s;
}

describe('the AI sacrifices sensibly', () => {
  it('Fling-style spell for exactly lethal: sacrifices the 6/6, not the 1/1, and wins', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Hurl'], battlefield: ['Test Big', 'Test Small'] } });
    s0.players.find((p) => p.id === 'p2')!.life = 6;
    const s = aiUntilResolved(s0);
    expect(s.result?.winner).toBe('p1');
  });

  it('an edict while it holds a borrowed creature: the borrowed one goes, its own stays', () => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Borrow'], battlefield: ['Test Bear'] }, p2: { hand: ['Test Edict'], battlefield: ['Test Big'] } });
    s = castOn(s, 'p1', 'Test Borrow', { kind: 'object', id: find(s, 'Test Big', 'battlefield', 'p2') });
    s = act(s, { type: 'pass', player: 'p1' });
    s = act(s, { type: 'pass', player: 'p2' });
    expect(onField(s, 'p1')).toEqual(['Test Bear', 'Test Big']);
    s = act(s, { type: 'pass', player: 'p1' });
    s = castOn(s, 'p2', 'Test Edict', { kind: 'player', id: 'p1' });
    s = aiUntilResolved(s);
    expect(onField(s, 'p1')).toEqual(['Test Bear']);
  });

  it('an edict: gives up its smallest creature', () => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Edict'] }, p2: { battlefield: ['Test Big', 'Test Small'] } });
    s = castOn(s, 'p1', 'Test Edict', { kind: 'player', id: 'p2' });
    s = aiUntilResolved(s);
    expect(onField(s, 'p2')).toEqual(['Test Big']);
  });
});
