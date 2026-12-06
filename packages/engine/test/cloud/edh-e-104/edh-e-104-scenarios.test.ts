/**
 * edh-e-104 (Commander group E): the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the default compiler.
 *   CR 603.12, 118.12, 205.1b, 613.4b "You may pay {M} any number of times. When you pay ... that many +1/+1 counters, then up to that many target lands become 3/3 Wolf creatures with haste that are still lands"
 *   CR 702.33, 615.12, 614.1a        "If this spell was kicked, instead it deals 9 damage to that permanent or player and the damage can't be prevented"
 *   CR 601.2d, 614.1a, 106.1         "divided as you choose among one, two, or three targets. If at least two red mana was spent to cast it, instead it deals 4 damage to each of those permanents and/or players"
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const inZone = (s: GameState, zone: 'graveyard' | 'exile', name: string, player = 'p2'): boolean =>
  (zone === 'exile' ? s.zones.exile : s.zones.graveyard[player as 'p1' | 'p2']!).some((id) => nameOf(s, id) === name);

interface PlayOpts { kick?: boolean; targets?: TargetChoice[][]; division?: number[]; numbers?: number[] }
/** Cast `name` from p1's hand, answering every decision in order (kicker yes/no, targets one list per spec, a division, numbers), then pass priority until the stack is empty. */
function play(s0: GameState, name: string, o: PlayOpts = {}): GameState {
  const targets = [...(o.targets ?? [])];
  const numbers = [...(o.numbers ?? [])];
  const drive = (s1: GameState): GameState => {
    let s = s1;
    for (let g = 0; g < 40 && s.pending && s.pending.kind !== 'priority'; g++) {
      const d = s.pending as unknown as { kind: string; options?: { id: string }[] };
      if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.kick === true });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: o.kick === true ? [d.options![0]!.id] : [] });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: targets.shift() ?? [] });
      else if (d.kind === 'chooseDivision') s = answer(s, { kind: 'chooseDivision', amounts: o.division ?? [] } as DecisionAnswer);
      else if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: numbers.shift() ?? 0 } as DecisionAnswer);
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer);
      else break;
    }
    return s;
  };
  let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') } as never));
  for (let g = 0; g < 30 && s.zones.stack.length > 0; g++) s = drive(s.pending?.kind === 'priority' ? pass(s) : s);
  return s;
}

