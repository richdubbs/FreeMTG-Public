/**
 * Commander group E, worker K=1, round edh-k-26 (second part): "{T}, Exile ~ and artifacts you control named A and B: Create Vecna, a legendary 8/8 black Zombie God creature token with
 * indestructible and all triggered abilities of the exiled cards." (The Book of Vile Darkness; Scryfall rulings: the token has the abilities as they were on the exiled cards, the enters trigger of an exiled card triggers for the token itself, which is created with it), played through the engine with synthetic cards (invented names, design 6.10). Alice (p1) is the active
 * player of turn 1.
 * CR cites from memory, unverified: 111.3, 113.1, 118.3, 201.2, 602.2b, 608.2h.
 */
import { describe, expect, it } from 'vitest';
import { type GameState } from '../../../src/index';
import { act, card, find, full, legal, resolveAll, drive, scenario } from '../r3-cost/support';
import { charsOfObject } from '../../../src/rules/characteristics';

const BOOK = card('Test Dark Tome', 'Legendary Artifact — Book',
  'At the beginning of your end step, if you lost 2 or more life this turn, create a 2/2 black Zombie creature token.\n{T}, Exile Test Dark Tome and artifacts you control named Test Gaze and Test Grip: Create Test Lich, a legendary 8/8 black Zombie God creature token with indestructible and all triggered abilities of the exiled cards.', '{B}{B}{B}');
const EYE = card('Test Gaze', 'Legendary Artifact', 'When Test Gaze enters, you draw a card and you lose 2 life.\nAt the beginning of your upkeep, you may pay {2}. If you do, you draw a card and you lose 2 life.', '{2}');
const HAND = card('Test Grip', 'Legendary Artifact — Equipment', 'At the beginning of combat on your turn, you gain 1 life.\nEquip {2}', '{3}');
const OTHER = card('Test Gaze Copy', 'Artifact', '', '{0}');
const defs = [BOOK, EYE, HAND, OTHER];

const book = (s: GameState, who: 'p1' | 'p2' = 'p1'): string => find(s, 'Test Dark Tome', 'battlefield', who);
const start = (p1: (string | { name: string })[], p2: string[] = []): GameState => scenario([], { defs, p1: { battlefield: p1, library: ['Test Grip', 'Test Grip', 'Test Grip'] }, p2: { battlefield: p2 } } as never);
const activations = (s: GameState) => legal(s, 'p1', 'activate').filter((x) => x.object === book(s));
const names = (s: GameState, zone: 'battlefield' | 'exile'): string[] => s.zones[zone].map((id) => s.objects[id]!.defId).sort();
const lich = (s: GameState): string | undefined => s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token' && charsOfObject(s, s.objects[id]!).subtypes.includes('God'));
const life = (s: GameState, p: 'p1' | 'p2' = 'p1'): number => s.players.find((x) => x.id === p)!.life;

describe('"{T}, Exile ~ and artifacts you control named A and B: Create Vecna, a legendary 8/8 ... token with indestructible and all triggered abilities of the exiled cards." (CR 111.3, 113.1, 118.3, 201.2, 602.2b; The Book of Vile Darkness)', () => {
  it('is fully automated', () => expect(full(BOOK)).toBe(true));
  it('with the Book and one artifact of each name: the three are exiled as the cost and the 8/8 legendary black Zombie God with indestructible is made', () => {
    const s0 = start(['Test Dark Tome', 'Test Gaze', 'Test Grip']);
    expect(activations(s0)).toHaveLength(1);
    const s = resolveAll(drive(act(s0, activations(s0)[0]!.action)));
    expect(names(s, 'exile')).toEqual(['Test Dark Tome', 'Test Gaze', 'Test Grip']);
    const t = s.objects[lich(s)!]!;
    const c = charsOfObject(s, t);
    expect(c.supertypes).toContain('Legendary');
    expect(c.subtypes).toEqual(expect.arrayContaining(['Zombie', 'God']));
    expect(c.colors).toEqual(['B']);
    expect(c.abilities.some((a) => a.def.kind === 'keyword' && a.def.keyword === 'indestructible')).toBe(true);
    expect([Number(c.power), Number(c.toughness)]).toEqual([8, 8]);
  });
  it('the token has the triggered abilities of all three exiled cards (the Book\'s end step, the Eye\'s two, the Hand\'s combat trigger) and no activated ability of theirs', () => {
    const s0 = start(['Test Dark Tome', 'Test Gaze', 'Test Grip']);
    const s = resolveAll(drive(act(s0, activations(s0)[0]!.action)));
    const abilities = charsOfObject(s, s.objects[lich(s)!]!).abilities;
    const trig = abilities.filter((a) => a.def.kind === 'triggered').map((a) => a.def.text).sort();
    expect(trig).toHaveLength(4);
    expect(trig.join('|')).toMatch(/end step/);
    expect(trig.join('|')).toMatch(/upkeep/);
    expect(trig.join('|')).toMatch(/enters/);
    expect(trig.join('|')).toMatch(/beginning of combat/);
    expect(abilities.filter((a) => a.def.kind === 'activated')).toHaveLength(0); // the Book's own activated ability was not copied
  });
  it('the token is created WITH those abilities, so the enters trigger of the Eye triggers for the token itself: you draw a card and lose 2 life (not for the Book or the Hand, which are gone)', () => {
    const s0 = start(['Test Dark Tome', 'Test Gaze', 'Test Grip']);
    const hand0 = s0.zones.hand.p1!.length;
    const s = resolveAll(drive(act(s0, activations(s0)[0]!.action)));
    expect(s.zones.hand.p1!.length).toBe(hand0 + 1);
    expect(life(s)).toBe(life(s0) - 2);
  });
  it('a granted trigger works for the token: the Hand\'s beginning-of-combat trigger, run by the engine, is the token\'s (its controller gains 1 life)', () => {
    const s0 = start(['Test Dark Tome', 'Test Gaze', 'Test Grip']);
    let s = resolveAll(drive(act(s0, activations(s0)[0]!.action)));
    const before = life(s);
    s = resolveAll(drive(advance(s)));
    expect(life(s)).toBe(before + 1);
  });
  it('negative: with no artifact named for the second name there is no activation; the Book alone, or with one of the two, can\'t pay', () => {
    expect(activations(start(['Test Dark Tome']))).toHaveLength(0);
    expect(activations(start(['Test Dark Tome', 'Test Gaze']))).toHaveLength(0);
    expect(activations(start(['Test Dark Tome', 'Test Grip']))).toHaveLength(0);
  });
  it('negative: an artifact of the right name an opponent controls does not count, and another artifact does not stand in for it', () => {
    expect(activations(start(['Test Dark Tome', 'Test Gaze'], ['Test Grip']))).toHaveLength(0);
    expect(activations(start(['Test Dark Tome', 'Test Gaze', 'Test Gaze Copy']))).toHaveLength(0);
  });
});

import { advanceTo } from '../../m3/scenario';
/** Passes priority (the stack resolves between passes) until the beginning of combat of the current turn begins and its triggers have resolved. */
function advance(s: GameState): GameState {
  const at = advanceTo(s, s.turn.number, 'beginCombat');
  return at;
}
