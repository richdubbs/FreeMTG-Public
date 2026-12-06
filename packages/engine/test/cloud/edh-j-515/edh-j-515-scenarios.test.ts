/**
 * Round edh-j-515 (Commander replacement worker; code edhj515): the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by
 * the game's default compiler. Each test is named after the rule it checks, with its negative cases. CR cites from memory, unverified.
 *
 *   CR 700.3, 700.3c, 701.20e, 608.2d     Phyrexian Portal ("If your library has ten or more cards in it, target opponent looks at the top ten cards of your library and separates them into two face-down piles. Exile one of
 *                                        those piles. Search the other pile for a card, put it into your hand, then shuffle the rest of that pile into your library.")
 *   CR 602.2b, 701.21a, 608.2h, 400.7j   Sword of the Ages ("{T}, Sacrifice ~ and any number of creatures you control: ~ deals X damage to any target, where X is the total power of the creatures
 *                                        sacrificed this way, then exile ~ and those creature cards.")
 */
import { describe, expect, it } from 'vitest';
import type { GameState, TargetChoice } from '../../../src/index';
import { act } from '../../m3/scenario';
import { activations, answer, passBoth, card, drive, find, full, lifeOf, named, resolveAll, scenario } from '../r3-cost/support';

const player = (id: 'p1' | 'p2'): TargetChoice => ({ kind: 'player', id });

const SWORD = card('Test Ages Blade', 'Artifact', 'This artifact enters tapped.\n{T}, Sacrifice this artifact and any number of creatures you control: This artifact deals X damage to any target, where X is the total power of the creatures sacrificed this way, then exile this artifact and those creature cards.', '{0}');
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const OGRE = card('Test Plain Ogre', 'Creature — Ogre', '', '{0}', ['4', '4']);
const THEIRS = card('Test Their Giant', 'Creature — Giant', '', '{0}', ['5', '5']);
const defs = [SWORD, BEAR, OGRE, THEIRS];

/** The sword already untapped on the battlefield (it enters tapped, CR 614.1c). */
const game = (p1: string[]): GameState => {
  const s = scenario([], { defs, p1: { battlefield: ['Test Ages Blade', ...p1] }, p2: { battlefield: ['Test Their Giant'] } });
  const id = find(s, 'Test Ages Blade', 'battlefield', 'p1');
  return { ...s, objects: { ...s.objects, [id]: { ...s.objects[id]!, tapped: false } } };
};

describe('CR 602.2b, 701.21a, 608.2h: Sword of the Ages', () => {
  it('is full', () => expect(full(SWORD), JSON.stringify(SWORD.automation)).toBe(true));

  it('sacrificing the sword and both creatures: damage equals their total power (6), then the sword and the creature cards are exiled', () => {
    const s0 = game(['Test Plain Bear', 'Test Plain Ogre']);
    const act0 = activations(s0, 'Test Ages Blade');
    expect(act0.length).toBeGreaterThan(0);
    const bear = find(s0, 'Test Plain Bear', 'battlefield', 'p1');
    const ogre = find(s0, 'Test Plain Ogre', 'battlefield', 'p1');
    let s = act(s0, act0[0]!.action as never);
    s = drive(s, { objects: [[bear, ogre]], targets: [[player('p2')]], x: [2] });
    s = resolveAll(s);
    expect(lifeOf(s, 'p2')).toBe(14);
    expect(named(s, 'Test Ages Blade', 'exile').length).toBe(1);
    expect(named(s, 'Test Plain Bear', 'exile').length).toBe(1);
    expect(named(s, 'Test Plain Ogre', 'exile').length).toBe(1);
  });

  it('negative: a creature that was not sacrificed stays; only the sacrificed one counts and is exiled', () => {
    const s0 = game(['Test Plain Bear', 'Test Plain Ogre']);
    const bear = find(s0, 'Test Plain Bear', 'battlefield', 'p1');
    let s = act(s0, activations(s0, 'Test Ages Blade')[0]!.action as never);
    s = drive(s, { objects: [[bear]], targets: [[player('p2')]], x: [1] });
    s = resolveAll(s);
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(named(s, 'Test Plain Ogre').length).toBe(1);
    expect(named(s, 'Test Plain Bear', 'exile').length).toBe(1);
    expect(named(s, 'Test Ages Blade', 'exile').length).toBe(1);
  });

  it('negative: sacrificing no creature at all still sacrifices and exiles the sword and deals 0 damage', () => {
    const s0 = game(['Test Plain Bear']);
    let s = act(s0, activations(s0, 'Test Ages Blade')[0]!.action as never);
    s = drive(s, { objects: [[]], targets: [[player('p2')]], x: [0] });
    s = resolveAll(s);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(named(s, 'Test Plain Bear').length).toBe(1);
    expect(named(s, 'Test Ages Blade', 'exile').length).toBe(1);
  });

  it('negative: creatures an opponent controls are not part of the cost', () => {
    const s0 = game([]);
    let s = act(s0, activations(s0, 'Test Ages Blade')[0]!.action as never);
    s = drive(s, { targets: [[player('p2')]] });
    expect(s.pending?.kind === 'chooseObjects' ? (s.pending as { options: string[] }).options : []).not.toContain(find(s, 'Test Their Giant', 'battlefield', 'p2'));
    s = resolveAll(s);
    expect(named(s, 'Test Their Giant').length).toBe(1);
  });
});

