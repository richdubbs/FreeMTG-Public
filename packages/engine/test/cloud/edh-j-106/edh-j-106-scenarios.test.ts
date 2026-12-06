/**
 * edh-j-106 (Commander round edh-j-106): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and wordings,
 * design 6.10). Alice (p1) controls the card under test; Bob, Cara and Dan are the other players of a four-player game. Each group has its negative cases. CR cites: Comprehensive Rules
 * (cited from memory: unverified).
 *
 *   CR 701.21a, 608.2c, 611.2a, 613.1b  "Sacrifice two Swamps. If you can't, tap ~, and an opponent may gain control of a creature you control of their choice for as long as ~ remains on
 *                                        the battlefield." (Infernal Denizen)
 *   CR 702.193a, 603.2                  "Whenever another creature you control enters and whenever you activate a power-up ability, put a +1/+1 counter on ~." (Marvel Boy, Noh-Varr)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { find, pass } from '../../m3/scenario';
import { card, counters, full } from '../cmd3/helpers';
import { mpScenario } from '../../m12/rules/helpers';
import { activate, cast, resolveAll } from '../../m5/cr-examples/helpers';

const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const onField = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => defOf(s, id) === name);
const controllerOf = (s: GameState, id: ObjectId): string => s.objects[id]!.controller;

const SWAMP = card('Test Swamp', 'Basic Land — Swamp', '', undefined);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);

// ---- Infernal Denizen ----------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 701.21a, 611.2a, 613.1b: "Sacrifice two Swamps. If you can\'t, tap ~, and an opponent may gain control of a creature you control of their choice for as long as ~ remains on the battlefield."', () => {
  const DEN = card('Test Denizen', 'Creature — Demon', '{0}: Sacrifice two Swamps. If you can\'t, tap ~, and an opponent may gain control of a creature you control of their choice for as long as ~ remains on the battlefield.', ['6', '6']);
  const play = (swamps: number, answers: (s: GameState) => DecisionAnswer[] = () => []): GameState => {
    const s0 = mpScenario({ defs: [DEN, SWAMP, BEAR], zones: { p1: { battlefield: ['Test Denizen', 'Test Bear', ...Array(swamps).fill('Test Swamp')] } } });
    const den = find(s0, 'Test Denizen', 'battlefield', 'p1');
    const s1 = activate(s0, den);
    return resolveAll(s1, answers(s1));
  };
  it('is full', () => expect(full(DEN)).toBe(true));
  it('with two Swamps they are sacrificed and nothing else happens (no tap, no opponent is asked)', () => {
    const s = play(2);
    expect(onField(s, 'Test Swamp').length).toBe(0);
    expect(s.objects[find(s, 'Test Denizen', 'battlefield', 'p1')]!.tapped).toBe(false);
    expect(s.pending?.kind).toBe('priority');
  });
  const setup = (swamps: number, extra: string[] = []): { s: GameState; den: ObjectId; bear: ObjectId } => {
    const s0 = mpScenario({ defs: [DEN, SWAMP, BEAR], zones: { p1: { battlefield: ['Test Denizen', 'Test Bear', ...extra, ...Array(swamps).fill('Test Swamp')] } } });
    return { s: s0, den: find(s0, 'Test Denizen', 'battlefield', 'p1'), bear: find(s0, 'Test Bear', 'battlefield', 'p1') };
  };
  it('with no Swamp the Denizen is tapped; I choose the opponent, who may take a creature I control of THEIR choice, for as long as the Denizen stays', () => {
    const { s: s0, den, bear } = setup(0);
    const s = resolveAll(activate(s0, den), [{ kind: 'chooseOption', ids: ['p3'] }, { kind: 'yesNo', yes: true }, { kind: 'chooseObjects', ids: [bear] }]);
    expect(s.objects[den]!.tapped).toBe(true);
    expect(controllerOf(s, bear)).toBe('p3'); // the chosen opponent, not the first one
    expect(controllerOf(s, den)).toBe('p1');
  });
  it('the opponent may decline: nothing changes hands, the Denizen is still tapped', () => {
    const { s: s0, den, bear } = setup(0);
    const s = resolveAll(activate(s0, den), [{ kind: 'chooseOption', ids: ['p2'] }, { kind: 'yesNo', yes: false }]);
    expect(s.objects[den]!.tapped).toBe(true);
    expect(controllerOf(s, bear)).toBe('p1');
  });
  it('the opponent may take the Denizen itself (their choice among creatures I control)', () => {
    const { s: s0, den } = setup(0);
    const s = resolveAll(activate(s0, den), [{ kind: 'chooseOption', ids: ['p2'] }, { kind: 'yesNo', yes: true }, { kind: 'chooseObjects', ids: [den] }]);
    expect(controllerOf(s, den)).toBe('p2');
  });
  it('the control lasts only while the Denizen is on the battlefield: it goes back to me when the Denizen is destroyed', () => {
    const KILLER = card('Test Killer', 'Creature — Assassin', '{0}: Destroy target creature.', ['1', '1']);
    const s0 = mpScenario({ defs: [DEN, SWAMP, BEAR, KILLER], zones: { p1: { battlefield: ['Test Denizen', 'Test Bear', 'Test Killer'] } } });
    const den = find(s0, 'Test Denizen', 'battlefield', 'p1');
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    let s = resolveAll(activate(s0, den), [{ kind: 'chooseOption', ids: ['p2'] }, { kind: 'yesNo', yes: true }, { kind: 'chooseObjects', ids: [bear] }]);
    expect(controllerOf(s, bear)).toBe('p2');
    s = resolveAll(activate(s, find(s, 'Test Killer', 'battlefield', 'p1'), [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: den }] }]));
    expect(onField(s, 'Test Denizen').length).toBe(0);
    expect(controllerOf(s, bear)).toBe('p1');
  });
  it('CR 609.3, 701.21a: with exactly ONE Swamp I sacrifice it and still cannot sacrifice two, so the Denizen is tapped and the opponent is asked', () => {
    const { s: s0, den, bear } = setup(1);
    const s = resolveAll(activate(s0, den), [{ kind: 'chooseOption', ids: ['p2'] }, { kind: 'yesNo', yes: true }, { kind: 'chooseObjects', ids: [bear] }]);
    expect(onField(s, 'Test Swamp').length).toBe(0);
    expect(s.objects[den]!.tapped).toBe(true);
    expect(controllerOf(s, bear)).toBe('p2');
  });
  it('negative: with three Swamps exactly two are sacrificed (the chosen ones) and the third stays; nothing else happens', () => {
    const { s: s0, den } = setup(3);
    const s = resolveAll(activate(s0, den), [{ kind: 'chooseObjects', ids: onField(s0, 'Test Swamp').slice(0, 2) }]);
    expect(onField(s, 'Test Swamp').length).toBe(1);
    expect(s.objects[den]!.tapped).toBe(false);
  });
});

// ---- Marvel Boy, Noh-Varr ---------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 702.193a, 603.2: "Whenever another creature you control enters and whenever you activate a power-up ability, put a +1/+1 counter on ~."', () => {
  const BOY = card('Test Boy', 'Creature — Hero', 'Whenever another creature you control enters and whenever you activate a power-up ability, put a +1/+1 counter on ~.', ['2', '2']);
  const POWERED = card('Test Powered', 'Creature — Hero', 'Power-up — {0}: Draw a card.', ['1', '1']);
  const PLAIN = card('Test Plain', 'Creature — Hero', '{0}: Draw a card.', ['1', '1']);
  const BEAR2 = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{0}');
  const base = (): GameState => mpScenario({ defs: [BOY, POWERED, PLAIN, BEAR2], zones: { p1: { battlefield: ['Test Boy', 'Test Powered', 'Test Plain'], hand: ['Test Bear'] }, p2: { battlefield: ['Test Powered'] } } });
  it('is full', () => expect(full(BOY)).toBe(true));
  it('activating a power-up ability of mine puts a +1/+1 counter on the creature', () => {
    let s = base();
    const boy = find(s, 'Test Boy', 'battlefield', 'p1');
    const powered = find(s, 'Test Powered', 'battlefield', 'p1');
    s = resolveAll(activate(s, powered));
    expect(counters(s, boy, '+1/+1')).toBe(1);
  });
  it('negative: an ordinary activated ability, and an opponent\'s power-up ability, add no counter', () => {
    let s = base();
    const boy = find(s, 'Test Boy', 'battlefield', 'p1');
    s = resolveAll(activate(s, find(s, 'Test Plain', 'battlefield', 'p1')));
    expect(counters(s, boy, '+1/+1')).toBe(0);
    // the opponent's power-up: give p2 priority by passing, then activate theirs
    const t = pass(s);
    expect(t.pending?.player).toBe('p2');
    const u = resolveAll(activate(t, find(t, 'Test Powered', 'battlefield', 'p2')));
    expect(counters(u, boy, '+1/+1')).toBe(0);
  });
  it('another creature entering under my control adds a counter; the Boy entering itself does not count (it is not "another")', () => {
    const base2 = (): GameState => mpScenario({ defs: [BOY, BEAR2], zones: { p1: { battlefield: ['Test Boy'], hand: ['Test Bear', 'Test Boy'] } } });
    let s = base2();
    const boy = find(s, 'Test Boy', 'battlefield', 'p1');
    s = resolveAll(cast(s, 'Test Bear'));
    expect(counters(s, boy, '+1/+1')).toBe(1);
    s = resolveAll(cast(s, 'Test Boy'));
    expect(counters(s, boy, '+1/+1')).toBe(2); // a second Boy entering is another creature for the first one, which gets a counter; the new Boy gets none for itself
    const newBoy = onField(s, 'Test Boy').find((id) => id !== boy)!;
    expect(counters(s, newBoy, '+1/+1')).toBe(0);
  });
});
