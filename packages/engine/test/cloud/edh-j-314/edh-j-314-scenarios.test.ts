/**
 * edh-j-314 (Commander replacement worker of B/D): the cost increase of a cast permission that depends on the spell's targets ("If that spell doesn't target a creature you control, it
 * costs {3} more to cast this way."), played through applyAction with synthetic cards compiled by the game's default compiler (invented names and wordings, design 6.10). Nothing is
 * mocked. CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { act, activate, answer, automated, card, castFrom, castable, colored, drain, find, legal, obj, pass, scenario, settle } from './support';
import type { GameState } from '../../../src/index';

const MTN = card('Test Mountain', 'Land', '{T}: Add {R}.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{2}');
const PUMP = card('Test Pump', 'Instant', 'Target creature gets +1/+1 until end of turn.', undefined, '{1}');
const GAIN = card('Test Gain', 'Sorcery', 'You gain 2 life.', undefined, '{1}');
const ADV = card('Test Advocate', 'Creature — Bird Advisor', '{0}: You may cast target instant or sorcery card from your graveyard this turn. If that spell doesn\'t target a creature you control, it costs {3} more to cast this way. If that spell would be put into your graveyard, exile it instead. Activate only once each turn.', ['1', '1']);

const untapped = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Mountain' && !s.objects[id]!.tapped).length;
const start = (lands: number, gy: string[] = ['Test Pump']) => {
  const s0 = scenario([], { p1: { battlefield: ['Test Advocate', 'Test Bear', ...Array(lands).fill('Test Mountain')], graveyard: gy }, p2: { battlefield: ['Test Bear'] }, defs: [MTN, BEAR, PUMP, GAIN, ADV] });
  const adv = find(s0, 'Test Advocate', 'battlefield', 'p1');
  const spell = s0.zones.graveyard.p1!.find((id) => gy.includes(s0.objects[id]!.defId))!;
  return { s0, adv, spell };
};
const permit = (s0: GameState, adv: string, spell: string): GameState => activate(s0, adv, 'p:0:0', { targets: [[obj(spell)]] });
const cardAt = (s: GameState, name: string, zone: 'graveyard' | 'exile') => (zone === 'graveyard' ? s.zones.graveyard.p1! : s.zones.exile).find((id) => s.objects[id]!.defId === name);

describe('CR 601.2c, 601.2f: "If that spell doesn\'t target a creature you control, it costs {3} more to cast this way."', () => {
  it('is automated', () => { expect(automated(ADV)).toBe(true); });

  it('a spell that targets a creature you control costs its normal price', () => {
    const { s0, adv, spell } = start(4);
    let s = permit(s0, adv, spell);
    expect(castable(s)).toContain(spell);
    s = castFrom(s, spell, { targets: [[obj(find(s0, 'Test Bear', 'battlefield', 'p1'))]] });
    expect(untapped(s)).toBe(3); // {1} paid
  });

  it('negative: a spell that targets only an opponent\'s creature costs {3} more', () => {
    const { s0, adv, spell } = start(4);
    let s = permit(s0, adv, spell);
    s = castFrom(s, spell, { targets: [[obj(find(s0, 'Test Bear', 'battlefield', 'p2'))]] });
    expect(untapped(s)).toBe(0); // {1} + {3}
  });

  it('negative: a spell with no target at all costs {3} more', () => {
    const { s0, adv, spell } = start(4, ['Test Gain']);
    let s = permit(s0, adv, spell);
    s = castFrom(s, spell);
    expect(untapped(s)).toBe(0);
  });

  it('the increased price must be payable: with 3 lands the opponent\'s creature cannot be the target, one of yours can', () => {
    const { s0, adv, spell } = start(3);
    const s = permit(s0, adv, spell);
    const offer = legal(s, 'p1', 'cast').find((a) => a.object === spell);
    expect(offer).toBeDefined();
    expect(() => castFrom(s, spell, { targets: [[obj(find(s0, 'Test Bear', 'battlefield', 'p2'))]] })).toThrow();
    const ok = castFrom(s, spell, { targets: [[obj(find(s0, 'Test Bear', 'battlefield', 'p1'))]] });
    expect(untapped(ok)).toBe(2);
  });

  it('negative: a creature CARD in your graveyard is not "a creature you control" (CR 109.2): a spell aimed at it pays the increase', () => {
    const RAISE = card('Test Raise', 'Sorcery', 'Return target creature card from your graveyard to your hand.', undefined, '{1}');
    const s0 = scenario([], { p1: { battlefield: ['Test Advocate', ...Array(4).fill('Test Mountain')], graveyard: ['Test Raise', 'Test Bear'] }, p2: {}, defs: [MTN, BEAR, RAISE, ADV] });
    const adv = find(s0, 'Test Advocate', 'battlefield', 'p1');
    const raise = s0.zones.graveyard.p1!.find((id) => s0.objects[id]!.defId === 'Test Raise')!;
    const bear = s0.zones.graveyard.p1!.find((id) => s0.objects[id]!.defId === 'Test Bear')!;
    const s = castFrom(permit(s0, adv, raise), raise, { targets: [[obj(bear)]] });
    expect(untapped(s)).toBe(0); // {1} + {3}
  });

  it('the spell cast this way is exiled instead of going to the graveyard (CR 614.1a)', () => {
    const { s0, adv, spell } = start(4);
    let s = permit(s0, adv, spell);
    s = castFrom(s, spell, { targets: [[obj(find(s0, 'Test Bear', 'battlefield', 'p1'))]] });
    expect(cardAt(s, 'Test Pump', 'exile')).toBeDefined();
    expect(cardAt(s, 'Test Pump', 'graveyard')).toBeUndefined();
  });

  it('negative: without the activation the card is not castable from the graveyard', () => {
    const { s0, spell } = start(4);
    expect(castable(s0)).not.toContain(spell);
  });

  it('activate only once each turn', () => {
    const { s0, adv, spell } = start(4);
    const s = permit(s0, adv, spell);
    expect(() => act(s, { type: 'activate', player: 'p1', source: adv, ability: 'p:0:0' })).toThrow();
  });
});

describe('CR 118.9, 601.2b, 202.3: "Rather than pay the mana cost for a spell, its controller may discard a card that shares a color with that spell." (any player)', () => {
  const HALLS = card('Test Halls', 'Enchantment', 'Rather than pay the mana cost for a spell, its controller may discard a card that shares a color with that spell.');
  const RBEAR = colored('Test Red Bear', 'Creature — Bear', '', ['R'], '{5}{R}', ['2', '2']);
  const RFOX = colored('Test Red Fox', 'Creature — Fox', '', ['R'], '{4}{R}', ['1', '1']);
  const GFOX = colored('Test Green Fox', 'Creature — Fox', '', ['G'], '{4}{G}', ['1', '1']);
  const RBOLT = colored('Test Red Trick', 'Instant', 'You gain 1 life.', ['R'], '{3}{R}');
  const GREY = colored('Test Grey Golem', 'Artifact Creature — Golem', '', [], '{6}', ['3', '3']);
  const defs = [HALLS, RBEAR, RFOX, GFOX, GREY, RBOLT];
  const setup = (hand1: string[], hand2: string[] = []) => scenario([], { p1: { battlefield: ['Test Halls'], hand: hand1 }, p2: { hand: hand2 }, defs });
  const altOffer = (s: GameState, player: 'p1' | 'p2', name: string) =>
    legal(s, player, 'cast').find((a) => a.object === find(s, name, 'hand', player) && typeof (a.action as { method?: string }).method === 'string' && (a.action as { method?: string }).method!.startsWith('grantedCost:'));
  const castAlt = (s0: GameState, player: 'p1' | 'p2', name: string, discard: string) => {
    const offer = altOffer(s0, player, name)!;
    let s = act(s0, offer.action);
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      if (s.pending.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s0, discard, 'hand', player)] });
      else s = settle(s);
    }
    return drain(s);
  };
  it('is automated', () => { expect(automated(HALLS)).toBe(true); });
  it('a red spell is cast with no mana by discarding another red card', () => {
    const s0 = setup(['Test Red Bear', 'Test Red Fox']);
    const s = castAlt(s0, 'p1', 'Test Red Bear', 'Test Red Fox');
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Red Bear')).toBe(true);
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === 'Test Red Fox')).toBe(true);
  });
  it('negative: no way to cast it for free when the only other card shares no color', () => {
    expect(altOffer(setup(['Test Red Bear', 'Test Green Fox']), 'p1', 'Test Red Bear')).toBeUndefined();
  });
  it('negative: a colorless spell shares no color with anything, and a lone red card cannot discard itself', () => {
    expect(altOffer(setup(['Test Grey Golem', 'Test Red Fox']), 'p1', 'Test Grey Golem')).toBeUndefined();
    expect(altOffer(setup(['Test Red Bear']), 'p1', 'Test Red Bear')).toBeUndefined();
  });
  it('any player may use it: the opponent of the controller', () => {
    const s0 = pass(setup([], ['Test Red Trick', 'Test Red Fox'])); // the opponent holds priority once the controller passes
    expect(altOffer(s0, 'p2', 'Test Red Trick')).toBeDefined();
    expect(altOffer(pass(setup([], ['Test Red Trick'])), 'p2', 'Test Red Trick')).toBeUndefined(); // negative: nothing to discard
  });
});