const GATE = card('Test Phase Gate', 'Artifact', '{3}: If your library has ten or more cards in it, target opponent looks at the top ten cards of your library and separates them into two face-down piles. Exile one of those piles. Search the other pile for a card, put it into your hand, then shuffle the rest of that pile into your library.', '{3}');
const CARDS = Array.from({ length: 12 }, (_, i) => card(`Test Pile Card ${i + 1}`, 'Artifact', '', '{0}'));

describe('CR 700.3, 700.3c, 701.20e, 608.2d: Phyrexian Portal', () => {
  const start = (libraryNames: string[], trim?: number): GameState => {
    let s = scenario(['Plains'], { defs: [GATE, ...CARDS], p1: { battlefield: ['Test Phase Gate', 'Plains', 'Plains', 'Plains'], library: libraryNames }, p2: { battlefield: [] } });
    if (trim !== undefined) s = { ...s, zones: { ...s.zones, library: { ...s.zones.library, p1: s.zones.library.p1!.slice(0, trim) } } };
    return s;
  };
  const names = CARDS.slice(0, 10).map((c) => c.name);
  const top = (s: GameState, n: number) => s.zones.library.p1!.slice(0, n);

  it('is full', () => expect(full(GATE), JSON.stringify(GATE.automation)).toBe(true));

  it('the opponent separates the top ten into piles of 3 and 7, you pick the 3-card pile to exile, search the 7-card pile for a card into your hand, and the library is shuffled (CR 700.3c: the cards never left the library)', () => {
    const s0 = start(names);
    const ten = top(s0, 10);
    let s = act(s0, activations(s0, 'Test Phase Gate')[0]!.action as never);
    s = passBoth(drive(s, { targets: [[player('p2')]] }));
    expect(s.pending?.kind).toBe('chooseObjects');
    expect((s.pending as { player: string }).player).toBe('p2');
    expect((s.pending as { options: string[] }).options.length).toBe(10);
    s = answer(s, { kind: 'chooseObjects', ids: ten.slice(0, 3) });
    expect(s.pending?.kind).toBe('chooseOption');
    expect((s.pending as { player: string }).player).toBe('p1');
    const labels = (s.pending as { options: { label: string }[] }).options.map((o) => o.label).join('|');
    expect(labels).toBe('Face-down pile 1: 3 cards|Face-down pile 2: 7 cards'); // the chooser never learns which cards are in a pile
    s = answer(s, { kind: 'chooseOption', ids: ['pile1'] });
    // pile 1 (3 cards) exiled; the search offers only the other pile's cards
    while (s.pending && s.pending.kind !== 'priority') {
      const p = s.pending as { kind: string; options?: string[] };
      expect(p.kind).toBe('chooseObjects');
      expect(p.options!.slice().sort()).toEqual(ten.slice(3).sort());
      s = answer(s, { kind: 'chooseObjects', ids: [ten[5]!] });
    }
    s = resolveAll(s);
    const defOf = (id: string): string => s0.objects[id]!.defId;
    expect(s.zones.exile.map((id) => s.objects[id]!.defId).sort()).toEqual(ten.slice(0, 3).map(defOf).sort());
    expect(s.zones.hand.p1!.map((id) => s.objects[id]!.defId)).toContain(defOf(ten[5]!));
    const lib = s.zones.library.p1!.map((id) => s.objects[id]!.defId);
    for (const id of [...ten.slice(3, 5), ...ten.slice(6)]) expect(lib).toContain(defOf(id)); // the unsearched cards of the pile stay in the library
    expect(lib).not.toContain(defOf(ten[5]!));
    expect(lib.length).toBe(s0.zones.library.p1!.length - 4);
  });

  it('negative: choosing the other pile exiles the 7-card pile instead and searches the 3-card pile; an empty pile is allowed (ruling 2004-10-04)', () => {
    const s0 = start(names);
    const ten = top(s0, 10);
    let s = act(s0, activations(s0, 'Test Phase Gate')[0]!.action as never);
    s = passBoth(drive(s, { targets: [[player('p2')]] }));
    s = answer(s, { kind: 'chooseObjects', ids: [] });
    expect((s.pending as { options: { label: string }[] }).options.map((o) => o.label).join('|')).toBe('Face-down pile 1: 0 cards|Face-down pile 2: 10 cards');
    s = answer(s, { kind: 'chooseOption', ids: ['pile2'] }); // exile the 10-card pile; the empty pile is searched
    // the search of a library is asked even with nothing to take (the other players can't tell)
    expect(s.pending?.kind).toBe('chooseObjects');
    expect((s.pending as { options: string[] }).options).toEqual([]);
    s = resolveAll(answer(s, { kind: 'chooseObjects', ids: [] }));
    expect(s.zones.exile.length).toBe(10); // all ten cards exiled with the 10-card pile; the empty pile has nothing to search
    expect(s.zones.library.p1!.length).toBe(s0.zones.library.p1!.length - 10);
    expect(zoneOf(s, 'hand', 'p1').length).toBe(s0.zones.hand.p1!.length);
  });

  it('negative: with fewer than ten cards in your library nothing is separated, exiled or searched', () => {
    const s0 = start(names, 9);
    let s = act(s0, activations(s0, 'Test Phase Gate')[0]!.action as never);
    s = drive(s, { targets: [[player('p2')]] });
    s = resolveAll(s);
    expect(s.pending === null || s.pending === undefined || s.pending.kind === 'priority').toBe(true);
    expect(s.zones.exile.length).toBe(0);
    expect(s.zones.library.p1!.length).toBe(9);
    expect(s.zones.hand.p1!.length).toBe(s0.zones.hand.p1!.length);
  });
});
const zoneOf = (s: GameState, z: 'hand' | 'library', p: 'p1' | 'p2'): string[] => s.zones[z][p]!;
