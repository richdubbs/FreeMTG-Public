/**
 * Group F, round edh-h-35: the round's readings and engine changes played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler, in two-player games (p1 is the active player of turn 1, p2 of turn 2). Each group has its negative cases. CR cites are from memory (unverified: this
 * session has no Comprehensive Rules text).
 *
 *   CR 601.2a, 400.7d, 611.2a   "Target creature you cast this turn has base power and toughness 0/1 until your next upkeep. At the beginning of your next upkeep, put a +1/+1
 *                               counter on that creature." (Cycle of Life)
 *   CR 607.2d, 615.1a, 105.2    "Prevent all damage that would be dealt to enchanted creature by sources of the last chosen color." (Chromatic Armor)
 *   CR 615.7, 611.2c, 105.2     "Prevent the next 1 damage that would be dealt to target creature and each other creature that shares a color with it this turn." (Wojek Apothecary)
 *   CR 605.3b, 602.2, 603.7     "{1}: Add {W}. If this ability has been activated four or more times this turn, sacrifice this creature at the beginning of the next end step."
 *                               (Farrelite Priest, Initiates of the Ebon Hand)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, find, legal, scenario } from '../../m3/scenario';
import { answer } from '../../m12/rules/helpers';
import { full, named, pt, resolveAll, settle } from '../cmd3/helpers';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
function mk(name: string, type: string, text: string, p?: [string, string], colors: string[] = [], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
/** Pass (declaring no attackers and no blockers) until `done`; stops at any other decision, which the caller answers. */
function go(s0: GameState, done: (s: GameState) => boolean): GameState {
  let s = s0;
  for (let guard = 0; !done(s) && guard < 400; guard++) {
    const d = s.pending;
    if (!d || s.result) break;
    if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else break;
  }
  return s;
}
const at = (turn: number, step: GameState['turn']['step']) => (s: GameState): boolean => s.turn.number === turn && s.turn.step === step;
const onField = (s: GameState, id: ObjectId): boolean => s.objects[id]?.zone === 'battlefield';
/** Answer the pending choice of a color ('R', 'U', ...), whichever decision asks it. */
const choosing = (s: GameState): boolean => s.pending?.kind === 'chooseColor' || s.pending?.kind === 'chooseOption';
function pick(s: GameState, color: 'R' | 'U'): GameState {
  const d = s.pending;
  if (d?.kind === 'chooseColor') return answer(s, { kind: 'chooseColor', color });
  if (d?.kind !== 'chooseOption') throw new Error(`no color to choose: ${d?.kind}`);
  const word = color === 'R' ? 'red' : 'blue';
  const o = d.options.find((x) => x.label.toLowerCase().includes(word) || x.id === color);
  if (!o) throw new Error(`no option ${word} among ${d.options.map((x) => `${x.id}:${x.label}`).join(', ')}`);
  return answer(s, { kind: 'chooseOption', ids: [o.id] });
}
const castCard = (s: GameState, name: string, targets: TargetChoice[] = [], player = 'p1'): GameState => settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never), { targets });

