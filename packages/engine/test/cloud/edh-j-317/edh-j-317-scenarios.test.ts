/**
 * edh-j-317: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings), in four-player games. Each test is named after the rule it
 * checks, with its negative case. CR cites are from memory (unverified).
 *
 *   CR 500.1, 503.1, 508.1, 509.1, 603.4  "At the beginning of your upkeep, put a +1/+1 counter on enchanted creature if it attacked or blocked since your last upkeep. Otherwise, remove a +1/+1 counter from it." (Shape of the Wiitigo)
 *   CR 508.4, 608.2c, 611.2a   "Then you may put a creature card with mana value 3 or less from your hand onto the battlefield. It enters tapped and attacking and gains indestructible until end of turn." (Nick Fury, Spymaster)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type ObjectId } from '../../../src/index';
import { hasKeyword } from '../../../src/rules/characteristics';
import { act, find, answer, pass, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, toDeclareAttackers } from '../../m4/helpers';
import { mpScenario } from '../../m12/rules/helpers';
import { card, cast, counters, full, resolveAll, settle } from '../cmd3/helpers';

const NICK = card('Test Spymaster', 'Legendary Creature — Human', 'First strike\nWhenever a creature you control attacks alone, draw a card. Then you may put a creature card with mana value 3 or less from your hand onto the battlefield. It enters tapped and attacking and gains indestructible until end of turn.', ['2', '3']);
const SMALL = card('Test Small', 'Creature — Bear', '', ['1', '1'], '{2}');
const BIG = card('Test Big', 'Creature — Giant', '', ['5', '5'], '{4}{G}');
const SPARE = card('Test Spare', 'Sorcery', '', undefined, '{1}');

const board = (): GameState => mpScenario({ defs: [NICK, SMALL, BIG, SPARE], zones: { p1: { battlefield: ['Test Spymaster', 'Test Small'], hand: ['Test Small', 'Test Big'], library: ['Test Spare', 'Test Spare'] } } });
/** Pass priority until the trigger asks for the creature card. */
const toChoice = (s0: GameState): GameState => {
  let s = s0;
  for (let i = 0; i < 12 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
};
const onField = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => getChars(s, id).name === name);

describe('CR 508.4, 608.2c, 611.2a: "It enters tapped and attacking and gains indestructible until end of turn." (Nick Fury, Spymaster)', () => {
  it('is automated', () => {
    expect(full(NICK)).toBe(true);
  });

  it('a creature put onto the battlefield by an attack-alone trigger enters tapped and attacking and is indestructible, and only a card with mana value 3 or less is offered', () => {
    let s = board();
    const hero = find(s, 'Test Spymaster', 'battlefield');
    s = toDeclareAttackers(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: hero, defender: 'p2' }] });
    s = settle(s);
    s = toChoice(s);
    // the choice of the creature card: the big one is not offered (mana value 3 or less)
    const d = s.pending as { kind: string; options?: ObjectId[] } | undefined;
    expect(d?.kind).toBe('chooseObjects');
    const names = (d!.options ?? []).map((id) => getChars(s, id).name);
    expect(names).toEqual(['Test Small']);
    s = resolveAll(s, { objects: d!.options });
    const smalls = onField(s, 'Test Small');
    expect(smalls.length).toBe(2);
    const entered = smalls.find((id) => id !== find(s, 'Test Small', 'battlefield'))!;
    void entered;
    const attackers = s.combat!.attackers.map((a) => a.id);
    const fresh = smalls.filter((id) => attackers.includes(id));
    expect(fresh.length).toBe(1);
    expect(s.objects[fresh[0]!]!.tapped).toBe(true);
    expect(hasKeyword(getChars(s, fresh[0]!), 'indestructible')).toBe(true);
    // the creature that was on the battlefield already is neither attacking nor indestructible
    const old = smalls.find((id) => id !== fresh[0])!;
    expect(attackers).not.toContain(old);
    expect(hasKeyword(getChars(s, old), 'indestructible')).toBe(false);
  });

  it('declining the "may" puts nothing onto the battlefield and gives nothing to anything', () => {
    let s = board();
    const hero = find(s, 'Test Spymaster', 'battlefield');
    s = toDeclareAttackers(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: hero, defender: 'p2' }] });
    s = settle(s);
    s = toChoice(s);
    s = resolveAll(s, { objects: [] });
    expect(onField(s, 'Test Small').length).toBe(1);
    expect(hasKeyword(getChars(s, find(s, 'Test Small', 'battlefield')), 'indestructible')).toBe(false);
  });

  it('two attackers do not trigger "attacks alone" (CR 506.5)', () => {
    let s = board();
    const hero = find(s, 'Test Spymaster', 'battlefield');
    const small = find(s, 'Test Small', 'battlefield');
    s = toDeclareAttackers(s);
    const handBefore = s.zones.hand.p1!.length;
    s = declareAttackers(s, [[hero, 'p2'], [small, 'p2']]);
    expect(s.zones.stack.length).toBe(0);
    expect(s.zones.hand.p1!.length).toBe(handBefore);
  });
});

