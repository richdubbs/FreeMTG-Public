/**
 * edh-k-1008 (group E): four more draft-matters cards in a game that is not a draft. Their draft sentences do nothing (CR 113.6n, 905.1: the abilities work while a draft is
 * played) and what they would have noted, guessed or chosen reads as nothing: "a card with a name you noted" is never found (no noted names), "if you guessed correctly" is false, the colors
 * chosen as cards were drafted are none, so no creature is one of them. Played with synthetic cards (invented names, design 6.10). CR cites are from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { legal, scenario, zoneNames } from '../../m3/scenario';
import { card, full, resolveAll, cast } from '../cmd3/helpers';

const CAPTAIN = card('Test Captain', 'Creature — Human Pirate', 'Draft this card face up.\nAs you draft a card, you may reveal it, note its name, then turn this card face down.\nWhen this creature enters, you may search your library for a card with a name you noted for cards named Test Captain, reveal it, put it into your hand, then shuffle.', ['2', '2']);
const PHANTASM = card('Test Phantasm', 'Creature — Gargoyle Illusion', "Reveal this card as you draft it. The next time a player drafts a card from this booster pack, guess that card's name. Then that player reveals the drafted card.\nFlying\nWhen this creature enters, if you guessed correctly for a card named Test Phantasm, draw a card.", ['1', '1']);
const TRACKER = card('Test Tracker', 'Artifact Creature — Dog Construct', 'Reveal this card as you draft it and note the player who passed it to you.\nThis creature attacks each combat if able.\nThis creature attacks a player you noted for cards named Test Tracker each combat if able.', ['2', '2']);
const REGICIDE = card('Test Regicide', 'Instant', 'Reveal this card as you draft it. The player to your right chooses a color, you choose another color, then the player to your left chooses a third color.\nDestroy target creature that\'s one or more of the colors chosen as you drafted cards named Test Regicide.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DEFS = [CAPTAIN, PHANTASM, TRACKER, REGICIDE, BEAR];
const board = (hand: string[], field: string[] = []): GameState => scenario(['Forest'], { defs: DEFS, p1: { hand, battlefield: field, library: ['Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Bear'] } });

describe('the draft-matters cards are fully automated', () => {
  it.each([CAPTAIN, PHANTASM, TRACKER, REGICIDE])('$name is fully automated', (d) => expect(full(d), JSON.stringify(d.automation)).toBe(true));
});

describe('nothing was noted, guessed or chosen when nothing was drafted (CR 113.6n)', () => {
  it('a "may search for a card with a name you noted" finds nothing: the hand gains no card (no applicable noted names)', () => {
    const s0 = board(['Test Captain']);
    const before = zoneNames(s0, 'hand', 'p1').length;
    const s = resolveAll(cast(s0, 'Test Captain'), { yes: true });
    expect(zoneNames(s, 'hand', 'p1').length).toBe(before - 1);
    expect(zoneNames(s, 'library', 'p1')).toContain('Test Bear');
  });
  it('"if you guessed correctly" is false: entering draws no card', () => {
    const s0 = board(['Test Phantasm']);
    const before = zoneNames(s0, 'hand', 'p1').length;
    const s = resolveAll(cast(s0, 'Test Phantasm'));
    expect(zoneNames(s, 'hand', 'p1').length).toBe(before - 1);
    expect(s.zones.stack.length).toBe(0);
  });
  it('the noted-player sentence adds no ability to the game: nothing on the stack, nothing to activate', () => {
    const s = resolveAll(cast(board(['Test Tracker']), 'Test Tracker'));
    expect(s.zones.stack.length).toBe(0);
    expect(legal(s, 'p1').filter((a) => a.kind === 'activate')).toEqual([]);
  });
  it('a spell that destroys a creature of the colors chosen as cards were drafted has no creature to target: it cannot be cast', () => {
    const s = board(['Test Regicide'], ['Test Bear']);
    expect(legal(s, 'p1').filter((a) => a.kind === 'cast' && JSON.stringify(a).includes('Test Regicide'))).toEqual([]);
  });
  it('negative: the same wording for another card name is not read (it stays manual, never a silent no-op)', () => {
    const other = card('Test Other', 'Creature — Human Pirate', 'When this creature enters, you may search your library for a card with a name you noted for cards named Test Captain, reveal it, put it into your hand, then shuffle.', ['2', '2']);
    expect(full(other)).toBe(false);
  });
});
