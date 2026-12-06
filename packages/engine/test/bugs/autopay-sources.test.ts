/**
 * The automatic payment (the "Auto pay" button, `payCost` answered with `auto: true`, CR 601.2g-h) picks its sources well: a source that hurts its controller
 * ("Whenever ~ becomes tapped, it deals 1 damage to you") only when painless mana can't pay, the generic part with the least useful colors (colorless first,
 * then colors the rest of the cost and the cards in hand don't need), several Sol Rings before lands, and the scarce colors kept.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { synthetic } from '../m6/face-down/support';
import { act, answer, find, legal, scenario } from '../m3/scenario';

const LANDS = ['Island', 'Forest', 'Mountain'];
const tappedNames = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.tapped).map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
const untappedNames = (s: GameState): string[] => s.zones.battlefield.filter((id) => !s.objects[id]!.tapped && s.objects[id]!.controller === 'p1').map((id) => s.defs[s.objects[id]!.defId]!.name).sort();

function autoCast(s0: GameState, name: string): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'payCost' && s.pending.kind !== 'priority'; i++) {
    const k = s.pending.kind as string;
    if (k === 'chooseTargets') {
      const t = s.pending as unknown as { objects: string[] };
      s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: t.objects[0]! }] } as never);
    } else break;
  }
  return answer(s, { kind: 'payCost', auto: true });
}

describe('a land with a "becomes tapped" damage trigger is used only when painless mana cannot pay (CR 603.2, 601.2g)', () => {
  const CITY = synthetic('Test City', 'Land', '', 'Whenever Test City becomes tapped, it deals 1 damage to you.\n{T}: Add one mana of any color.');
  const SPELL = synthetic('Test WW Spell', 'Sorcery', '{1}{W}{W}', 'You gain 1 life.');
  it('{1}{W}{W} with three Cities and Sol Ring at 3 life: Sol Ring pays {1}, two Cities pay {W}{W}, the player lives', () => {
    const s0 = scenario(['Sol Ring'], { defs: [CITY, SPELL], life: 3, p1: { hand: ['Test WW Spell'], battlefield: ['Test City', 'Test City', 'Test City', 'Sol Ring'] } });
    const s = autoCast(s0, 'Test WW Spell');
    const tapped = tappedNames(s);
    expect(tapped.filter((n) => n === 'Test City').length).toBe(2);
    expect(tapped).toContain('Sol Ring');
  });
});

describe('the generic part is paid with the least useful colors (CR 601.2g-h)', () => {
  const UU = synthetic('Test UU Spell', 'Sorcery', '{1}{U}{U}', 'Draw a card.');
  const U1 = synthetic('Test U Spell', 'Sorcery', '{1}{U}', 'Draw a card.');
  it('{1}{U}{U} with Island x3 and Forest, a blue card in hand: the Forest pays {1}', () => {
    const s0 = scenario(LANDS, { defs: [UU, U1], p1: { hand: ['Test UU Spell', 'Test U Spell'], battlefield: ['Island', 'Island', 'Island', 'Forest'] } });
    const s = autoCast(s0, 'Test UU Spell');
    expect(untappedNames(s)).toEqual(['Island']);
  });
  it('Sol Ring ({1}) with Island x3 and Forest, blue cards in hand: the Forest pays', () => {
    const s0 = scenario([...LANDS, 'Sol Ring'], { defs: [UU, U1], p1: { hand: ['Sol Ring', 'Test UU Spell', 'Test U Spell'], battlefield: ['Island', 'Island', 'Island', 'Forest'] } });
    const s = autoCast(s0, 'Sol Ring');
    expect(untappedNames(s)).toEqual(['Island', 'Island', 'Island']); // Sol Ring itself is on the stack
  });
  it('{2}{W/U}{W/U} with Island x4 and Forest x3, a second such spell in hand: two Islands, two Forests', () => {
    const HY = synthetic('Test Hybrid Spell', 'Instant', '{2}{W/U}{W/U}', 'Draw a card.');
    const s0 = scenario(LANDS, { defs: [HY], p1: { hand: ['Test Hybrid Spell', 'Test Hybrid Spell'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Forest', 'Forest', 'Forest'] } });
    const s = autoCast(s0, 'Test Hybrid Spell');
    expect(untappedNames(s)).toEqual(['Forest', 'Island', 'Island']);
  });
  it('{1}{G} with Forest, Forest, Mountain and a red card in hand: a Forest pays {1}, the Mountain is kept', () => {
    const G1 = synthetic('Test G Spell', 'Sorcery', '{1}{G}', 'You gain 1 life.');
    const R = synthetic('Test R Spell', 'Instant', '{R}', 'You gain 1 life.');
    const s0 = scenario(LANDS, { defs: [G1, R], p1: { hand: ['Test G Spell', 'Test R Spell'], battlefield: ['Forest', 'Forest', 'Mountain'] } });
    const s = autoCast(s0, 'Test G Spell');
    expect(untappedNames(s)).toEqual(['Mountain']);
  });
  it('{1}{G} with Forest, Forest, Mountain and nothing in hand: the last Mountain is still kept', () => {
    const G1 = synthetic('Test G Spell', 'Sorcery', '{1}{G}', 'You gain 1 life.');
    const s0 = scenario(LANDS, { defs: [G1], p1: { hand: ['Test G Spell'], battlefield: ['Forest', 'Forest', 'Mountain'] } });
    const s = autoCast(s0, 'Test G Spell');
    expect(untappedNames(s)).toEqual(['Mountain']);
  });
  it('{5} with Island x4 and Sol Ring x3, a {2}{U}{U} card in hand: two Sol Rings and one Island, the blue spell still castable', () => {
    const FIVE = synthetic('Test Five', 'Artifact', '{5}', '');
    const SAKA = synthetic('Test Saka', 'Creature — Human', '{2}{U}{U}', '', { power: '1', toughness: '1' });
    const s0 = scenario([...LANDS, 'Sol Ring'], { defs: [FIVE, SAKA], p1: { hand: ['Test Five', 'Test Saka'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Sol Ring', 'Sol Ring', 'Sol Ring'] } });
    const s = autoCast(s0, 'Test Five');
    expect(untappedNames(s)).toEqual(['Island', 'Island', 'Island', 'Sol Ring']);
  });
});

describe('a colorless source a card in hand needs for {C} is kept (CR 106.1b, 601.2g-h)', () => {
  it('{1}{W} with Plains, Plains, Wastes and a {1}{C} card in hand: the two Plains pay', () => {
    const W1 = synthetic('Test W Spell', 'Sorcery', '{1}{W}', 'You gain 1 life.');
    const C1 = synthetic('Test C Spell', 'Instant', '{1}{C}', 'You gain 1 life.');
    const s0 = scenario([...LANDS, 'Wastes'], { defs: [W1, C1], p1: { hand: ['Test W Spell', 'Test C Spell'], battlefield: ['Plains', 'Plains', 'Wastes'] } });
    const s = autoCast(s0, 'Test W Spell');
    expect(untappedNames(s)).toEqual(['Wastes']);
  });
});

describe('a mana ability whose amount and color are known only once its cost is paid is counted for castability (CR 601.2g, 605.3a, 106.1b)', () => {
  const offered = (bf: string[], spell: string): boolean => {
    const s = scenario([...new Set([...bf, spell, 'Food Chain', 'Grizzly Bears', 'Hill Giant'])], { p1: { battlefield: bf, hand: [spell] } });
    return legal(s, 'p1', 'cast').some((x) => x.label.includes(spell));
  };
  it('Food Chain exiling Grizzly Bears pays a red Hill Giant ({3}{R}) with a Forest', () => {
    expect(offered(['Food Chain', 'Grizzly Bears', 'Forest'], 'Hill Giant')).toBe(true);
  });
  it('Food Chain exiling Grizzly Bears pays another Grizzly Bears ({1}{G})', () => {
    expect(offered(['Food Chain', 'Grizzly Bears'], 'Grizzly Bears')).toBe(true);
  });
  it('Auto pay casts Hill Giant with Food Chain: the Bears are exiled, the Giant is on the stack', () => {
    const s0 = scenario(['Food Chain', 'Grizzly Bears', 'Hill Giant', ...LANDS], { p1: { battlefield: ['Food Chain', 'Grizzly Bears', 'Forest'], hand: ['Hill Giant'] } });
    const s = autoCast(s0, 'Hill Giant');
    expect(s.zones.stack.length).toBe(1);
    expect(s.zones.exile.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Grizzly Bears')).toBe(true);
  });
});

describe('several mana abilities with extra costs are counted together for castability (CR 601.2g, 605.3a, 107.14)', () => {
  const HUB = synthetic('Test Hub', 'Land', '', '{T}: Add {C}.\n{T}, Pay {E}: Add one mana of any color.');
  const MEREN = synthetic('Test BG Creature', 'Creature — Elf', '{2}{B}{G}', '', { power: '3', toughness: '4' });
  const withEnergy = (s: GameState, n: number): GameState => { s.players.find((p) => p.id === 'p1')!.counters['energy'] = n; return s; };
  it('a {2}{B}{G} creature with two Aether Hub-like lands, Mountain x2 and 2 energy: offered, and Auto pay pays it', () => {
    const s0 = withEnergy(scenario(LANDS, { defs: [HUB, MEREN], p1: { hand: ['Test BG Creature'], battlefield: ['Test Hub', 'Test Hub', 'Mountain', 'Mountain'] } }), 2);
    expect(legal(s0, 'p1', 'cast').some((x) => x.label.includes('Test BG Creature'))).toBe(true);
    const s = autoCast(s0, 'Test BG Creature');
    expect(s.zones.stack.length).toBe(1);
    expect(s.players.find((p) => p.id === 'p1')!.counters['energy'] ?? 0).toBe(0);
  });
  it('negative: with 1 energy it is not offered (one Hub can make only one colored mana)', () => {
    const s0 = withEnergy(scenario(LANDS, { defs: [HUB, MEREN], p1: { hand: ['Test BG Creature'], battlefield: ['Test Hub', 'Test Hub', 'Mountain', 'Mountain'] } }), 1);
    expect(legal(s0, 'p1', 'cast').some((x) => x.label.includes('Test BG Creature'))).toBe(false);
  });
});

describe('Auto pay never pays with the last life while another way exists (CR 119.4, 104.3b, 601.2g-h)', () => {
  const CITY = synthetic('Test City', 'Land', '', 'Whenever Test City becomes tapped, it deals 1 damage to you.\n{T}: Add one mana of any color.');
  const ONE = synthetic('Test R Spell', 'Sorcery', '{R}', 'You gain 1 life.');
  it('1 life, City of Brass and a Treasure: the Treasure pays, the player lives', () => {
    const s0 = scenario(LANDS, { defs: [CITY, ONE, synthetic('Test Treasure', 'Artifact — Treasure', '', '{T}, Sacrifice this artifact: Add one mana of any color.')], life: 1, p1: { hand: ['Test R Spell'], battlefield: ['Test City', 'Test Treasure'] } });
    const s = autoCast(s0, 'Test R Spell');
    expect(s.zones.stack.length).toBe(1);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Treasure')).toBe(false);
    expect(s.objects[find(s, 'Test City', 'battlefield', 'p1')]!.tapped).toBe(false);
  });
  it('1 life and only City of Brass: no automatic payment; the player is asked to pay by hand', () => {
    const s0 = scenario(LANDS, { defs: [CITY, ONE], life: 1, p1: { hand: ['Test R Spell'], battlefield: ['Test City'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test R Spell', 'hand', 'p1') });
    expect(s.pending?.kind).toBe('payCost');
    expect((s.pending as unknown as { autoPayable: boolean }).autoPayable).toBe(false);
    expect(() => answer(s, { kind: 'payCost', auto: true })).toThrow(/Automatic payment/);
  });
  it('2 life, only City of Brass: Auto pay still pays (the player lives at 1)', () => {
    const s0 = scenario(LANDS, { defs: [CITY, ONE], life: 2, p1: { hand: ['Test R Spell'], battlefield: ['Test City'] } });
    const s = autoCast(s0, 'Test R Spell');
    expect(s.zones.stack.some((id) => s.objects[id]!.defId === 'Test R Spell')).toBe(true);
    expect(s.objects[find(s, 'Test City', 'battlefield', 'p1')]!.tapped).toBe(true);
  });
});
