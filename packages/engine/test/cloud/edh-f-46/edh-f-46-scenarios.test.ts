/**
 * edh-f-46 (Commander group F, round edh-f-46): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 608.2d, 101.4, 613.1b, 611.2a   "Each player gains control of a nonland permanent of your choice controlled by the player to their right." (Inniaz, the Gale Force)
 *   CR 701.12a, 701.12b, 608.2d        "Choose any number of creatures target player controls. Choose the same number of creatures another target player controls. Those players
 *                                       exchange control of those creatures." (Cultural Exchange)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { activatedAbilities } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { attackWith, card, full } from '../cmd3/helpers';
import { mpScenario } from '../../m12/rules/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const zone = (s: GameState, z: 'hand' | 'graveyard' | 'library', p: string): string[] => s.zones[z][p]!.map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort(); // the scenario fills libraries with Plains
const field = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).sort();
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => defOf(s, id)).sort();
const optionNames = (s: GameState, p: Pending): string[] => ((p as unknown as { options: ObjectId[] }).options).map((id) => defOf(s, id)).sort();
/** The ids of the options of a chooseObjects decision named in `want` (one option per name listed). */
const pick = (s: GameState, p: Pending, want: readonly string[]): DecisionAnswer => {
  const left = [...want];
  return { kind: 'chooseObjects', ids: (p as unknown as { options: ObjectId[] }).options.filter((id) => { const k = left.indexOf(defOf(s, id)); if (k < 0) return false; left.splice(k, 1); return true; }) };
};
const LOG = process.env['EDHF46_LOG'] === '1';
/**
 * Runs the game until the stack is empty and a player has priority. `on` answers a decision or returns undefined for the default: pass priority, pay automatically, keep the order
 * offered, say no, take the fewest objects or options (the first ones offered), the lowest number.
 */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (LOG && p.kind !== 'priority') console.log(p.kind, p.player, (p as { prompt?: string }).prompt, p.kind === 'chooseObjects' ? optionNames(s, p) : '');
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const castIt = (s: GameState, name: string): GameState => act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{3}{R}');
const IMP = card('Test Imp', 'Creature — Imp', '', ['1', '1'], '{B}');
const GIANT = card('Test Giant', 'Creature — Giant', '', ['6', '6'], '{4}{R}{R}');
const TRINKET = card('Test Trinket', 'Artifact', '', undefined, '{1}');
const SHRINE = card('Test Shrine', 'Enchantment', '', undefined, '{2}{W}{W}');
const SPARK = card('Test Spark', 'Instant', 'Draw a card.', undefined, '{R}');
const JOLT = card('Test Jolt', 'Instant', 'Draw a card.', undefined, '{1}{R}');
const BLAST = card('Test Blast', 'Instant', 'Draw a card.', undefined, '{2}{R}');
const RITE = card('Test Rite', 'Sorcery', 'Draw a card.', undefined, '{2}{B}');
const CHANT = card('Test Chant', 'Sorcery', 'Draw a card.', undefined, '{U}');


const controllers = (s: GameState, names: string[]): string[] => names.map((n) => s.objects[s.zones.battlefield.find((id) => defOf(s, id) === n)!]!.controller);
const relic = (n: string): ReturnType<typeof card> => card(`Relic ${n}`, 'Artifact', '', undefined, '{2}');

describe('CR 608.2d, 101.4, 613.1b, 611.2a: "{T}: Each player gains control of a nonland permanent of your choice controlled by the player to their right."', () => {
  const GALE = card('Test Gale', 'Artifact', '{T}: Each player gains control of a nonland permanent of your choice controlled by the player to their right.');
  const defs = [GALE, relic('A'), relic('B'), relic('C'), relic('D'), relic('E')];
  /** p1 activates; for each player the choice named in `take` (by the name of a permanent) is made, else the first option. */
  const run = (s0: GameState, take: string[]): { s: GameState; choosers: string[]; offered: string[][] } => {
    const choosers: string[] = [];
    const offered: string[][] = [];
    const gale = find(s0, 'Test Gale', 'battlefield', 'p1');
    const s = drive(act(s0, { type: 'activate', player: 'p1', source: gale, ability: activatedAbilities(s0, s0.objects[gale]!)[0]!.key }), (p, g) => {
      if (p.kind !== 'chooseObjects') return undefined;
      choosers.push(p.player);
      const names = optionNames(g, p);
      offered.push(names);
      const want = take.find((n) => names.includes(n));
      return pick(g, p, [want ?? names[0]!]);
    });
    return { s, choosers, offered };
  };
  it('is full', () => expect(full(GALE)).toBe(true));
  it('four players: you make every choice; each chosen permanent goes to the player on its controller\'s left (the player whose right-hand neighbour controlled it); lands are never offered', () => {
    const s0 = mpScenario({ defs, zones: { p1: { battlefield: ['Test Gale', 'Relic A', 'Plains'] }, p2: { battlefield: ['Relic B'] }, p3: { battlefield: ['Relic C'] }, p4: { battlefield: ['Relic D', 'Relic E'] } } });
    const { s, choosers, offered } = run(s0, ['Relic A', 'Relic D']);
    expect(choosers).toEqual(['p1', 'p1']); // asked only where there is a choice: p3 and p4 gain the one permanent their neighbour has
    expect(offered).toEqual([['Relic D', 'Relic E'], ['Relic A', 'Test Gale']]);
    expect(offered.flat()).not.toContain('Plains');
    // turn order p1, p2, p3, p4 runs to the left, so the player to p1's right is p4, to p2's right p1, to p3's right p2, to p4's right p3
    expect(controllers(s, ['Relic D', 'Relic A', 'Relic B', 'Relic C'])).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(controllers(s, ['Relic E', 'Test Gale'])).toEqual(['p4', 'p1']); // not chosen: they stay
  });
  it('two players: each gains one permanent of the other; a player whose right-hand neighbour has no nonland permanent gains nothing', () => {
    const two = run(scenario([], { defs, p1: { battlefield: ['Test Gale', 'Relic A'] }, p2: { battlefield: ['Relic B'] } }), ['Relic A']).s;
    expect(controllers(two, ['Relic A', 'Relic B', 'Test Gale'])).toEqual(['p2', 'p1', 'p1']);
    const none = run(scenario([], { defs, p1: { battlefield: ['Test Gale', 'Relic A'] }, p2: { battlefield: [] } }), ['Relic A']);
    expect(controllers(none.s, ['Relic A', 'Test Gale'])).toEqual(['p2', 'p1']);
    expect(none.choosers).toEqual(['p1']);
  });
});

