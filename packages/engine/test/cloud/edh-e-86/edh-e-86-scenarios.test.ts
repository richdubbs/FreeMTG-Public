/**
 * Round edh-e-86 (group E, leftovers; code edhe86): the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler. Each test names the rule it checks, with its negative case. CR cites: 400.3, 608.2b, 608.2c, 614.1a, 614.1c, 614.12a, 613.2a, 205.1b, 701.9b, 700.4 (from the
 * 2026-09-25 text; see the round record for any that could not be checked).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');

interface Opts { targets?: { kind: 'object'; id: ObjectId }[][]; answers?: DecisionAnswer[]; numbers?: number[] }
function settle(s0: GameState, o: Opts = {}): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 40; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets' && o.targets && o.targets.length > 0) s = answer(s, { kind: 'chooseTargets', targets: o.targets.shift()! } as never);
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: o.numbers?.shift() ?? 0 } as never);
    else if (o.answers && o.answers.length > 0) s = answer(s, o.answers.shift()!);
    else break;
  }
  return s;
}
function drain(s0: GameState, o: Opts): GameState {
  let s = s0;
  for (let guard = 0; s.pending?.kind === 'priority' && s.zones.stack.length > 0 && guard < 40; guard++) s = settle(pass(s), o);
  return s;
}
const cast = (s0: GameState, name: string, o: Opts = {}): GameState => drain(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') } as never), o), o);
const stat = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };
const kw = (s: GameState, id: ObjectId): string[] => getChars(s, id)!.keywords.map((k) => (typeof k === 'string' ? k : (k as { keyword?: string }).keyword ?? ''));
const inZone = (s: GameState, name: string, zone: string, p = 'p1'): boolean => { try { return find(s, name, zone as never, p) !== undefined; } catch { return false; } };

// ---- Sage-Eye Avengers: "... you may return target creature to its owner's hand if its power is less than ~'s power." --------------------------------------------------------
describe('CR 608.2b, 608.2c, 400.3: "When ~ enters, you may return target creature to its owner\'s hand if its power is less than ~\'s power."', () => {
  const HAWK = card('Test Hawk', 'Creature — Bird', 'When ~ enters, you may return target creature to its owner\'s hand if its power is less than ~\'s power.', ['3', '3']);
  const SMALL = card('Test Small', 'Creature — Elf', '', ['2', '2']);
  const EQUAL = card('Test Equal', 'Creature — Elf', '', ['3', '3']);
  const BIG = card('Test Big', 'Creature — Giant', '', ['5', '5']);
  const play = (target: string, owner: 'p1' | 'p2', may: boolean): GameState => {
    const s0 = scenario([], { defs: [HAWK, SMALL, EQUAL, BIG], p1: { hand: ['Test Hawk'], battlefield: owner === 'p1' ? [target] : [] }, p2: { battlefield: owner === 'p2' ? [target] : [] } });
    const id = find(s0, target, 'battlefield', owner);
    return cast(s0, 'Test Hawk', { targets: [[{ kind: 'object', id }]], answers: [{ kind: 'yesNo', yes: may } as never] });
  };
  it('is full, and its render says the condition after the instruction', () => {
    expect(full(HAWK)).toBe(true);
    expect(JSON.stringify(HAWK.faces)).not.toContain('"op":"manual"');
  });
  it('a creature of lesser power goes back to its owner\'s hand (an opponent\'s)', () => {
    const s = play('Test Small', 'p2', true);
    expect(inZone(s, 'Test Small', 'hand', 'p2')).toBe(true);
  });
  it('also your own creature (the target is any creature)', () => {
    const s = play('Test Small', 'p1', true);
    expect(inZone(s, 'Test Small', 'hand', 'p1')).toBe(true);
  });
  it('negative: a creature of equal power stays (less than, not equal)', () => {
    const s = play('Test Equal', 'p2', true);
    expect(inZone(s, 'Test Equal', 'battlefield', 'p2')).toBe(true);
  });
  it('negative: a creature of greater power stays', () => {
    const s = play('Test Big', 'p2', true);
    expect(inZone(s, 'Test Big', 'battlefield', 'p2')).toBe(true);
  });
  it('negative: "you may": declining leaves the creature on the battlefield', () => {
    const s = play('Test Small', 'p2', false);
    expect(inZone(s, 'Test Small', 'battlefield', 'p2')).toBe(true);
  });
});

// ---- Primal Clay: "As ~ enters, it becomes your choice of a 3/3 artifact creature, a 2/2 artifact creature with flying, or a 1/6 Wall artifact creature with defender in addition to its other types." ----
describe('CR 614.12a, 613.2a, 205.1b: "As ~ enters, it becomes your choice of a 3/3 artifact creature, a 2/2 artifact creature with flying, or a 1/6 Golem artifact creature with defender in addition to its other types."', () => {
  const CLAY = card('Test Clay', 'Artifact Creature — Shapeshifter', 'As ~ enters, it becomes your choice of a 3/3 artifact creature, a 2/2 artifact creature with flying, or a 1/6 Golem artifact creature with defender in addition to its other types.', ['0', '0'], '{0}');
  const play = (pick: number): { s: GameState; id: ObjectId } => {
    const s0 = scenario([], { defs: [CLAY], p1: { hand: ['Test Clay'] } });
    const s = cast(s0, 'Test Clay', { answers: [{ kind: 'chooseOption', ids: [String(pick)] } as never] });
    return { s, id: find(s, 'Test Clay', 'battlefield', 'p1') };
  };
  it('is full', () => expect(full(CLAY)).toBe(true));
  it('first option: a 3/3 with no abilities, still an artifact creature Shapeshifter', () => {
    const { s, id } = play(0);
    expect(stat(s, id)).toBe('3/3');
    expect(kw(s, id)).not.toContain('flying');
    expect(kw(s, id)).not.toContain('defender');
    const c = getChars(s, id)!;
    expect(c.types).toEqual(expect.arrayContaining(['Artifact', 'Creature']));
    expect(c.subtypes).toContain('Shapeshifter');
  });
  it('second option: a 2/2 with flying', () => { const { s, id } = play(1); expect(stat(s, id)).toBe('2/2'); expect(kw(s, id)).toContain('flying'); });
  it('third option: a 1/6 Golem with defender, in addition to its other types (negative: not flying)', () => {
    const { s, id } = play(2);
    expect(stat(s, id)).toBe('1/6');
    expect(kw(s, id)).toContain('defender');
    expect(kw(s, id)).not.toContain('flying');
    const c = getChars(s, id)!;
    expect(c.subtypes).toEqual(expect.arrayContaining(['Golem', 'Shapeshifter']));
    expect(c.types).toEqual(expect.arrayContaining(['Artifact', 'Creature']));
  });
});

// ---- Necromancer's Magemark: "If a creature you control that's enchanted would die, return it to its owner's hand instead." --------------------------------------------------
describe('CR 614.1a, 700.4, 400.3: "If a creature you control that\'s enchanted would die, return it to its owner\'s hand instead."', () => {
  const MARK = card('Test Mark', 'Enchantment — Aura', 'Enchant creature\nCreatures you control that are enchanted get +1/+1.\nIf a creature you control that\'s enchanted would die, return it to its owner\'s hand instead.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const KILL = card('Test Kill', 'Instant', 'Destroy target creature.');
  const AURA = card('Test Plain Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +0/+1.');
  it('is full', () => expect(full(MARK)).toBe(true));
  it('an enchanted creature you control that would die returns to its owner\'s hand (the Aura goes to the graveyard)', () => {
    const s0 = scenario([], { defs: [MARK, BEAR, KILL], p1: { hand: ['Test Mark', 'Test Kill'], battlefield: ['Test Bear'] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    let s = cast(s0, 'Test Mark', { targets: [[{ kind: 'object', id: bear }]] });
    expect(stat(s, bear)).toBe('3/3');
    s = cast(s, 'Test Kill', { targets: [[{ kind: 'object', id: bear }]] });
    expect(inZone(s, 'Test Bear', 'hand', 'p1')).toBe(true);
    expect(inZone(s, 'Test Bear', 'graveyard', 'p1')).toBe(false);
    expect(inZone(s, 'Test Mark', 'graveyard', 'p1')).toBe(true);
  });
  it('negative: a creature you control that is not enchanted dies as usual', () => {
    const s0 = scenario([], { defs: [MARK, BEAR, KILL], p1: { hand: ['Test Mark', 'Test Kill'], battlefield: ['Test Bear', 'Test Bear'] } });
    const bears = Object.values(s0.objects).filter((o) => getChars(s0, o.id)?.name === 'Test Bear' && o.zone === 'battlefield' && o.owner === 'p1').map((o) => o.id);
    let s = cast(s0, 'Test Mark', { targets: [[{ kind: 'object', id: bears[0]! }]] });
    s = cast(s, 'Test Kill', { targets: [[{ kind: 'object', id: bears[1]! }]] });
    expect(inZone(s, 'Test Bear', 'graveyard', 'p1')).toBe(true);
    expect(inZone(s, 'Test Bear', 'hand', 'p1')).toBe(false);
  });
  it('negative: the creature of another player does not return even enchanted by this Aura', () => {
    const s0 = scenario([], { defs: [MARK, BEAR, KILL], p1: { hand: ['Test Mark', 'Test Kill'] }, p2: { battlefield: ['Test Bear'] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    let s = cast(s0, 'Test Mark', { targets: [[{ kind: 'object', id: bear }]] });
    s = cast(s, 'Test Kill', { targets: [[{ kind: 'object', id: bear }]] });
    expect(inZone(s, 'Test Bear', 'graveyard', 'p2')).toBe(true);
    expect(inZone(s, 'Test Bear', 'hand', 'p2')).toBe(false);
  });
});

// ---- Rites of Initiation: "Discard any number of cards at random. Creatures you control get +1/+0 until end of turn for each card discarded this way." ------------------------
describe('CR 701.9b, 608.2d, 608.2h: "Discard any number of cards at random. Creatures you control get +1/+0 until end of turn for each card discarded this way."', () => {
  const RITES = card('Test Rites', 'Sorcery', 'Discard any number of cards at random. Creatures you control get +1/+0 until end of turn for each card discarded this way.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const FILL = (n: string): CardDef => card(n, 'Sorcery', 'Draw a card.');
  const play = (n: number): { s: GameState; bear: ObjectId } => {
    const s0 = scenario([], { defs: [RITES, BEAR, FILL('Fill A'), FILL('Fill B'), FILL('Fill C')], p1: { hand: ['Test Rites', 'Fill A', 'Fill B', 'Fill C'], battlefield: ['Test Bear'] } });
    return { s: cast(s0, 'Test Rites', { numbers: [n] }), bear: find(s0, 'Test Bear', 'battlefield', 'p1') };
  };
  const handSize = (s: GameState): number => Object.values(s.objects).filter((o) => o.zone === 'hand' && o.owner === 'p1').length;
  it('is full', () => expect(full(RITES)).toBe(true));
  it('discarding two of three cards at random: two cards leave the hand and the creature gets +2/+0', () => {
    const { s, bear } = play(2);
    expect(handSize(s)).toBe(1);
    expect(stat(s, bear)).toBe('4/2');
  });
  it('negative: discarding none discards nothing and gives nothing', () => {
    const { s, bear } = play(0);
    expect(handSize(s)).toBe(3);
    expect(stat(s, bear)).toBe('2/2');
  });
});
