/**
 * Commander worker edh-j-325: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * CR cites from memory, unverified.
 *
 *   CR 702.119a, 601.2b, 400.7d, 608.2h   "If ~'s emerge cost was paid, instead create X of those tokens, where X is the sacrificed creature's toughness"
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { answer } from '../../m3/scenario';
import { castCard } from '../../m5/announce/support';
import { drive } from '../../m5/cr-examples/helpers';
import { synthetic } from '../../m6/costs/support';
import { full, resolveAll } from '../cmd3/helpers';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const onField = (s: GameState, name: string): ObjectId | undefined => s.zones.battlefield.find((id) => nameOf(s, id) === name);

const SPAWNER = synthetic('Test Spawner', 'Creature — Alien', '{5}{W}', "Emerge {3}{W}\nWhen this creature enters, create a 2/2 white Alien creature token. If this creature's emerge cost was paid, instead create X of those tokens, where X is the sacrificed creature's toughness.", { power: '1', toughness: '1' });
const WALL = synthetic('Test Wall', 'Creature — Wall', '{2}', '', { power: '0', toughness: '5' });
const BEAR = synthetic('Test Bear', 'Creature — Bear', '{2}{G}', '', { power: '2', toughness: '2' });
const DEFS = [SPAWNER, WALL, BEAR];
const aliens = (s: GameState): number => s.zones.battlefield.filter((id) => nameOf(s, id).includes('Alien')).length;

describe('CR 702.119a, 608.2h: "If ~\'s emerge cost was paid, instead create X of those tokens, where X is the sacrificed creature\'s toughness"', () => {
  it('is automated', () => {
    expect(full(SPAWNER)).toBe(true);
  });
  it('emerging by sacrificing a 0/5 makes five tokens (its last known toughness)', () => {
    let s = require0(['Test Wall', 'Test Bear', 'Plains', 'Plains', 'Plains', 'Plains']);
    s = castCard(s, 'Test Spawner', { method: 'emerge' });
    s = answer(s, { kind: 'chooseObjects', ids: [onField(s, 'Test Wall')!] });
    s = resolveAll(drive(s));
    expect(onField(s, 'Test Wall')).toBeUndefined();
    expect(aliens(s)).toBe(5);
  });
  it('negative: sacrificing a 2/2 makes two tokens, not five', () => {
    let s = require0(['Test Wall', 'Test Bear', 'Plains', 'Plains', 'Plains', 'Plains']);
    s = castCard(s, 'Test Spawner', { method: 'emerge' });
    s = answer(s, { kind: 'chooseObjects', ids: [onField(s, 'Test Bear')!] });
    s = resolveAll(drive(s));
    expect(aliens(s)).toBe(2);
  });
  it('negative: a plain cast makes exactly one token', () => {
    let s = require0(['Test Wall', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains']);
    s = resolveAll(drive(castCard(s, 'Test Spawner')));
    expect(onField(s, 'Test Wall')).toBeDefined();
    expect(aliens(s)).toBe(1);
  });
});

import { scenario } from '../../m3/scenario';
function require0(battlefield: string[]): GameState {
  return scenario(['Plains'], { defs: DEFS, p1: { hand: ['Test Spawner'], battlefield } });
}
