/**
 * Group F, round edh-h-75 (big piece "tapped to pay for this source's abilities"): played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler, two players. CR cites are from memory (unverified).
 *
 *   CR 602.2b, 118.3, 400.7   "Tap an untapped Elf you control: This creature gets +2/+1 until end of turn. When this creature dies, destroy all Elves tapped this turn to pay for its abilities." (Vodalian War Machine)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, find, findAll, scenario } from '../../m3/scenario';
import { answer } from '../../m12/rules/helpers';
import { tweak } from '../../m4/helpers';
import { full, named, resolveAll, settle } from '../cmd3/helpers';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
function mk(name: string, type: string, text: string, p?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
const MACHINE = mk('Test Machine', 'Creature — Construct', 'Tap an untapped Elf you control: This creature gets +2/+1 until end of turn.\nWhen this creature dies, destroy all Elves tapped this turn to pay for its abilities.', ['1', '1']);
const ELF = mk('Test Elf', 'Creature — Elf', '', ['1', '1']);
const KILL = mk('Test Kill', 'Instant', 'Destroy target creature.');
const DEFS = [MACHINE, ELF, KILL];
const alive = (s: GameState, id: ObjectId): boolean => s.objects[id]?.zone === 'battlefield';

describe('the synthetic cards are automated', () => {
  it('every synthetic card plays fully', () => {
    for (const d of DEFS) expect(full(d) && !JSON.stringify(d.faces).includes('"op":"manual"'), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true);
  });
});

describe('CR 602.2b, 118.3: "When this creature dies, destroy all Elves tapped this turn to pay for its abilities." (Vodalian War Machine)', () => {
  const start = (machines = 1): { s: GameState; m: ObjectId; elves: ObjectId[]; opp: ObjectId } => {
    const s = scenario([], { p1: { hand: ['Test Kill'], battlefield: [...Array(machines).fill('Test Machine') as string[], 'Test Elf', 'Test Elf', 'Test Elf'] }, p2: { battlefield: ['Test Elf'] }, defs: DEFS });
    return { s, m: named(s, 'Test Machine')[0]!, elves: findAll(s, 'Test Elf', 'battlefield', 'p1'), opp: find(s, 'Test Elf', 'battlefield', 'p2') };
  };
  const pump = (s: GameState, machine: ObjectId, tap: ObjectId): GameState => resolveAll(settle(act(s, { type: 'activate', player: 'p1', source: machine, ability: 'p:0:0' } as never), { objects: [tap] }));
  const kill = (s: GameState, target: ObjectId): GameState => resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Kill', 'hand', 'p1') } as never), { targets: [obj(target)] }));
  it('the Elf tapped for the cost is destroyed with it; an untapped Elf and the opponent\'s Elf are not', () => {
    const { s, m, elves, opp } = start();
    const t = pump(s, m, elves[0]!);
    expect(t.objects[elves[0]!]!.tapped).toBe(true);
    const k = kill(t, m);
    expect(alive(k, m)).toBe(false);
    expect([alive(k, elves[0]!), alive(k, elves[1]!), alive(k, elves[2]!), alive(k, opp)]).toEqual([false, true, true, true]);
  });
  it('two activations: both Elves tapped for the cost are destroyed', () => {
    const { s, m, elves } = start();
    const k = kill(pump(pump(s, m, elves[0]!), m, elves[1]!), m);
    expect([alive(k, elves[0]!), alive(k, elves[1]!), alive(k, elves[2]!)]).toEqual([false, false, true]);
  });
  it('negative: an Elf that was tapped some other way this turn is not destroyed (only those tapped to pay)', () => {
    const { s, m, elves } = start();
    const t = tweak(pump(s, m, elves[0]!), (st) => { st.objects[elves[1]!]!.tapped = true; });
    const k = kill(t, m);
    expect([alive(k, elves[0]!), alive(k, elves[1]!)]).toEqual([false, true]);
  });
  it('negative: no activation this turn: nothing but the Machine dies', () => {
    const { s, m, elves } = start();
    const k = kill(s, m);
    expect(elves.every((e) => alive(k, e))).toBe(true);
  });
  it('negative: an Elf tapped to pay for ANOTHER Machine\'s ability is not destroyed with this one', () => {
    const { s, elves } = start(2);
    const [m1, m2] = named(s, 'Test Machine') as [ObjectId, ObjectId];
    const t = pump(pump(s, m1, elves[0]!), m2, elves[1]!);
    const k = kill(t, m1);
    expect([alive(k, m1), alive(k, m2), alive(k, elves[0]!), alive(k, elves[1]!)]).toEqual([false, true, false, true]);
  });
  it('the record is for this turn only: an Elf tapped to pay in turn 1 is safe when the Machine dies in turn 2 (a real turn change)', () => {
    const { s, m, elves } = start();
    const t = pump(s, m, elves[0]!);
    let n = t;
    for (let guard = 0; guard < 80 && !(n.turn.number === 2 && n.turn.step === 'main1'); guard++) {
      if (n.pending?.kind === 'declareAttackers') n = answer(n, { kind: 'declareAttackers', attacks: [] });
      else if (n.pending?.kind === 'declareBlockers') n = answer(n, { kind: 'declareBlockers', blocks: [] });
      else n = act(n, { type: 'pass', player: n.pending!.player });
    }
    expect(n.turn.number).toBe(2);
    expect(Object.keys(n.turnActivations).some((k) => k.startsWith('costTapped:'))).toBe(false);
    while (n.pending?.player !== 'p1') n = act(n, { type: 'pass', player: n.pending!.player }); // the opponent passes: p1 may cast the instant in turn 2
    expect(n.turn.number).toBe(2);
    const k = resolveAll(settle(act(n, { type: 'cast', player: 'p1', card: find(n, 'Test Kill', 'hand', 'p1') } as never), { targets: [obj(m)] }));
    expect(alive(k, m)).toBe(false);
    expect(alive(k, elves[0]!)).toBe(true);
  });
  it('fails closed where "its" is not the source (checked at compile time): a creature that died, a spell', () => {
    const level = (type: string, text: string): string => compileCard({ name: 'Test Card', layout: 'normal', mana_cost: '{1}', type_line: type, oracle_text: text, colors: [], ...(/Creature/.test(type) ? { power: '2', toughness: '2' } : {}) } as OracleCard).automation.level;
    expect(level('Creature — Construct', 'When this creature dies, destroy all Elves tapped this turn to pay for its abilities.')).toBe('full');
    expect(level('Creature — Construct', 'Whenever another creature you control dies, destroy all Elves tapped this turn to pay for its abilities.')).not.toBe('full');
    expect(level('Instant', 'Destroy all Elves tapped this turn to pay for its abilities.')).not.toBe('full');
  });
});
