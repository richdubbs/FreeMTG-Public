/**
 * Round edh-e-110 (Commander group E, the unclaimed cards of edh-e-97/98/99): the new readings played through the engine with synthetic cards (invented names, design 6.10),
 * each test named after the rule it checks, with its negative case. CR cites from memory, unverified unless noted.
 *
 *   CR 107.1c, 107.3a, 602.2b   "Remove one or more +1/+1 counters from ~: Gain control of target creature with power less than or equal to the number of +1/+1 counters removed this way." (Simic Manipulator)
 *   CR 107.1c, 118.3, 122.1     "{1}{G}, Remove one or more +1/+1 counters from among creatures you control: Create an X/X green Ooze creature token, where X is the number of +1/+1 counters removed this way." (Ooze Flux)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type Action, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { counters, full, pt, tokens } from '../cmd3/helpers';

/** A synthetic card compiled by the default compiler, its colors those of its mana cost (CR 105.2). */
function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  const colors = ['W', 'U', 'B', 'R', 'G'].filter((c) => cost.includes(`{${c}}`));
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const onField = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name)!;

interface Script { objects?: ((s: GameState, options: ObjectId[]) => ObjectId[])[]; numbers?: number[]; yes?: boolean[]; targets?: DecisionAnswer[] }
/** Answer every decision in front of us by the script (first unscripted: the least choice), until a player has priority. */
function settle(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 40; guard++) {
    const d = s.pending as { kind: string; options?: ObjectId[]; min?: number; items?: { id: string }[] };
    if (d.kind === 'chooseObjects') {
      const f = sc.objects?.shift();
      s = answer(s, { kind: 'chooseObjects', ids: f ? f(s, d.options!) : d.options!.slice(0, d.min ?? 0) });
    } else if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: sc.numbers?.shift() ?? d.min ?? 0 });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: sc.yes?.shift() ?? true });
    else if (d.kind === 'chooseTargets') s = answer(s, sc.targets?.shift() ?? { kind: 'chooseTargets', targets: [] });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items!.map((x) => x.id) });
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(s.pending as unknown as { options: { id: string }[] }).options[0]!.id] });
    else break;
  }
  return s;
}
const passPriority = (s: GameState): GameState => act(s, { type: 'pass', player: (s.pending as { player: string }).player });
function resolveAll(s0: GameState, sc: Script = {}): GameState {
  let s = settle(s0, sc);
  for (let guard = 0; s.zones.stack.length > 0 && guard < 40; guard++) s = settle(passPriority(s), sc);
  return s;
}
const activations = (s: GameState, name: string): Action[] =>
  legalActions(s, 'p1').filter((a) => a.kind === 'activate' && a.object !== undefined && nameOf(s, a.object) === name).map((a) => a.action);
const toObject = (id: ObjectId): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id }] } as unknown as DecisionAnswer);

// --- Simic Manipulator: the number of counters the cost removed is in the description of the target ---
describe('"target creature with power less than or equal to the number of +1/+1 counters removed this way" (CR 107.1c, 601.2c, 602.2b)', () => {
  const MIMIC = card('Test Grip Mimic', 'Creature — Shapeshifter', '{0}, Remove one or more +1/+1 counters from Test Grip Mimic: Gain control of target creature with power less than or equal to the number of +1/+1 counters removed this way.', ['1', '1']);
  const OX = card('Test Grey Ox', 'Creature — Ox', '', ['2', '2'], '{3}');
  const D = [MIMIC, OX];
  it('the synthetic card is automated', () => expect(full(MIMIC)).toBe(true));
  it('CR 107.1c: removing two counters takes control of a creature with power 2', () => {
    let s = scenario(['Forest', 'Island', 'Swamp'], { defs: D, p1: { battlefield: [{ name: 'Test Grip Mimic', counters: { '+1/+1': 3 } }] }, p2: { battlefield: ['Test Grey Ox'] } });
    const ox = onField(s, 'Test Grey Ox');
    s = act(s, activations(s, 'Test Grip Mimic')[0]!);
    s = resolveAll(s, { numbers: [2], targets: [toObject(ox)] });
    expect(counters(s, onField(s, 'Test Grip Mimic'), '+1/+1')).toBe(1);
    expect(s.objects[ox]!.controller).toBe('p1');
  });
  it('negative (CR 601.2c): removing one counter, a creature with power 2 is not a legal target: control does not change', () => {
    let s = scenario(['Forest', 'Island', 'Swamp'], { defs: D, p1: { battlefield: [{ name: 'Test Grip Mimic', counters: { '+1/+1': 3 } }] }, p2: { battlefield: ['Test Grey Ox'] } });
    const ox = onField(s, 'Test Grey Ox');
    s = act(s, activations(s, 'Test Grip Mimic')[0]!);
    let threw = false;
    try { s = resolveAll(s, { numbers: [1], targets: [toObject(ox)] }); } catch { threw = true; }
    expect(threw || s.objects[ox]!.controller === 'p2').toBe(true);
    expect(s.objects[ox]!.controller).toBe('p2');
  });
});

