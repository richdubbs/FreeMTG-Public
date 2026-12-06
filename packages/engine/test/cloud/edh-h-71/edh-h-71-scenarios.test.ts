/**
 * Commander group F, third wave, round edh-h-71 (big piece it-in-granted-quote): the round's readings played through the engine with synthetic cards compiled by the game's
 * default compiler (invented names, design 6.10), with their negative cases. CR cites from memory (unverified).
 *
 *   CR 613.1f, 508.1c, 509.1b, 604.1, 113.1a, 122.1
 *     "Enchanted creature can't attack or block. It loses all abilities and has "{T}: Remove a task counter from ~. Then if it has no task counters on it, destroy ~."" (Heliod's
 *     Punishment): the enchanted creature can neither attack nor block and has no abilities of its own but the granted one; each use removes a counter from the AURA, and when it has
 *     none the Aura is destroyed ("it" in the quote is the Aura, which the quote named before).
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, applyAction, type GameState, type ObjectId } from '../../../src/index';
import { getChars, hasKeyword } from '../../../src/rules/characteristics';
import { act, find, put, scenario } from '../../m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers, tweak } from '../../m4/helpers';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const AURA = card('Test Task Mantle', 'Enchantment — Aura', 'Enchant creature\nThis Aura enters with four task counters on it.\nEnchanted creature can\'t attack or block. It loses all abilities and has "{T}: Remove a task counter from Test Task Mantle. Then if it has no task counters on it, destroy Test Task Mantle."');
const FLIER = card('Test Sky Hawk', 'Creature — Bird', 'Flying\n{T}: You gain 1 life.', ['2', '2']);
const PLAIN = card('Test Lone Bear', 'Creature — Bear', '', ['2', '2']);
const defs = [AURA, FLIER, PLAIN];
const bf = (s: GameState, defId: string, p: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && s.objects[id]!.controller === p);
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
/** p1 controls the Hawk; the Mantle (with `counters` task counters) is attached to it. */
const board = (counters = 4, attachTo: 'hawk' | 'none' = 'hawk'): GameState => {
  const s0 = scenario([], { defs, p1: { battlefield: ['Test Sky Hawk', 'Test Lone Bear'] }, p2: { battlefield: [] } });
  return tweak(s0, (t) => {
    const aura = put(t, 'p1', 'battlefield', { name: 'Test Task Mantle', counters: { task: counters } });
    if (attachTo === 'hawk') t.objects[aura]!.attachedTo = bf(t, 'Test Sky Hawk', 'p1')[0]!;
  });
};
const activate = (s: GameState, src: ObjectId): GameState => resolveAll(settle(act(s, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key })));
const untap = (s: GameState, id: ObjectId): GameState => tweak(s, (t) => { t.objects[id]!.tapped = false; });

