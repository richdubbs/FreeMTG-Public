/**
 * edh-k-37 scenarios (Commander lane edh-k): the reading "Until end of turn, for as long as that card remains on top of your library, play with the top card of your library revealed and you may
 * play that card without paying its mana cost." played through the engine with synthetic cards (invented names, design 6.10), with its negative cases.
 * Rules (Comprehensive Rules 2026-09-25; cites from memory, unverified):
 *   CR 611.2a, 611.2b, 514.2          the effect lasts until end of turn and only while that card is still on top
 *   CR 401.2, 401.5                   the revealed top card is revealed to every player
 *   CR 118.9, 305.1, 601.3            play that card (a spell for no mana, or a land) from the library
 *   CR 400.7                          a card that leaves the library is a new object
 */
import { describe, expect, it } from 'vitest';
import { legalActions, canSee, type GameState } from '../../../src/index';
import { act, advanceTo, card, drive, find, full, resolveAll, scenario } from '../r3-cost/support';

const APERTURE = card('Test Time Window', 'Artifact', '{5}, {T}: Shuffle your library, then reveal the top card. Until end of turn, for as long as that card remains on top of your library, play with the top card of your library revealed and you may play that card without paying its mana cost.', '{0}');
const DRAGON = card('Test Big Drake', 'Creature — Drake', '', '{6}{U}{U}', ['5', '5']);
const MEADOW = card('Test Meadow', 'Land', '', '{0}');
const SPELL = card('Test Pricey Charm', 'Sorcery', 'You gain 3 life.', '{5}');
const SCRY = card('Test Peek', 'Sorcery', 'Scry 1.', '{0}');
const OPP = card('Test Foreign Window', 'Artifact', '{5}, {T}: Target opponent reveals the top card of their library. Until end of turn, for as long as that card remains on top of your library, play with the top card of your library revealed and you may play that card without paying its mana cost.', '{0}');
const DEFS = [APERTURE, DRAGON, MEADOW, SPELL, SCRY, OPP];
const PLAINS = (n: number): string[] => Array(n).fill('Plains') as string[];
/** A library of four copies of the card (the scenario pads every library with basic lands, and the ability shuffles it first). */
const play = (name: string) => {
  const s = scenario([], { defs: DEFS, p1: { battlefield: [...PLAINS(5), 'Test Time Window'], library: Array(4).fill(name) as string[] } });
  s.zones.library.p1 = s.zones.library.p1!.filter((id) => s.objects[id]!.defId === name);
  return s;
};
const activate = (s: GameState): GameState => {
  const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === find(s, 'Test Time Window', 'battlefield', 'p1'));
  expect(a, 'activation offered').toBeDefined();
  return resolveAll(drive(act(s, a!.action)));
};
const top = (s: GameState, p = 'p1'): string => s.zones.library[p]![0]!;
const canPlayTop = (s: GameState): boolean => legalActions(s, 'p1').some((a) => (a.kind === 'cast' || a.kind === 'playLand') && a.object === top(s));

describe('CR 611.2b, 401.5, 118.9: Temporal Aperture (template eff.edhk37.untilEot.whileOnTop.revealTopAndPlayFree)', () => {
  it('is automated', () => { expect(full(APERTURE)).toBe(true); });
  it('with no activation the top card can be neither played nor seen by the opponent (nothing is revealed)', () => {
    const s = play('Test Big Drake');
    expect(canPlayTop(s)).toBe(false);
    expect(canSee(s, s.objects[top(s)]!, 'p2')).toBe(false);
  });
  it('the effect reveals the top card to the opponent and lets its controller cast it with no mana (the spell costs {8} printed, only 5 lands)', () => {
    let s = play('Test Big Drake');
    s = activate(s);
    const shown = top(s);
    expect(canSee(s, s.objects[shown]!, 'p2')).toBe(true);
    expect(canPlayTop(s)).toBe(true);
  });
  it('CR 305.1: a land on top is played from the library (a land play, not a spell)', () => {
    let s = play('Test Meadow');
    s = activate(s);
    expect(s.objects[top(s)]!.defId).toBe('Test Meadow');
    expect(legalActions(s, 'p1').some((a) => a.kind === 'playLand' && a.object === top(s))).toBe(true);
  });
  it('CR 611.2b, 400.7: once that card leaves the top (here it is cast), the next top card is neither revealed nor playable: the effect is over', () => {
    let s = play('Test Big Drake');
    s = activate(s);
    const first = top(s);
    const a = legalActions(s, 'p1').find((x) => (x.kind === 'cast' || x.kind === 'playLand') && x.object === first)!;
    s = resolveAll(drive(act(s, a.action)));
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Big Drake'), 'the 8-mana creature was cast with 5 lands').toBe(true);
    expect(s.zones.library.p1![0]).not.toBe(first);
    expect(canPlayTop(s)).toBe(false);
    expect(canSee(s, s.objects[top(s)]!, 'p2')).toBe(false);
  });
  it('CR 611.2b: if the revealed card stops being on top (a card is drawn), nothing is revealed or playable afterwards', () => {
    let s = play('Test Big Drake');
    s = activate(s);
    s = JSON.parse(JSON.stringify(s)) as GameState;
    const drawn = s.zones.library.p1!.shift()!;
    s.zones.hand.p1!.push(drawn);
    s.objects[drawn]!.zone = 'hand';
    expect(canPlayTop(s)).toBe(false);
    expect(canSee(s, s.objects[top(s)]!, 'p2')).toBe(false);
  });
  it('CR 514.2: the effect ends at the end of the turn even if the card is still on top', () => {
    let s = play('Test Big Drake');
    s = activate(s);
    const shown = top(s);
    const next = advanceTo(s, s.turn.number + 1, 'upkeep');
    expect(next.zones.library.p1![0]).toBe(shown);
    expect(next.continuousEffects.filter((e) => e.effect.s === 'permit')).toHaveLength(0);
    expect(canPlayTop(next)).toBe(false);
  });
  it('CR 611.2b: a card an arrangement renews without moving it (a scry that keeps it on top) is still the card that remains on top: the effect goes on', () => {
    const withSpell = scenario([], { defs: DEFS, p1: { battlefield: [...PLAINS(5), 'Test Time Window'], hand: ['Test Peek'], library: ['Test Big Drake'] } });
    withSpell.zones.library.p1 = withSpell.zones.library.p1!.filter((id) => withSpell.objects[id]!.defId === 'Test Big Drake').slice(0, 1);
    let t = activate(withSpell);
    const shown = top(t);
    t = resolveAll(drive(act(t, { type: 'cast', player: 'p1', card: find(t, 'Test Peek', 'hand', 'p1') })), { options: [['top']], yes: [true] });
    expect(t.zones.library.p1).toHaveLength(1);
    expect(top(t)).not.toBe(shown); // the scry renewed the id (H1)
    expect(canPlayTop(t), 'still on top, still playable').toBe(true);
    expect(canSee(t, t.objects[top(t)]!, 'p2'), 'still revealed').toBe(true);
  });
  it('the wording about an opponent revealing THEIR top card is not automated (the free play would reach the opponent\'s library)', () => {
    expect(full(OPP)).toBe(false);
  });
  it('the opponent gets no permission: p2 is offered no play of p1\'s top card', () => {
    let s = play('Test Big Drake');
    s = activate(s);
    expect(legalActions(s, 'p2').some((a) => (a.kind === 'cast' || a.kind === 'playLand') && a.object === top(s))).toBe(false);
  });
});