const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['3', '3']);
const WALL = card('Test Stone Wall', 'Creature — Wall', '', ['0', '5']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------
// Primal Adversary family: pay any number of times, that many counters, up to that many lands become 3/3 Wolf creatures with haste that are still lands
// ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------
const PACK = card('Test Wolfpack Shaman', 'Creature — Elf Shaman', 'Trample\nWhen this creature enters, you may pay {1}{G} any number of times. When you pay this cost one or more times, put that many +1/+1 counters on this creature, then up to that many target lands you control become 3/3 Wolf creatures with haste that are still lands.', ['2', '2'], '{0}');

describe('CR 603.12, 118.12, 205.1b, 613.4b: pay {1}{G} any number of times; that many counters; up to that many lands become 3/3 Wolf creatures that are still lands', () => {
  const board = (): GameState => scenario(['Forest', 'Mountain'], { defs: [PACK], p1: { hand: ['Test Wolfpack Shaman'], battlefield: ['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Mountain'] } });
  const forests = (s: GameState): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === 'Forest');
  it('the synthetic card compiles full', () => expect(full(PACK)).toBe(true));
  it('paying twice: two +1/+1 counters and two chosen lands become 3/3 Wolf creatures with haste that are still lands', () => {
    const s0 = board();
    const fs = forests(s0);
    const s = play(s0, 'Test Wolfpack Shaman', { numbers: [2], targets: [[obj(fs[0]!), obj(fs[1]!)]] });
    const shaman = find(s, 'Test Wolfpack Shaman', 'battlefield', 'p1');
    expect(s.objects[shaman]!.counters['+1/+1']).toBe(2);
    for (const id of [fs[0]!, fs[1]!]) {
      const c = getChars(s, id)!;
      expect(c.types).toContain('Land');
      expect(c.types).toContain('Creature');
      expect(c.subtypes).toContain('Wolf');
      expect(c.subtypes).toContain('Forest');
      expect(String(c.power)).toBe('3');
      expect(String(c.toughness)).toBe('3');
      expect(JSON.stringify(c.abilities ?? c.keywords ?? [])).toContain('haste');
    }
    expect(getChars(s, fs[2]!)!.types).not.toContain('Creature');
  });
  it('the change lasts for good: the lands are still 3/3 creatures on the next turn (no duration)', () => {
    const s0 = board();
    const fs = forests(s0);
    let s = play(s0, 'Test Wolfpack Shaman', { numbers: [1], targets: [[obj(fs[0]!)]] });
    s = advanceTo(s, 2, 'main1');
    expect(getChars(s, fs[0]!)!.types).toContain('Creature');
  });
  it('negative: paying once allows one target only (two are refused)', () => {
    const s0 = board();
    const fs = forests(s0);
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Wolfpack Shaman', 'hand', 'p1') } as never);
    for (let g = 0; g < 30 && s.pending && s.pending.kind !== 'chooseTargets'; g++) {
      s = s.pending.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : s.pending.kind === 'priority' ? pass(s) : s.pending.kind === 'chooseNumber' ? answer(s, { kind: 'chooseNumber', n: 1 } as DecisionAnswer) : s;
    }
    expect(s.pending?.kind).toBe('chooseTargets');
    expect(applyAction(s, { type: 'answer', player: 'p1', answer: { kind: 'chooseTargets', targets: [obj(fs[0]!), obj(fs[1]!)] } } as never).error).toBeDefined();
  });
  it('negative: paying zero times does nothing (no counters, no creature lands)', () => {
    const s0 = board();
    const s = play(s0, 'Test Wolfpack Shaman', { numbers: [0] });
    const shaman = find(s, 'Test Wolfpack Shaman', 'battlefield', 'p1');
    expect(s.objects[shaman]!.counters['+1/+1'] ?? 0).toBe(0);
    expect(forests(s).every((id) => !getChars(s, id)!.types.includes('Creature'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------
// Urza's Rage family: kicked, instead a bigger amount that can't be prevented
// ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------
const SURGE = card('Test Magma Surge', 'Instant', 'Kicker {1}\nTest Magma Surge deals 3 damage to any target. If Test Magma Surge was kicked, instead it deals 9 damage to that permanent or player and the damage can\'t be prevented.', undefined, '{R}');
const AEGIS = card('Test Aegis Charm', 'Enchantment', 'Prevent all damage that would be dealt to you.');

describe('CR 702.33, 614.1a, 615.12: kicked, "instead it deals 9 damage to that permanent or player and the damage can\'t be prevented"', () => {
  const board = (): GameState => scenario(['Mountain'], { defs: [SURGE, AEGIS], p1: { hand: ['Test Magma Surge'], battlefield: ['Mountain', 'Mountain'] }, p2: { battlefield: ['Test Aegis Charm'] } });
  it('the synthetic cards compile full', () => { for (const d of [SURGE, AEGIS]) expect(full(d), d.name).toBe(true); });
  it('not kicked: 3 damage, and the prevention effect stops it', () => {
    const s0 = board();
    const life = lifeOf(s0, 'p2');
    const s = play(s0, 'Test Magma Surge', { kick: false, targets: [[{ kind: 'player', id: 'p2' }]] });
    expect(lifeOf(s, 'p2')).toBe(life);
  });
  it('kicked: 9 damage instead of 3, not prevented by the prevention effect', () => {
    const s0 = board();
    const life = lifeOf(s0, 'p2');
    const s = play(s0, 'Test Magma Surge', { kick: true, targets: [[{ kind: 'player', id: 'p2' }]] });
    expect(lifeOf(s, 'p2')).toBe(life - 9);
  });
  it('negative: without a prevention effect the unkicked spell deals exactly 3 (the kicked amount is not added)', () => {
    const s0 = scenario(['Mountain'], { defs: [SURGE], p1: { hand: ['Test Magma Surge'], battlefield: ['Mountain', 'Mountain'] } });
    const life = lifeOf(s0, 'p2');
    expect(lifeOf(play(s0, 'Test Magma Surge', { kick: false, targets: [[{ kind: 'player', id: 'p2' }]] }), 'p2')).toBe(life - 3);
    expect(lifeOf(play(s0, 'Test Magma Surge', { kick: true, targets: [[{ kind: 'player', id: 'p2' }]] }), 'p2')).toBe(life - 9);
  });
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------
// Sundering Stroke family: divided damage, or with enough mana of one color each target takes the whole amount
// ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------
const STROKE = card('Test Rending Gale', 'Sorcery', 'Test Rending Gale deals 4 damage divided as you choose among one, two, or three targets. If at least two red mana was spent to cast this spell, instead Test Rending Gale deals 4 damage to each of those permanents and/or players.', undefined, '{1}{R}');

describe('CR 601.2d, 614.1a, 106.1: divided damage, or with two red mana spent each of those targets is dealt the whole amount', () => {
  const board = (lands: string[]): GameState => scenario(['Mountain', 'Plains'], { defs: [STROKE, WALL, BEAR], p1: { hand: ['Test Rending Gale'], battlefield: lands }, p2: { battlefield: ['Test Stone Wall', 'Test Bear'] } });
  it('the synthetic card compiles full', () => expect(full(STROKE)).toBe(true));
  it('one red mana only: the 4 damage is divided as announced (1 and 3)', () => {
    const s0 = board(['Mountain', 'Plains']);
    const wall = find(s0, 'Test Stone Wall', 'battlefield', 'p2');
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const s = play(s0, 'Test Rending Gale', { targets: [[obj(wall), obj(bear)]], division: [3, 1] });
    expect(s.objects[wall]!.damage).toBe(3);
    expect(s.zones.battlefield.includes(bear)).toBe(true);
    expect(s.objects[bear]!.damage).toBe(1);
  });
  it('two red mana: each target is dealt 4 (the Bear dies, the Wall has 4 damage)', () => {
    const s0 = board(['Mountain', 'Mountain']);
    const wall = find(s0, 'Test Stone Wall', 'battlefield', 'p2');
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const s = play(s0, 'Test Rending Gale', { targets: [[obj(wall), obj(bear)]], division: [2, 2] });
    expect(s.objects[wall]!.damage).toBe(4);
    expect(inZone(s, 'graveyard', 'Test Bear')).toBe(true);
  });
  it('negative: two red mana with one target is the same 4 damage once', () => {
    const s0 = board(['Mountain', 'Mountain']);
    const wall = find(s0, 'Test Stone Wall', 'battlefield', 'p2');
    const s = play(s0, 'Test Rending Gale', { targets: [[obj(wall)]] });
    expect(s.objects[wall]!.damage).toBe(4);
  });
});