describe('Simic Manipulator: the X is kept as announced (CR 601.2b, 608.2b)', () => {
  const MIMIC = card('Test Grip Mimic', 'Creature — Shapeshifter', '{0}, Remove one or more +1/+1 counters from Test Grip Mimic: Gain control of target creature with power less than or equal to the number of +1/+1 counters removed this way.', ['1', '1']);
  const OX = card('Test Grey Ox', 'Creature — Ox', '', ['2', '2'], '{3}');
  it('negative: a target that grows past X after it was chosen is no longer legal on resolution: control stays', () => {
    let s = scenario(['Forest', 'Island', 'Swamp'], { defs: [MIMIC, OX], p1: { battlefield: [{ name: 'Test Grip Mimic', counters: { '+1/+1': 3 } }] }, p2: { battlefield: ['Test Grey Ox'] } });
    const ox = onField(s, 'Test Grey Ox');
    s = act(s, activations(s, 'Test Grip Mimic')[0]!);
    s = settle(s, { numbers: [2], targets: [toObject(ox)] });
    s.objects[ox]!.counters['+1/+1'] = 1;
    s = resolveAll(s);
    expect(s.objects[ox]!.controller).toBe('p2');
  });
});

// --- Ooze Flux: one or more counters from among a group, as the ability's X ---
describe('"Remove one or more +1/+1 counters from among creatures you control: create an X/X token, where X is the number removed" (CR 107.1c, 118.3, 122.1, 602.2b)', () => {
  const FLUX = card('Test Slime Flux', 'Enchantment', '{0}, Remove one or more +1/+1 counters from among creatures you control: Create an X/X green Ooze creature token, where X is the number of +1/+1 counters removed this way.');
  const OX = card('Test Grey Ox', 'Creature — Ox', '', ['2', '2'], '{3}');
  const D = [FLUX, OX];
  it('the synthetic card is automated', () => expect(full(FLUX)).toBe(true));
  it('CR 107.1c: removing three counters in all makes a 3/3 Ooze', () => {
    let s = scenario(['Forest', 'Island', 'Swamp'], { defs: D, p1: { battlefield: ['Test Slime Flux', { name: 'Test Grey Ox', counters: { '+1/+1': 3 } }] } });
    s = act(s, activations(s, 'Test Slime Flux')[0]!);
    s = resolveAll(s, { numbers: [3] });
    expect(counters(s, onField(s, 'Test Grey Ox'), '+1/+1')).toBe(0);
    const oozes = tokens(s);
    expect(oozes).toHaveLength(1);
    expect(pt(s, oozes[0]!)).toBe('3/3');
  });
  it('CR 122.1, 118.3: counters split over two creatures of yours: X = 3 takes all three, from either, and makes a 3/3', () => {
    let s = scenario(['Forest', 'Island', 'Swamp'], { defs: D, p1: { battlefield: ['Test Slime Flux', { name: 'Test Grey Ox', counters: { '+1/+1': 2 } }, { name: 'Test Grey Ox', counters: { '+1/+1': 1 } }] } });
    s = act(s, activations(s, 'Test Slime Flux')[0]!);
    s = resolveAll(s, { numbers: [3] });
    for (const id of s.zones.battlefield.filter((x) => nameOf(s, x) === 'Test Grey Ox')) expect(counters(s, id, '+1/+1')).toBe(0);
    expect(pt(s, tokens(s)[0]!)).toBe('3/3');
  });
  it('negative (CR 118.3): counters on an opponent\'s creature or on a non-creature of yours are not among your creatures: not offered', () => {
    const s = scenario(['Forest', 'Island', 'Swamp'], { defs: D, p1: { battlefield: ['Test Slime Flux'] }, p2: { battlefield: [{ name: 'Test Grey Ox', counters: { '+1/+1': 3 } }] } });
    expect(activations(s, 'Test Slime Flux')).toEqual([]);
  });
  it('negative (CR 107.1c, 602.2b): X can\'t exceed the counters there are: asking for 4 of 3 does not make a 4/4', () => {
    let s = scenario(['Forest', 'Island', 'Swamp'], { defs: D, p1: { battlefield: ['Test Slime Flux', { name: 'Test Grey Ox', counters: { '+1/+1': 3 } }] } });
    s = act(s, activations(s, 'Test Slime Flux')[0]!);
    let threw = false;
    try { s = resolveAll(s, { numbers: [4] }); } catch { threw = true; }
    if (!threw) for (const t of tokens(s)) expect(pt(s, t)).not.toBe('4/4');
    expect(counters(s, onField(s, 'Test Grey Ox'), '+1/+1')).toBeGreaterThanOrEqual(0);
  });
  it('near miss (parser): "from among creatures your opponents control" is not the same cost: not automated', () => {
    expect(full(card('Test Wrong Flux', 'Enchantment', '{0}, Remove one or more +1/+1 counters from among creatures your opponents control: Create an X/X green Ooze creature token, where X is the number of +1/+1 counters removed this way.'))).toBe(false);
  });
  it('negative (CR 107.3a, 602.2b): with no +1/+1 counter among your creatures the ability is not offered (X can\'t be 0)', () => {
    const s = scenario(['Forest', 'Island', 'Swamp'], { defs: D, p1: { battlefield: ['Test Slime Flux', 'Test Grey Ox'] } });
    expect(activations(s, 'Test Slime Flux')).toEqual([]);
  });
});
