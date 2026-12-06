/**
 * edh-e-119 (Commander group E): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites checked against the Comprehensive Rules of 2026-09-25 (media.wizards.com text).
 *
 *   CR 614.1a, 614.6, 700.4   "If a nontoken creature an opponent owns would die or a creature card not on the battlefield would be put into an opponent's graveyard, exile that card instead."
 *   CR 115.1, 305.1, 604.1    "Lands on the battlefield and land cards in graveyards can't be the targets of spells or abilities your opponents control." / "Your opponents can't play land cards from graveyards."
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { isTargetable } from '../../../src/rules/targets';
import { act, card, find, full, lifeOf, obj, passBoth, resolveAll, cast } from '../r3-cost/support';
import { legal, scenario } from '../../m3/scenario';
import { localIndex } from '../../m5/parser/support';

const zoneOf = (s: GameState, id: string): string => s.objects[id]!.zone;
const inZone = (s: GameState, name: string, zone: 'battlefield' | 'graveyard' | 'exile' | 'hand', player = 'p2'): boolean =>
  Object.values(s.objects).some((o) => o.defId === name && o.zone === zone && o.owner === player);

describe('CR 614.1a, 700.4: "If a nontoken creature an opponent owns would die or a creature card not on the battlefield would be put into an opponent\'s graveyard, exile that card instead."', () => {
  const WARDEN = card('Test Pyre Warden', 'Creature — Human', "If a nontoken creature an opponent owns would die or a creature card not on the battlefield would be put into an opponent's graveyard, exile that card instead.", '{0}', ['1', '1']);
  const BURN = card('Test Kill Bolt', 'Instant', 'Test Kill Bolt deals 9 damage to target creature.');
  const MAKE = card('Test Discard Spell', 'Sorcery', 'Target player discards a card.');
  const BEAR = card('Test Bob Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const MINE = card('Test Alice Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const RELIC = card('Test Bob Relic', 'Artifact', '');
  const defs = [WARDEN, BURN, MAKE, BEAR, MINE, RELIC];
  it('is full', () => expect(full(WARDEN)).toBe(true));
  it("an opponent's nontoken creature that dies is exiled instead", () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Pyre Warden'], hand: ['Test Kill Bolt'] }, p2: { battlefield: ['Test Bob Bear'] } });
    const bear = find(s0, 'Test Bob Bear', 'battlefield', 'p2');
    const s = resolveAll(cast(s0, 'Test Kill Bolt', { targets: [[obj(bear)]] }));
    expect(inZone(s, 'Test Bob Bear', 'exile')).toBe(true);
    expect(inZone(s, 'Test Bob Bear', 'graveyard')).toBe(false);
  });
  it('your own creature that dies still goes to your graveyard (negative)', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Pyre Warden', 'Test Alice Bear'], hand: ['Test Kill Bolt'] } });
    const bear = find(s0, 'Test Alice Bear', 'battlefield', 'p1');
    const s = resolveAll(cast(s0, 'Test Kill Bolt', { targets: [[obj(bear)]] }));
    expect(inZone(s, 'Test Alice Bear', 'graveyard', 'p1')).toBe(true);
    expect(inZone(s, 'Test Alice Bear', 'exile', 'p1')).toBe(false);
  });
  it('without the Warden the opponent\'s creature goes to the graveyard (negative)', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Kill Bolt'] }, p2: { battlefield: ['Test Bob Bear'] } });
    const bear = find(s0, 'Test Bob Bear', 'battlefield', 'p2');
    const s = resolveAll(cast(s0, 'Test Kill Bolt', { targets: [[obj(bear)]] }));
    expect(inZone(s, 'Test Bob Bear', 'graveyard')).toBe(true);
  });
  it("a creature card an opponent discards is exiled instead of going to the graveyard", () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Pyre Warden'], hand: ['Test Discard Spell'] }, p2: { hand: ['Test Bob Bear'] } });
    const s = resolveAll(cast(s0, 'Test Discard Spell', { targets: [[{ kind: "player", id: "p2" }]] }));
    expect(inZone(s, 'Test Bob Bear', 'exile')).toBe(true);
    expect(inZone(s, 'Test Bob Bear', 'graveyard')).toBe(false);
  });
  it("a noncreature card an opponent discards still goes to the graveyard (negative)", () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Pyre Warden'], hand: ['Test Discard Spell'] }, p2: { hand: ['Test Bob Relic'] } });
    const s = resolveAll(cast(s0, 'Test Discard Spell', { targets: [[{ kind: "player", id: "p2" }]] }));
    expect(inZone(s, 'Test Bob Relic', 'graveyard')).toBe(true);
  });
  it("a creature card YOU discard still goes to your graveyard (negative)", () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Pyre Warden'], hand: ['Test Discard Spell', 'Test Alice Bear'] } });
    const s = resolveAll(cast(s0, 'Test Discard Spell', { targets: [[{ kind: 'player', id: 'p1' }]] }));
    expect(inZone(s, 'Test Alice Bear', 'graveyard', 'p1')).toBe(true);
  });
});

describe('CR 115.1, 305.1: Tomik\'s two statics', () => {
  const TOM = card('Test Land Warden', 'Creature — Human', "Lands on the battlefield and land cards in graveyards can't be the targets of spells or abilities your opponents control.\nYour opponents can't play land cards from graveyards.", '{0}', ['1', '1']);
  const POKE = card('Test Land Poker', 'Artifact', '{T}: Destroy target land.');
  const defs = [TOM, POKE];
  it('is full', () => expect(full(TOM)).toBe(true));
  it("an opponent's ability can't target a land on the battlefield, but you can; without the creature it can", () => {
    const s = scenario(['Forest'], { defs, p1: { battlefield: ['Test Land Warden', 'Forest'] }, p2: { battlefield: ['Test Land Poker'] } });
    const forest = find(s, 'Forest', 'battlefield', 'p1');
    expect(isTargetable(s, forest, 'p2', find(s, 'Test Land Poker', 'battlefield', 'p2'))).toBe(false);
    const s2 = scenario(['Forest'], { defs, p1: { battlefield: ['Forest'] }, p2: { battlefield: ['Test Land Poker'] } });
    expect(isTargetable(s2, find(s2, 'Forest', 'battlefield', 'p1'), 'p2', find(s2, 'Test Land Poker', 'battlefield', 'p2'))).toBe(true);
  });
  it('a nonland permanent is not covered (negative)', () => {
    const s = scenario([], { defs, p1: { battlefield: ['Test Land Warden', 'Test Land Poker'] }, p2: { battlefield: ['Test Land Poker'] } });
    expect(isTargetable(s, find(s, 'Test Land Warden', 'battlefield', 'p1'), 'p2', find(s, 'Test Land Poker', 'battlefield', 'p2'))).toBe(true);
  });
  it('a land card in a graveyard can not be targeted by an opponent', () => {
    const s = scenario(['Forest'], { defs, p1: { battlefield: ['Test Land Warden'], graveyard: ['Forest'] }, p2: { battlefield: ['Test Land Poker'] } });
    const f = find(s, 'Forest', 'graveyard', 'p1');
    expect(isTargetable(s, f, 'p2', find(s, 'Test Land Poker', 'battlefield', 'p2'))).toBe(false);
    expect(lifeOf(s)).toBe(20);
    expect(zoneOf(s, f)).toBe('graveyard');
  });
  it("an opponent of the controller can't play a land card from a graveyard; with no such creature it can (and a land from hand is unaffected)", () => {
    const CRU = card('Test Grave Crucible', 'Artifact', 'You may play lands from your graveyard.');
    const d2 = [...defs, CRU];
    const plays = (s: GameState) => legal(s, 'p1', 'playLand');
    const bare = scenario(['Forest'], { defs: d2, p1: { battlefield: ['Test Grave Crucible'], graveyard: ['Forest'], hand: ['Forest'] } });
    expect(plays(bare).some((a) => a.object === find(bare, 'Forest', 'graveyard', 'p1'))).toBe(true);
    const warded = scenario(['Forest'], { defs: d2, p1: { battlefield: ['Test Grave Crucible'], graveyard: ['Forest'], hand: ['Forest'] }, p2: { battlefield: ['Test Land Warden'] } });
    expect(plays(warded).some((a) => a.object === find(warded, 'Forest', 'graveyard', 'p1'))).toBe(false);
    expect(plays(warded).some((a) => a.object === find(warded, 'Forest', 'hand', 'p1'))).toBe(true);
    // the creature's own controller is not restricted
    const own = scenario(['Forest'], { defs: d2, p1: { battlefield: ['Test Grave Crucible', 'Test Land Warden'], graveyard: ['Forest'] } });
    expect(plays(own).some((a) => a.object === find(own, 'Forest', 'graveyard', 'p1'))).toBe(true);
  });
});

describe.skipIf(localIndex() === null)('CR 712.12, 305.1: the land face of a modal double-faced card is judged as the land it is played as (Tomik; Opus review)', () => {
  const N = "Agadeem's Awakening // Agadeem, the Undercrypt";
  const TOM = card('Test Land Warden', 'Creature — Human', "Your opponents can't play land cards from graveyards.", '{0}', ['1', '1']);
  const CRU = card('Test Grave Crucible', 'Artifact', 'You may play lands from your graveyard.');
  it("with the restriction the land face can't be played from a graveyard; without it, it can", () => {
    const offers = (warded: boolean) => {
      const s = scenario([N], { defs: [TOM, CRU], p1: { battlefield: ['Test Grave Crucible'], graveyard: [N] }, p2: { battlefield: warded ? ['Test Land Warden'] : [] } });
      return legal(s, 'p1', 'playLand').filter((a) => a.object === find(s, N, 'graveyard', 'p1')).length;
    };
    expect(offers(false)).toBe(1);
    expect(offers(true)).toBe(0);
  });
});