const BEAR = mk('Test Bear', 'Creature — Bear', '', ['2', '2'], ['G']);
const OX = mk('Test Ox', 'Creature — Ox', '', ['4', '4']);
const CYCLE = mk('Test Cycle', 'Enchantment', "Return this enchantment to its owner's hand: Target creature you cast this turn has base power and toughness 0/1 until your next upkeep. At the beginning of your next upkeep, put a +1/+1 counter on that creature.");
const ARMOR = mk('Test Armor', 'Enchantment — Aura', 'Enchant creature\nAs this Aura enters, choose a color.\nPrevent all damage that would be dealt to enchanted creature by sources of the last chosen color.\n{0}: Choose a color.');
const REDBOLT = mk('Test Red Bolt', 'Instant', 'Test Red Bolt deals 3 damage to target creature.', undefined, ['R']);
const BLUEBOLT = mk('Test Blue Bolt', 'Instant', 'Test Blue Bolt deals 3 damage to target creature.', undefined, ['U']);
const MEDIC = mk('Test Medic', 'Creature — Human Cleric', '{0}: Prevent the next 1 damage that would be dealt to target creature and each other creature that shares a color with it this turn.', ['1', '4'], ['W']);
const ELF = mk('Test Elf', 'Creature — Elf', '', ['1', '1'], ['G']);
const DRUID = mk('Test Druid', 'Creature — Elf Druid', '', ['1', '1'], ['G', 'U']);
const IMP = mk('Test Imp', 'Creature — Imp', '', ['1', '1'], ['R']);
const GOLEM = mk('Test Golem', 'Artifact Creature — Golem', '', ['1', '1']);
const SWEEP = mk('Test Sweep', 'Instant', 'Test Sweep deals 1 damage to each creature.', undefined, ['R']);
const PRIEST = mk('Test Priest', 'Creature — Human Cleric', '{0}: Add {W}. If this ability has been activated four or more times this turn, sacrifice this creature at the beginning of the next end step.', ['1', '3'], ['W']);
const DEFS: CardDef[] = [BEAR, OX, CYCLE, ARMOR, REDBOLT, BLUEBOLT, MEDIC, ELF, DRUID, IMP, GOLEM, SWEEP, PRIEST];

describe('the synthetic cards are automated', () => {
  it('every synthetic card plays fully', () => {
    for (const d of DEFS) expect(full(d) && !JSON.stringify(d.faces).includes('"op":"manual"'), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true);
  });
});

describe('CR 601.2a, 400.7d, 611.2a: "Target creature you cast this turn has base power and toughness 0/1 until your next upkeep. At the beginning of your next upkeep, put a +1/+1 counter on that creature." (Cycle of Life)', () => {
  const start = (): { s: GameState; bear: ObjectId; ox: ObjectId; cycle: ObjectId } => {
    let s = scenario([], { p1: { hand: ['Test Bear'], battlefield: ['Test Cycle', 'Test Ox'] }, p2: { hand: ['Test Bear'], battlefield: [] }, defs: DEFS });
    s = resolveAll(castCard(s, 'Test Bear'));
    return { s, bear: find(s, 'Test Bear', 'battlefield', 'p1'), ox: named(s, 'Test Ox')[0]!, cycle: named(s, 'Test Cycle')[0]! };
  };
  const activateOn = (s: GameState, cycle: ObjectId, target: ObjectId): GameState => resolveAll(settle(act(s, { type: 'activate', player: 'p1', source: cycle, ability: 'p:0:0' } as never), { targets: [obj(target)] }));
  it('the creature cast this turn is 0/1 until your next upkeep, then gets a +1/+1 counter; the enchantment went back to its owner\'s hand as the cost', () => {
    const { s, bear, cycle } = start();
    const after = activateOn(s, cycle, bear);
    expect(pt(after, bear)).toBe('0/1');
    expect(after.objects[cycle]?.zone === 'battlefield').toBe(false);
    expect(after.zones.hand['p1']!.some((id) => after.defs[after.objects[id]!.defId]!.name === 'Test Cycle')).toBe(true);
    expect(pt(go(after, at(2, 'main1')), bear)).toBe('0/1');
    const next = resolveAll(go(after, at(3, 'upkeep')));
    expect(pt(go(next, at(3, 'main1')), bear)).toBe('3/3');
    expect(next.objects[bear]!.counters['+1/+1']).toBe(1);
  });
  it('negative: a creature that was already on the battlefield (not cast this turn) is no legal target', () => {
    const { s, ox, cycle } = start();
    expect(() => activateOn(s, cycle, ox)).toThrow();
  });
  it('negative: a creature an opponent cast this turn is no legal target ("you cast"), and a creature you cast is no legal target on a later turn', () => {
    const { s, bear, cycle } = start();
    let t = go(s, at(2, 'main1'));
    t = resolveAll(castCard(t, 'Test Bear', [], 'p2'));
    const theirs = find(t, 'Test Bear', 'battlefield', 'p2');
    const mine = go(t, at(3, 'main1'));
    expect(() => activateOn(mine, cycle, theirs)).toThrow();
    expect(() => activateOn(mine, cycle, bear)).toThrow();
  });
});

