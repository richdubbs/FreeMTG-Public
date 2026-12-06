/**
 * Round edh-j-55 (code edhj55): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 614.1c, 305.1, 601.3   "{T}: You may play target snow permanent card from your graveyard this turn. If you do, it enters tapped." (Jorn, God of Winter)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, activations, card, drive, find, full, obj, resolveAll, scenario } from '../r4-cost/support';

describe('CR 614.1c, 305.1, 601.3: "You may play target snow permanent card from your graveyard this turn. If you do, it enters tapped." (Jorn, God of Winter)', () => {
  const STAFF = card('Test Rime Staff', 'Artifact', '{T}: You may play target snow permanent card from your graveyard this turn. If you do, it enters tapped.');
  const LAND = card('Test Snow Plain', 'Basic Snow Land — Plains', '');
  const PLAIN = card('Test Plain Plain', 'Basic Land — Plains', '');
  const BOT = card('Test Snow Bot', 'Snow Artifact Creature — Construct', '', '{0}', ['1', '1']);
  const defs = [STAFF, LAND, PLAIN, BOT];
  const board = (grave: string[]): GameState => scenario([], { defs, p1: { battlefield: ['Test Rime Staff'], graveyard: grave } });
  const activate = (s: GameState, target: string): GameState => {
    const staff = find(s, 'Test Rime Staff', 'battlefield', 'p1');
    const t = find(s, target, 'graveyard', 'p1');
    const a = activations(s, 'Test Rime Staff')[0]!;
    return resolveAll(drive(act(s, { type: 'activate', player: 'p1', source: staff, ability: (a.action as { ability: string }).ability } as never), { targets: [[obj(t)]] }));
  };
  it('is full', () => expect(full(STAFF)).toBe(true));
  it('CR 614.1c: a snow land played from the graveyard this way enters tapped', () => {
    let s = activate(board(['Test Snow Plain']), 'Test Snow Plain');
    const land = find(s, 'Test Snow Plain', 'graveyard', 'p1');
    s = act(s, { type: 'playLand', player: 'p1', card: land } as never);
    expect(s.objects[find(s, 'Test Snow Plain', 'battlefield', 'p1')]!.tapped).toBe(true);
  });
  it('CR 614.1c: a snow permanent spell cast from the graveyard this way enters tapped', () => {
    let s = activate(board(['Test Snow Bot']), 'Test Snow Bot');
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Snow Bot', 'graveyard', 'p1') } as never));
    expect(s.objects[find(s, 'Test Snow Bot', 'battlefield', 'p1')]!.tapped).toBe(true);
  });
  it('negative: a land played from the hand (no permission) enters untapped', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Plain Plain'] } });
    const s = act(s0, { type: 'playLand', player: 'p1', card: find(s0, 'Test Plain Plain', 'hand', 'p1') } as never);
    expect(s.objects[find(s, 'Test Plain Plain', 'battlefield', 'p1')]!.tapped).toBe(false);
  });
  it('negative: with only a card that is not snow in the graveyard there is no legal target, so the ability cannot be activated', () => {
    expect(activations(board(['Test Plain Plain']), 'Test Rime Staff')).toEqual([]);
  });
});
