/**
 * Round edh-j-386 (code edhj386): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 107.14, 118.12, 608.2d, 701.24a, 406.1, 118.9   "Pay any amount of {E}. If you paid one or more {E} this way, shuffle your library, then exile that many cards from the top.
 *                                                      You may play one of those cards without paying its mana cost." (Vault 112: Sadistic Simulation, chapter III)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, answer, passBoth, scenario } from '../../m3/scenario';
import { card, find, full } from '../r4-cost/support';

const VAULT = card('Test Vault Sorcery', 'Sorcery', 'Pay any amount of {E}. If you paid one or more {E} this way, shuffle your library, then exile that many cards from the top. You may play one of those cards without paying its mana cost.', '{0}');
const LIFE = card('Test Free Instant', 'Instant', 'You gain 3 life.', '{3}');
const DEFS = [VAULT, LIFE];
const energyOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.counters.energy ?? 0;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('CR 107.14, 118.12, 608.2d, 701.24a: "Pay any amount of {E}. If you paid one or more {E} this way, shuffle your library, then exile that many cards from the top. You may play one of those cards ..." (Vault 112)', () => {
  it('is automated', () => expect(full(VAULT)).toBe(true));
  /** p1 holds `energy`, pays `n` and, if a card was exiled, plays the first (`play`) or none of them. */
  const run = (n: number, play: boolean, energy = 4, onlyMine = true): GameState => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Vault Sorcery'], library: Array.from({ length: 6 }, () => 'Test Free Instant') } });
    s0.players.find((x) => x.id === 'p1')!.counters = { energy };
    if (onlyMine) for (const id of [...s0.zones.library['p1']!]) if (s0.objects[id]!.defId === 'Plains') { s0.zones.library['p1'] = s0.zones.library['p1']!.filter((x) => x !== id); delete s0.objects[id]; } // a library of the six instants only
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Vault Sorcery', 'hand', 'p1') } as never);
    for (let guard = 0; guard < 60; guard++) {
      const p = s.pending;
      if (p && p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = passBoth(s); continue; }
      if (!p) break;
      if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: Math.min(n, p.max) });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: play ? p.options.slice(0, 1) : [] });
      else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected ${p.kind}`);
    }
    return s;
  };
  const libOf = (s: GameState): number => s.zones.library['p1']!.length;
  const exiledOf = (s: GameState): number => s.zones.exile.filter((id) => s.objects[id]!.owner === 'p1').length;
  it('paying 2 of 4 energy exiles two cards from the top; the one played free resolves (3 life), the other stays in exile', () => {
    const s = run(2, true);
    expect(energyOf(s, 'p1')).toBe(2);
    expect(libOf(s)).toBe(libOf(run(0, false)) - 2);
    expect(exiledOf(s)).toBe(1);
    expect(lifeOf(s, 'p1')).toBe(23);
    expect(s.zones.graveyard['p1']!.filter((id) => s.objects[id]!.defId === 'Test Free Instant').length).toBe(1);
  });
  it('negative: choosing none of the exiled cards plays nothing, both stay in exile', () => {
    const s = run(2, false);
    expect(exiledOf(s)).toBe(2);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('negative: paying no energy exiles nothing and plays nothing', () => {
    const s = run(0, true);
    expect(energyOf(s, 'p1')).toBe(4);
    expect(libOf(s)).toBe(libOf(run(0, false)));
    expect(exiledOf(s)).toBe(0);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('negative: the payment is limited to the energy held (4): paying 9 pays at most 4', () => {
    const s = run(9, false);
    expect(exiledOf(s)).toBeLessThanOrEqual(4);
    expect(energyOf(s, 'p1') + exiledOf(s)).toBe(4);
  });
  it('the cast is free: the instant costs {3} and no mana was available', () => {
    const s = run(1, true);
    expect(lifeOf(s, 'p1')).toBe(23);
  });
});

describe('CR 305.1, 608.2g: "play" includes a land card', () => {
  it('a land among the exiled cards is played from exile as part of the resolution', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Vault Sorcery'] } }); // the library is the scenario filler: Plains only
    s0.players.find((x) => x.id === 'p1')!.counters = { energy: 2 };
    const before = s0.zones.battlefield.filter((id) => s0.objects[id]!.controller === 'p1').length;
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Vault Sorcery', 'hand', 'p1') } as never);
    for (let guard = 0; guard < 60 && s.pending; guard++) {
      const p = s.pending;
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = passBoth(s); continue; }
      if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 1 });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, 1) });
      else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, 1).map((o) => o.id) });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else throw new Error(`unexpected ${p.kind}`);
    }
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1').length).toBe(before + 1);
    expect(s.zones.exile.filter((id) => s.objects[id]!.owner === 'p1').length).toBe(0);
  });
});

// ---- Ogre Battlecaster: "you may cast target instant or sorcery card from your graveyard by paying {R}{R} in addition to its other costs. If that spell would be put into a graveyard, exile it instead. When you cast that spell, ~ gets +X/+0 until end of turn, where X is that spell's mana value." ----
import { legalActions, type ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { drive } from '../r4-cost/support';

const OGRE = card('Test Ogre Mage', 'Creature — Ogre Shaman', '{0}: You may cast target instant or sorcery card from your graveyard by paying {R}{R} in addition to its other costs. If that spell would be put into a graveyard, exile it instead. When you cast that spell, this creature gets +X/+0 until end of turn, where X is that spell\'s mana value.', '{0}', ['2', '2']);
const BOLT = card('Test Ogre Bolt', 'Instant', 'You gain 3 life.', '{1}');
const BIG = card('Test Ogre Creature', 'Creature — Bear', '', '{1}', ['1', '1']);
const OGDEFS = [OGRE, BOLT, BIG];
describe('CR 601.2f, 118.8, 614.1a, 202.3: Ogre Battlecaster', () => {
  it('is automated', () => expect(full(OGRE)).toBe(true));
  const activate = (s0: GameState, target: ObjectId | null, yes = true): GameState => {
    const ogre = s0.zones.battlefield.find((x) => s0.objects[x]!.defId === 'Test Ogre Mage')!;
    const hit = legalActions(s0, 'p1').find((l) => l.kind === 'activate' && l.object === ogre)!;
    let s = drive(act(s0, { type: 'activate', player: 'p1', source: ogre, ability: (hit.action as { ability: string }).ability } as never), { targets: target === null ? [[]] : [[{ kind: 'object', id: target }]], yes: [yes] });
    for (let g = 0; g < 30 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; g++) s = drive(passBoth(s), { yes: [yes] });
    return s;
  };
  const setup = (mountains: number) => scenario(['Mountain'], { defs: OGDEFS, p1: { battlefield: ['Test Ogre Mage', ...Array.from({ length: mountains }, () => 'Mountain')], graveyard: ['Test Ogre Bolt', 'Test Ogre Creature'] } });
  const idIn = (s: GameState, zone: 'graveyard' | 'exile', name: string): ObjectId | undefined => (zone === 'graveyard' ? s.zones.graveyard['p1']! : s.zones.exile).find((x) => s.objects[x]!.defId === name);
  const lifeOf = (s: GameState): number => s.players.find((x) => x.id === 'p1')!.life;
  it('paying {R}{R} and the bolt\'s own {1}: the bolt resolves (3 life), is exiled instead of going to the graveyard, and the creature gets +1/+0', () => {
    const s0 = setup(3);
    const bolt = idIn(s0, 'graveyard', 'Test Ogre Bolt')!;
    const s = activate(s0, bolt);
    expect(lifeOf(s)).toBe(lifeOf(s0) + 3);
    expect(idIn(s, 'graveyard', 'Test Ogre Bolt')).toBeUndefined();
    expect(idIn(s, 'exile', 'Test Ogre Bolt')).toBeDefined();
    const ogre = s.zones.battlefield.find((x) => s.objects[x]!.defId === 'Test Ogre Mage')!;
    expect(Number(getChars(s, ogre).power)).toBe(3);
    expect(s.zones.battlefield.filter((x) => s.objects[x]!.defId === 'Mountain' && s.objects[x]!.tapped).length).toBe(3); // {R}{R} extra plus the bolt's {1}
  });
  it('the extra {R}{R} is really paid: with five Mountains exactly three are tapped, not one', () => {
    const s0 = setup(5);
    const s = activate(s0, idIn(s0, 'graveyard', 'Test Ogre Bolt')!);
    expect(s.zones.battlefield.filter((x) => s.objects[x]!.defId === 'Mountain' && s.objects[x]!.tapped).length).toBe(3);
  });
  it('negative: with only two red sources the extra {R}{R} can be paid but not the bolt\'s {1}: nothing is cast', () => {
    const s0 = setup(2);
    const s = activate(s0, idIn(s0, 'graveyard', 'Test Ogre Bolt')!);
    expect(lifeOf(s)).toBe(lifeOf(s0));
    expect(idIn(s, 'graveyard', 'Test Ogre Bolt')).toBeDefined();
  });
  it('negative: declining the "may" casts nothing and pays nothing', () => {
    const s0 = setup(3);
    const s = activate(s0, idIn(s0, 'graveyard', 'Test Ogre Bolt')!, false);
    expect(lifeOf(s)).toBe(lifeOf(s0));
    expect(idIn(s, 'graveyard', 'Test Ogre Bolt')).toBeDefined();
    const ogre = s.zones.battlefield.find((x) => s.objects[x]!.defId === 'Test Ogre Mage')!;
    expect(Number(getChars(s, ogre).power)).toBe(2);
  });
  it('negative: a creature card in the graveyard is not a legal target', () => {
    const s0 = setup(3);
    const ogre = s0.zones.battlefield.find((x) => s0.objects[x]!.defId === 'Test Ogre Mage')!;
    const hit = legalActions(s0, 'p1').find((l) => l.kind === 'activate' && l.object === ogre)!;
    const creature = idIn(s0, 'graveyard', 'Test Ogre Creature')!;
    expect(() => drive(act(s0, { type: 'activate', player: 'p1', source: ogre, ability: (hit.action as { ability: string }).ability } as never), { targets: [[{ kind: 'object', id: creature }]] })).toThrow();
  });
});