describe('CR 613.1f, 508.1c, 509.1b, 113.1a: "Enchanted creature can\'t attack or block. It loses all abilities and has "{T}: Remove a task counter from ~. Then if it has no task counters on it, destroy ~."" (Heliod\'s Punishment)', () => {
  it('is full', () => expect(full(AURA), JSON.stringify(AURA.automation)).toBe(true));
  it('the enchanted creature has lost flying and its own tap ability and has only the granted one', () => {
    const s = board();
    const hawk = bf(s, 'Test Sky Hawk', 'p1')[0]!;
    expect(hasKeyword(getChars(s, hawk)!, 'flying')).toBe(false);
    const abilities = activatedAbilities(s, s.objects[hawk]!);
    expect(abilities.length).toBe(1);
    expect(JSON.stringify(abilities[0]!.def)).toContain('task');
  });
  it('it can\'t attack, and the same attack by the unenchanted Hawk is accepted (the Bear can too)', () => {
    const attack = (s: GameState, id: ObjectId) => applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'declareAttackers', attacks: [{ attacker: id, defender: 'p2' }] } } as never);
    const s = toDeclareAttackers(board());
    expect(attack(s, bf(s, 'Test Sky Hawk', 'p1')[0]!).error).toBeDefined();
    expect(attack(s, bf(s, 'Test Lone Bear', 'p1')[0]!).error).toBeUndefined();
    const free = toDeclareAttackers(board(4, 'none'));
    expect(attack(free, bf(free, 'Test Sky Hawk', 'p1')[0]!).error).toBeUndefined(); // the control: the same attack is legal without the Aura
  });
  it('it can\'t block, and the unenchanted Hawk can', () => {
    const blockWith = (enchanted: boolean): string | undefined => {
      const s0 = scenario([], { defs, p1: { battlefield: ['Test Lone Bear'] }, p2: { battlefield: ['Test Sky Hawk'] } });
      const s1 = tweak(s0, (t) => {
        if (!enchanted) return;
        const aura = put(t, 'p2', 'battlefield', { name: 'Test Task Mantle', counters: { task: 4 } });
        t.objects[aura]!.attachedTo = bf(t, 'Test Sky Hawk', 'p2')[0]!;
      });
      const s = passUntil(declareAttackers(toDeclareAttackers(s1), [[bf(s1, 'Test Lone Bear', 'p1')[0]!]]), (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'combatDamage' || x.turn.step === 'endCombat', 'blockers or damage');
      if (s.pending?.kind !== 'declareBlockers') return 'no block decision';
      return applyAction(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer: { kind: 'declareBlockers', blocks: [{ blocker: bf(s, 'Test Sky Hawk', 'p2')[0]!, attacker: bf(s, 'Test Lone Bear', 'p1')[0]! }] } } as never).error?.message;
    };
    expect(blockWith(false)).toBeUndefined(); // the control: the Hawk may block
    expect(blockWith(true)).toBeDefined(); // enchanted: refused (or no block decision is offered at all)
  });
  it('each use removes one counter from the AURA (not from the creature) and the Aura stays while it has counters', () => {
    let s = board(4);
    const hawk = bf(s, 'Test Sky Hawk', 'p1')[0]!;
    s = activate(s, hawk);
    const aura = bf(s, 'Test Task Mantle', 'p1')[0]!;
    expect(s.objects[aura]!.counters['task']).toBe(3);
    expect(s.objects[hawk]!.counters['task'] ?? 0).toBe(0);
    s = activate(untap(s, hawk), hawk);
    s = activate(untap(s, hawk), hawk);
    expect(bf(s, 'Test Task Mantle', 'p1').length).toBe(1);
    expect(s.objects[bf(s, 'Test Task Mantle', 'p1')[0]!]!.counters['task']).toBe(1);
  });
  it('the use that removes the last counter destroys the Aura; the creature gets its own abilities back', () => {
    let s = board(1);
    const hawk = bf(s, 'Test Sky Hawk', 'p1')[0]!;
    s = activate(s, hawk);
    expect(bf(s, 'Test Task Mantle', 'p1')).toEqual([]);
    expect(hasKeyword(getChars(s, hawk)!, 'flying')).toBe(true);
    expect(life(s, 'p1')).toBe(20); // the Hawk's own "gain 1 life" was lost while enchanted and the granted ability does not gain life
  });
  it('negative: a tapped creature can\'t pay the {T} cost: no counter is removed', () => {
    const s0 = board(4);
    const hawk = bf(s0, 'Test Sky Hawk', 'p1')[0]!;
    const s1 = tweak(s0, (t) => { t.objects[hawk]!.tapped = true; });
    expect(activatedAbilities(s1, s1.objects[hawk]!).length).toBe(1);
    const r = applyAction(s1, { type: 'activate', player: 'p1', source: hawk, ability: activatedAbilities(s1, s1.objects[hawk]!)[0]!.key } as never);
    expect(r.error).toBeDefined();
  });
  it('negative: an unenchanted creature keeps flying and its own ability, and the Aura\'s granted ability is not on it', () => {
    const s = board(4, 'none');
    const hawk = bf(s, 'Test Sky Hawk', 'p1')[0]!;
    expect(hasKeyword(getChars(s, hawk)!, 'flying')).toBe(true);
    expect(JSON.stringify(activatedAbilities(s, s.objects[hawk]!)[0]!.def)).not.toContain('task');
  });
});