describe('CR 500.1, 503.1, 603.4: "put a +1/+1 counter on enchanted creature if it attacked or blocked since your last upkeep. Otherwise, remove a +1/+1 counter from it." (Shape of the Wiitigo)', () => {
  const SHAPE = card('Test Wiitigo Aura', 'Enchantment — Aura', 'Enchant creature\nWhen this Aura enters, put six +1/+1 counters on enchanted creature.\nAt the beginning of your upkeep, put a +1/+1 counter on enchanted creature if it attacked or blocked since your last upkeep. Otherwise, remove a +1/+1 counter from it.');
  const BEAR = card('Test Wiitigo Bear', 'Creature — Bear', '', ['2', '2'], '{2}');
  const game = (): GameState => {
    const s0 = scenario([], { defs: [SHAPE, BEAR], p1: { hand: ['Test Wiitigo Aura'], battlefield: ['Test Wiitigo Bear', 'Test Wiitigo Bear'] }, p2: { battlefield: ['Test Wiitigo Bear'] } });
    return resolveAll(cast(s0, 'Test Wiitigo Aura', { targets: [{ kind: 'object', id: find(s0, 'Test Wiitigo Bear', 'battlefield', 'p1') }] }));
  };
  /** Play on (nobody attacks or blocks unless `attackers` names the creature in the turn of its controller) up to the trigger of the given upkeep, and resolve it. */
  const toUpkeep = (s0: GameState, turn: number, attackers: Record<number, ObjectId[]> = {}): GameState => {
    let s = s0;
    for (let i = 0; i < 600 && !(s.turn.number === turn && s.turn.step === 'upkeep' && s.pending?.kind === 'priority'); i++) {
      if (s.pending?.kind === 'declareAttackers') s = declareAttackers(s, (attackers[s.turn.number] ?? []).map((id) => [id] as [ObjectId, string?]));
      else if (s.pending?.kind === 'declareBlockers') s = declareBlockers(s, []);
      else s = settle(pass(s));
    }
    return resolveAll(s);
  };
  const host = (s: GameState): ObjectId => s.objects[find(s, 'Test Wiitigo Aura', 'battlefield', 'p1')]!.attachedTo as ObjectId;

  it('is full', () => expect(full(SHAPE)).toBe(true));

  it('the enchanted creature stayed home since the last upkeep: a +1/+1 counter is removed at the next upkeep of its Aura\'s controller', () => {
    const s0 = game();
    const bear = host(s0);
    expect(counters(s0, bear, '+1/+1')).toBe(6);
    const s = toUpkeep(s0, 3);
    expect(counters(s, bear, '+1/+1')).toBe(5);
  });

  it('it attacked during its controller\'s turn: a counter is added at the next upkeep', () => {
    const s0 = game();
    const bear = host(s0);
    let s = toDeclareAttackers(s0);
    s = declareAttackers(s, [[bear, 'p2']]);
    s = toUpkeep(s, 3);
    expect(counters(s, bear, '+1/+1')).toBe(7);
  });

  it('negative: another creature attacking does not count', () => {
    const s0 = game();
    const bear = host(s0);
    const other = s0.zones.battlefield.find((id) => id !== bear && s0.objects[id]!.controller === 'p1' && getChars(s0, id).types.includes('Creature'))!;
    let s = toDeclareAttackers(s0);
    s = declareAttackers(s, [[other, 'p2']]);
    s = toUpkeep(s, 3);
    expect(counters(s, bear, '+1/+1')).toBe(5);
  });

  it('the window restarts at each upkeep: an attack before the first upkeep does not count at the second', () => {
    const s0 = game();
    const bear = host(s0);
    let s = toDeclareAttackers(s0);
    s = declareAttackers(s, [[bear, 'p2']]);
    s = toUpkeep(s, 3);
    expect(counters(s, bear, '+1/+1')).toBe(7);
    s = toUpkeep(s, 5);
    expect(counters(s, bear, '+1/+1')).toBe(6);
  });
});

