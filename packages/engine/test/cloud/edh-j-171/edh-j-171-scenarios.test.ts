/**
 * edh-j-171: Grinning Totem and Three Wishes played through the engine with synthetic cards (invented names), compiled by the game's default compiler. Alice (p1)
 * is the active player of turn 1. CR cites are from memory of the 2026-09-25 rules (unverified).
 *
 *   CR 400.7, 603.7, 305.1  "At the beginning of your next upkeep, if you haven't played it, put it into its owner's graveyard." (Grinning Totem)
 *   CR 400.7, 406.3, 305.1  "You may look at those cards for as long as they remain exiled. ... put any of those cards you didn't play into your graveyard." (Three Wishes)
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState } from '../../../src/index';
import type { ZoneKind } from '../../../src/types/state';
import { act, advanceTo, find, findAll, scenario } from '../../m3/scenario';
import { card as ccard, full, resolveAll as resolve2, settle as settle2 } from '../cmd3/helpers';

// ---- Grinning Totem ------------------------------------------------------------------------------------------------------------------------------------------

const TOTEM = ccard('Test Totem', 'Artifact', "{T}, Sacrifice this artifact: Search target opponent's library for a card and exile it. Then that player shuffles. Until the beginning of your next upkeep, you may play that card. At the beginning of your next upkeep, if you haven't played it, put it into its owner's graveyard.");
const CUB = ccard('Test Cub', 'Creature — Bear', '', ['1', '1']);
const countOf = (s: GameState, name: string, zone: ZoneKind, player = 'p2'): number => findAll(s, name, zone, player).length;

describe('CR 400.7, 603.7, 305.1: "At the beginning of your next upkeep, if you haven\'t played it, put it into its owner\'s graveyard."', () => {
  const setup = () => scenario([], { defs: [TOTEM, CUB], p1: { battlefield: ['Test Totem'] }, p2: { library: ['Test Cub'] } });
  const activate = (s0: GameState): GameState => {
    const id = find(s0, 'Test Totem', 'battlefield', 'p1');
    const hit = legalActions(s0, 'p1').find((a) => a.action.type === 'activate' && (a.action as { source?: string }).source === id)!;
    return resolve2(settle2(act(s0, hit.action as never), { targets: [{ kind: 'player', id: 'p2' }] }), { targets: [{ kind: 'player', id: 'p2' }] });
  };
  it('is automated; the exiled card not played goes to its owner\'s graveyard at your next upkeep', () => {
    expect(full(TOTEM)).toBe(true);
    const s1 = activate(setup());
    expect(countOf(s1, 'Test Cub', 'exile')).toBe(1);
    const s2 = resolve2(advanceTo(s1, 3, 'upkeep'));
    expect(countOf(s2, 'Test Cub', 'graveyard')).toBe(1);
    expect(countOf(s2, 'Test Cub', 'exile')).toBe(0);
  });
  it('negative: a card you played from exile stays on the battlefield', () => {
    const s1 = activate(setup());
    const s2 = resolve2(settle2(act(s1, { type: 'cast', player: 'p1', card: find(s1, 'Test Cub', 'exile', 'p2') })));
    expect(countOf(s2, 'Test Cub', 'battlefield', 'p2')).toBe(1);
    const s3 = resolve2(advanceTo(s2, 3, 'upkeep'));
    expect(countOf(s3, 'Test Cub', 'graveyard')).toBe(0);
    expect(countOf(s3, 'Test Cub', 'battlefield', 'p2')).toBe(1);
  });
});

// ---- Three Wishes ----------------------------------------------------------------------------------------------------------------------------------------------
const WISHES = ccard('Test Wishes', 'Instant', "Exile the top three cards of your library face down. You may look at those cards for as long as they remain exiled. Until your next turn, you may play those cards. At the beginning of your next upkeep, put any of those cards you didn't play into your graveyard.");
describe('CR 400.7, 406.3, 305.1: "put any of those cards you didn\'t play into your graveyard"', () => {
  const setup = () => scenario([], { defs: [WISHES, CUB], p1: { hand: ['Test Wishes'], library: ['Test Cub', 'Test Cub', 'Test Cub', 'Test Cub'] } });
  it('is automated; three cards are exiled and the ones not played are in the graveyard at the next upkeep', () => {
    expect(full(WISHES)).toBe(true);
    const s1 = resolve2(settle2(act(setup(), { type: 'cast', player: 'p1', card: find(setup(), 'Test Wishes', 'hand', 'p1') })));
    expect(countOf(s1, 'Test Cub', 'exile', 'p1')).toBe(3);
    const s2 = resolve2(advanceTo(s1, 3, 'upkeep'));
    expect(countOf(s2, 'Test Cub', 'graveyard', 'p1')).toBe(3);
    expect(countOf(s2, 'Test Cub', 'exile', 'p1')).toBe(0);
  });
  it('negative: a card played from exile stays on the battlefield; only the other two go to the graveyard', () => {
    const s0 = setup();
    const s1 = resolve2(settle2(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Wishes', 'hand', 'p1') })));
    const s2 = resolve2(settle2(act(s1, { type: 'cast', player: 'p1', card: findAll(s1, 'Test Cub', 'exile', 'p1')[0]! })));
    expect(countOf(s2, 'Test Cub', 'battlefield', 'p1')).toBe(1);
    const s3 = resolve2(advanceTo(s2, 3, 'upkeep'));
    expect(countOf(s3, 'Test Cub', 'battlefield', 'p1')).toBe(1);
    expect(countOf(s3, 'Test Cub', 'graveyard', 'p1')).toBe(2);
    expect(countOf(s3, 'Test Cub', 'exile', 'p1')).toBe(0);
  });
});
