/**
 * Commander group F, round edh-f-13: each reading of the round played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * design 6.10), each with its negative case.
 *
 *   CR 506.3, 310.1, 614.15   "target attacking creature gets +1/+1 until end of turn. If it's attacking a battle, put a +1/+1 counter on it instead." (Rampaging Geoderm)
 *   CR 205.1b, 205.3m, 613.1d "{1}: This permanent becomes the creature type of your choice in addition to its other types until end of turn." (Mistform Sliver)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, getChars, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, pass, put, scenario } from '../../m3/scenario';
import { card, counters, full, pt, resolveAll, settle } from '../cmd3/helpers';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, who?: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who))!;

describe('CR 506.3, 310.1, 614.15: "If it\'s attacking a battle, put a +1/+1 counter on it instead." (Rampaging Geoderm)', () => {
  const RUMBLER = card('Test Rumbler', 'Creature — Beast', "Whenever you attack, target attacking creature gets +1/+1 until end of turn. If it's attacking a battle, put a +1/+1 counter on it instead.", ['3', '3']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const SIEGE = compileCard({ name: 'Test Siege', layout: 'normal', mana_cost: '{1}', type_line: 'Battle — Siege', oracle_text: '', colors: [], keywords: [], defense: '9' } as unknown as OracleCard);
  it('is full', () => expect(full(RUMBLER), JSON.stringify(RUMBLER.automation)).toBe(true));
  const attack = (atBattle: boolean): { s: GameState; bear: ObjectId } => {
    const s0 = scenario([], { defs: [RUMBLER, BEAR, SIEGE], p1: { battlefield: ['Test Rumbler', 'Test Bear'] } });
    const siege = put(s0, 'p1', 'battlefield', 'Test Siege');
    s0.objects[siege]!.protector = 'p2';
    s0.objects[siege]!.counters = { ...s0.objects[siege]!.counters, defense: 9 };
    let s = toDeclareAttackers(s0);
    const bear = on(s, 'Test Bear');
    s = declareAttackers(s, [[bear, atBattle ? (siege as unknown as PlayerId) : 'p2']]);
    for (let guard = 0; guard < 20 && s.pending && s.pending.kind !== 'priority'; guard++) {
      s = s.pending.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] }) : settle(s);
    }
    for (let guard = 0; guard < 20 && s.zones.stack.length > 0; guard++) s = settle(pass(s));
    return { s, bear };
  };
  it('the target attacks a battle: it gets a +1/+1 counter and no until-end-of-turn bonus (3/3 from the counter alone)', () => {
    const { s, bear } = attack(true);
    expect(counters(s, bear, '+1/+1')).toBe(1);
    expect(pt(s, bear)).toBe('3/3');
  });
  it('negative: the target attacks a player: +1/+1 until end of turn, no counter', () => {
    const { s, bear } = attack(false);
    expect(counters(s, bear, '+1/+1')).toBe(0);
    expect(pt(s, bear)).toBe('3/3');
    const later = advanceTo(s, 2, 'upkeep');
    expect(pt(later, bear)).toBe('2/2');
  });
});

describe('CR 205.1b, 205.3m, 613.1d: "becomes the creature type of your choice in addition to its other types until end of turn" (Mistform Sliver)', () => {
  const LORD = card('Test Shifting Sliver', 'Creature — Sliver', 'All Slivers have "{0}: This permanent becomes the creature type of your choice in addition to its other types until end of turn."', ['1', '1']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  it('is full', () => expect(full(LORD), JSON.stringify(LORD.automation)).toBe(true));
  const board = (): GameState => scenario([], { defs: [LORD, BEAR], p1: { battlefield: ['Test Shifting Sliver', 'Test Bear'] } });
  it('the Sliver adds the chosen creature type to its own and keeps Sliver; the effect ends at end of turn', () => {
    let s = board();
    const src = on(s, 'Test Shifting Sliver');
    s = act(s, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key } as never);
    for (let guard = 0; guard < 30 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
      const d = s.pending!;
      if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: 'Goblin' } as never);
      else if (d.kind === 'priority') s = pass(s);
      else s = settle(s);
    }
    expect([...getChars(s, src)!.subtypes].sort()).toEqual(['Goblin', 'Sliver']);
    s = advanceTo(s, 2, 'upkeep');
    expect(getChars(s, src)!.subtypes).toEqual(['Sliver']);
  });
  it('review: another Sliver has the ability too, and two activations add both types (each choice is kept, CR 205.1b)', () => {
    const OTHER = card('Test Plain Sliver', 'Creature — Sliver', '', ['1', '1']);
    let s = scenario([], { defs: [LORD, BEAR, OTHER], p1: { battlefield: ['Test Shifting Sliver', 'Test Plain Sliver'] } });
    const src = on(s, 'Test Plain Sliver');
    for (const type of ['Goblin', 'Elf']) {
      s = act(s, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key } as never);
      for (let guard = 0; guard < 30 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
        const d = s.pending!;
        if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: type } as never);
        else if (d.kind === 'priority') s = pass(s);
        else s = settle(s);
      }
    }
    expect([...getChars(s, src)!.subtypes].sort()).toEqual(['Elf', 'Goblin', 'Sliver']);
    expect(getChars(s, on(s, 'Test Shifting Sliver'))!.subtypes).toEqual(['Sliver']);
  });
  it('negative: a creature that is no Sliver does not get the ability', () => {
    const s = board();
    expect(activatedAbilities(s, s.objects[on(s, 'Test Bear')]!).length).toBe(0);
    expect(resolveAll(s).zones.stack.length).toBe(0);
  });
});
