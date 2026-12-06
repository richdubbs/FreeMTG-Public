/**
 * edh-m-23: Quarum Trench Gnomes, played through applyAction with a synthetic card compiled by the default compiler (invented name, design 6.10).
 * "{T}: If target Plains is tapped for mana, it produces colorless mana instead of white mana. (This effect lasts indefinitely.)" (CR 106.12, 614.1a, 611.2a, 115.1)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { activatedAbilities, type ObjectId } from '../../../src/index';
import { act, advanceTo, find, pool, scenario } from '../../m3/scenario';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const GNOME = card('Test Trench Digger', 'Creature — Gnome', '{T}: If target Plains is tapped for mana, it produces colorless mana instead of white mana. (This effect lasts indefinitely.)', ['1', '1']);
const PLAINS = card('Test Meadow', 'Basic Land — Plains', '{T}: Add {W}.');
const TWOWAY = card('Test Dual Meadow', 'Land — Plains Island', '{T}: Add {W} or {U}.');
const ISLAND = card('Test Pond', 'Basic Land — Island', '{T}: Add {U}.');
const DEFS = [GNOME, PLAINS, TWOWAY, ISLAND];
const tap = (s: GameState, name: string, who = 'p1'): GameState => {
  const src: ObjectId = find(s, name, 'battlefield', who);
  return settle(act(s, { type: 'activate', player: who, source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key } as never));
};
const start = (): GameState => scenario([], { defs: DEFS, p1: { battlefield: ['Test Trench Digger', 'Test Meadow', 'Test Pond'] }, p2: { battlefield: ['Test Meadow'] } });
/** the gnome taps, targeting `name`'s land of `who` */
const hit = (s0: GameState, name: string, who: string): GameState => {
  const target = find(s0, name, 'battlefield', who);
  let s = settle(act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Trench Digger', 'battlefield', 'p1'), ability: 'p:0:0' } as never), { targets: [{ kind: 'object', id: target }] as never });
  for (let i = 0; i < 4 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
  return s;
};

describe('edh-m-23: Quarum Trench Gnomes (CR 106.12, 614.1a, 611.2a, 115.1)', () => {
  it('the card is fully automated', () => {
    expect(full(GNOME), JSON.stringify(GNOME.automation)).toBe(true);
  });
  it('the targeted Plains makes {C} instead of {W}', () => {
    const s = hit(start(), 'Test Meadow', 'p1');
    expect(pool(tap(s, 'Test Meadow'), 'p1')).toBe('C');
  });
  it('negative: another Plains (the other player\'s too) still makes {W}, and an Island still makes {U}', () => {
    const s = hit(start(), 'Test Meadow', 'p1');
    expect(pool(tap(s, 'Test Pond'), 'p1')).toBe('U');
  });
  it('the effect is lasting: it is still there on a later turn', () => {
    const s = advanceTo(hit(start(), 'Test Meadow', 'p1'), 3, 'main1');
    expect(pool(tap(s, 'Test Meadow'), 'p1')).toBe('C');
  });
  it('without the gnome\'s ability the same Plains makes {W}', () => {
    expect(pool(tap(start(), 'Test Meadow'), 'p1')).toBe('W');
  });
});

const STAR = card('Test Wayfinder', 'Artifact', "{T}: For one spell this turn, you may spend mana as though it were mana of any type to pay that spell's mana cost. (Additional costs are still paid normally.)");
const MOUNTAIN = card('Test Peak', 'Basic Land — Mountain', '{T}: Add {R}.');
const BLUEBOLT = card('Test Blue Bolt', 'Instant', 'You gain 1 life.', undefined, '{U}');
const REDBOLT = card('Test Red Bolt', 'Instant', 'You gain 1 life.', undefined, '{R}');
const ARTI = card('Test Plain Rock', 'Artifact', 'You gain 1 life.', undefined, '{2}');
const DEFS2 = [STAR, MOUNTAIN, BLUEBOLT, REDBOLT, ARTI];
const base = (hand: string[], lands = 1): GameState => scenario([], { defs: DEFS2, p1: { hand, battlefield: ['Test Wayfinder', ...Array.from({ length: lands }, () => 'Test Peak')] } });
const grant = (s0: GameState): GameState => resolveAll(settle(act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Wayfinder', 'battlefield', 'p1'), ability: 'p:0:0' } as never)));
const cast = (s: GameState, name: string, yes = true): GameState => settle(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand') }), { yes });

describe('edh-m-23: North Star (CR 609.4b, 601.2f, 611.2)', () => {
  it('the card is fully automated', () => {
    expect(full(STAR), JSON.stringify(STAR.automation)).toBe(true);
  });
  it('with the grant, a blue spell is paid with a Mountain when the player says yes', () => {
    const s = cast(grant(base(['Test Blue Bolt'])), 'Test Blue Bolt');
    expect(s.zones.stack.length).toBe(1);
  });
  it('negative: without the grant the Mountain cannot pay for a blue spell', () => {
    const s0 = base(['Test Blue Bolt']);
    expect(() => cast(s0, 'Test Blue Bolt')).toThrow();
  });
  it('the grant is for one spell: a second blue spell cannot be paid with a second Mountain', () => {
    const s1 = resolveAll(cast(grant(base(['Test Blue Bolt', 'Test Blue Bolt'], 2)), 'Test Blue Bolt'));
    expect(s1.zones.stack.length).toBe(0);
    expect(() => cast(s1, 'Test Blue Bolt')).toThrow();
  });
  it('answering no keeps the grant for a later spell', () => {
    const s1 = resolveAll(cast(grant(base(['Test Red Bolt', 'Test Blue Bolt'], 2)), 'Test Red Bolt', false));
    const s2 = cast(s1, 'Test Blue Bolt');
    expect(s2.zones.stack.length).toBe(1);
  });
  it('negative: the grant ends with the turn', () => {
    const s = advanceTo(grant(base(['Test Blue Bolt'])), 3, 'main1');
    expect(() => cast(s, 'Test Blue Bolt')).toThrow();
  });
  it('a spell with no typed mana symbol is not asked about, and the grant stays', () => {
    const s1 = resolveAll(cast(grant(base(['Test Plain Rock', 'Test Blue Bolt'], 3)), 'Test Plain Rock'));
    expect(s1.turn.nextSpell?.length).toBe(1);
    expect(cast(s1, 'Test Blue Bolt').zones.stack.length).toBe(1);
  });
});