describe('CR 607.2d, 615.1a, 105.2: "Prevent all damage that would be dealt to enchanted creature by sources of the last chosen color." (Chromatic Armor)', () => {
  /** p1 enchants the Ox with the Armor, choosing red as it enters. */
  const start = (): { s: GameState; ox: ObjectId; armor: ObjectId } => {
    let s = scenario([], { p1: { hand: ['Test Armor', 'Test Red Bolt', 'Test Red Bolt', 'Test Blue Bolt', 'Test Blue Bolt'], battlefield: ['Test Ox'] }, p2: { battlefield: [] }, defs: DEFS });
    const ox = named(s, 'Test Ox')[0]!;
    s = castCard(s, 'Test Armor', [obj(ox)]);
    for (let guard = 0; guard < 10 && !(s.pending?.kind === 'priority' && s.zones.stack.length === 0); guard++) s = choosing(s) ? pick(s, 'R') : s.pending?.kind === 'priority' ? act(s, { type: 'pass', player: s.pending.player }) : settle(s);
    return { s, ox, armor: named(s, 'Test Armor')[0]! };
  };
  const bolt = (s: GameState, name: string, ox: ObjectId): GameState => resolveAll(castCard(s, name, [obj(ox)]));
  it('damage from a source of the chosen color is prevented; damage from a source of another color is dealt (negative)', () => {
    const { s, ox } = start();
    const red = bolt(s, 'Test Red Bolt', ox);
    expect(red.objects[ox]!.damage).toBe(0);
    const blue = bolt(red, 'Test Blue Bolt', ox);
    expect(blue.objects[ox]!.damage).toBe(3);
  });
  it('after the ability chooses blue, the LAST chosen color is blue: blue damage is prevented and red damage is dealt', () => {
    const { s, ox, armor } = start();
    const choose = legal(s, 'p1', 'activate').find((x) => x.object === armor && x.isMana !== true)!;
    let t = act(s, choose.action);
    for (let guard = 0; guard < 10 && !(t.pending?.kind === 'priority' && t.zones.stack.length === 0); guard++) t = choosing(t) ? pick(t, 'U') : t.pending?.kind === 'priority' ? act(t, { type: 'pass', player: t.pending.player }) : settle(t);
    const blue = bolt(t, 'Test Blue Bolt', ox);
    expect(blue.objects[ox]!.damage).toBe(0);
    const red = bolt(blue, 'Test Red Bolt', ox);
    expect(red.objects[ox]!.damage).toBe(3);
  });
});