describe('CR 701.12a, 701.12b, 608.2d: "Choose any number of creatures target player controls. Choose the same number of creatures another target player controls. Those players exchange control of those creatures."', () => {
  const TRADE = card('Test Trade', 'Sorcery', 'Choose any number of creatures target player controls. Choose the same number of creatures another target player controls. Those players exchange control of those creatures.');
  const run = (mine: string[], theirs: string[], first: string[], second: string[]): { s: GameState; asked: { min: number; max: number }[] } => {
    const s0 = scenario([], { defs: [TRADE, BEAR, OGRE, IMP, GIANT, TRINKET], p1: { hand: ['Test Trade'], battlefield: mine }, p2: { battlefield: theirs } });
    const asked: { min: number; max: number }[] = [];
    const players = ['p1', 'p2'];
    const s = drive(castIt(s0, 'Test Trade'), (p, g) => {
      if (p.kind === 'chooseTargets') return { kind: 'chooseTargets', targets: [{ kind: 'player', id: players.shift()! }] as TargetChoice[] };
      if (p.kind !== 'chooseObjects') return undefined;
      asked.push({ min: p.min, max: p.max });
      return pick(g, p, asked.length === 1 ? first : second);
    });
    return { s, asked };
  };
  it('is full', () => expect(full(TRADE)).toBe(true));
  it('two of yours for exactly two of theirs: the four creatures change sides, the others and noncreature permanents stay', () => {
    const { s, asked } = run(['Test Bear', 'Test Imp', 'Test Trinket'], ['Test Ogre', 'Test Giant', 'Test Bear'], ['Test Bear', 'Test Imp'], ['Test Ogre', 'Test Giant']);
    expect(asked[1]).toEqual({ min: 2, max: 2 });
    expect(field(s, 'p1')).toEqual(['Test Giant', 'Test Ogre', 'Test Trinket']);
    expect(field(s, 'p2')).toEqual(['Test Bear', 'Test Bear', 'Test Imp']);
  });
  it('the same player cannot be both targets; choosing none exchanges nothing; more chosen than the other player has: nothing is exchanged (CR 701.12b)', () => {
    const s0 = scenario([], { defs: [TRADE, BEAR], p1: { hand: ['Test Trade'], battlefield: ['Test Bear'] } });
    const one = answer(castIt(s0, 'Test Trade'), { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] as TargetChoice[] });
    expect(one.pending?.kind).toBe('chooseTargets');
    expect(() => answer(one, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] as TargetChoice[] })).toThrow();
    const none = run(['Test Bear'], ['Test Ogre'], [], []).s;
    expect(field(none, 'p1')).toEqual(['Test Bear']);
    expect(field(none, 'p2')).toEqual(['Test Ogre']);
    const short = run(['Test Bear', 'Test Imp'], ['Test Ogre'], ['Test Bear', 'Test Imp'], ['Test Ogre']).s;
    expect(field(short, 'p1')).toEqual(['Test Bear', 'Test Imp']);
    expect(field(short, 'p2')).toEqual(['Test Ogre']);
  });
});

describe('CR 508.1a, 603.2c: "Whenever three or more creatures you control with flying attack, you gain 3 life." (the trigger of Inniaz, the Gale Force)', () => {
  const HERALD = card('Test Herald', 'Creature — Bird', 'Flying\nWhenever three or more creatures you control with flying attack, you gain 3 life.', ['1', '1'], '{1}{W}');
  const GULL = card('Test Gull', 'Creature — Bird', 'Flying', ['1', '1'], '{U}');
  const run = (attackers: string[]): number => {
    const s0 = scenario([], { defs: [HERALD, GULL, BEAR], p1: { battlefield: [{ name: 'Test Herald', since: 0 }, { name: 'Test Gull', since: 0 }, { name: 'Test Gull', since: 0 }, { name: 'Test Bear', since: 0 }] } });
    if (attackers.length === 0) return s0.players.find((p) => p.id === 'p1')!.life;
    const left = [...attackers];
    const ids = s0.zones.battlefield.filter((id) => { const k = left.indexOf(defOf(s0, id)); if (k < 0) return false; left.splice(k, 1); return true; });
    let s = attackWith(s0, ids);
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = drive(s);
    return s.players.find((p) => p.id === 'p1')!.life;
  };
  it('is full', () => expect(full(HERALD)).toBe(true));
  it('three flyers attack: one trigger; two flyers, or two flyers and a creature without flying: none', () => {
    const start = run([]);
    expect(run(['Test Herald', 'Test Gull', 'Test Gull'])).toBe(start + 3);
    expect(run(['Test Herald', 'Test Gull', 'Test Gull', 'Test Bear'])).toBe(start + 3);
    expect(run(['Test Herald', 'Test Gull'])).toBe(start);
    expect(run(['Test Gull', 'Test Gull', 'Test Bear'])).toBe(start);
  });
});