describe('CR 615.7, 611.2c, 105.2: "Prevent the next 1 damage that would be dealt to target creature and each other creature that shares a color with it this turn." (Wojek Apothecary)', () => {
  /** p1: the Medic (white 1/4), a green Elf, a green-blue Druid, a red Imp and a colorless Golem (all 1/1), and two sweeps of 1 damage to each creature. The shield targets `target`. */
  const run = (target: string): { s: GameState; id: (n: string) => ObjectId } => {
    let s = scenario([], { p1: { hand: ['Test Sweep', 'Test Sweep'], battlefield: ['Test Medic', 'Test Elf', 'Test Druid', 'Test Imp', 'Test Golem'] }, p2: { battlefield: [] }, defs: DEFS });
    const ids = new Map(['Test Medic', 'Test Elf', 'Test Druid', 'Test Imp', 'Test Golem'].map((n) => [n, named(s, n)[0]!]));
    const id = (n: string): ObjectId => ids.get(n)!;
    s = resolveAll(settle(act(s, { type: 'activate', player: 'p1', source: id('Test Medic'), ability: 'p:0:0' } as never), { targets: [obj(id(target))] }));
    return { s, id };
  };
  it('the target and each other creature that shares a color with it each have their own shield: one sweep kills only the others', () => {
    const { s, id } = run('Test Elf');
    const once = resolveAll(castCard(s, 'Test Sweep'));
    expect(['Test Elf', 'Test Druid', 'Test Imp', 'Test Golem'].map((n) => onField(once, id(n)))).toEqual([true, true, false, false]);
    expect(once.objects[id('Test Medic')]!.damage).toBe(1); // white: shares no color with the green target
  });
  it('each shield prevents the next 1 damage only: a second sweep kills the shielded creatures too', () => {
    const { s, id } = run('Test Elf');
    const twice = resolveAll(castCard(resolveAll(castCard(s, 'Test Sweep')), 'Test Sweep'));
    expect(['Test Elf', 'Test Druid'].map((n) => onField(twice, id(n)))).toEqual([false, false]);
  });
  it('negative: a colorless target shares a color with nothing: only the target is shielded', () => {
    const { s, id } = run('Test Golem');
    const once = resolveAll(castCard(s, 'Test Sweep'));
    expect(['Test Elf', 'Test Druid', 'Test Imp', 'Test Golem'].map((n) => onField(once, id(n)))).toEqual([false, false, false, true]);
  });
  it('the shields end with the turn', () => {
    const { s, id } = run('Test Elf');
    const next = go(s, at(2, 'main1'));
    expect(next.continuousEffects.filter((e) => (e.effect as { s?: string }).s === 'replace')).toHaveLength(0);
    expect(onField(next, id('Test Elf'))).toBe(true);
  });
});

describe('CR 605.3b, 602.2, 603.7: "{1}: Add {W}. If this ability has been activated four or more times this turn, sacrifice this creature at the beginning of the next end step." (Farrelite Priest)', () => {
  const tapFor = (s: GameState, times: number): GameState => {
    let t = s;
    for (let i = 0; i < times; i++) {
      const a = legal(t, t.turn.activePlayer === 'p1' ? 'p1' : 'p1', 'activate').find((x) => x.isMana && x.object !== undefined && t.defs[t.objects[x.object]!.defId]!.name === 'Test Priest');
      if (!a) throw new Error('the mana ability is not offered');
      t = settle(act(t, a.action));
    }
    return t;
  };
  const start = (): { s: GameState; priest: ObjectId } => {
    const s = scenario([], { p1: { battlefield: ['Test Priest'] }, p2: { battlefield: [] }, defs: DEFS });
    return { s, priest: named(s, 'Test Priest')[0]! };
  };
  const whites = (s: GameState): number => s.players.find((p) => p.id === 'p1')!.manaPool.filter((u) => u.type === 'W').length;
  it('it is a mana ability: each activation adds {W} at once, without the stack', () => {
    const { s } = start();
    const t = tapFor(s, 2);
    expect(whites(t)).toBe(2);
    expect(t.zones.stack).toHaveLength(0);
  });
  it('the fourth activation in a turn sets up the sacrifice at the beginning of the next end step', () => {
    const { s, priest } = start();
    const t = tapFor(s, 4);
    expect(whites(t)).toBe(4);
    expect(onField(t, priest)).toBe(true);
    const end = resolveAll(go(t, at(1, 'end')));
    expect(onField(go(end, at(2, 'upkeep')), priest)).toBe(false);
  });
  it('negative: three activations do nothing more, and the count starts again each turn (three in turn 1 and three in turn 3)', () => {
    const { s, priest } = start();
    let t = tapFor(s, 3);
    t = go(t, at(3, 'main1'));
    expect(onField(t, priest)).toBe(true);
    t = tapFor(t, 3);
    expect(onField(resolveAll(go(t, at(4, 'upkeep'))), priest)).toBe(true);
  });
});
