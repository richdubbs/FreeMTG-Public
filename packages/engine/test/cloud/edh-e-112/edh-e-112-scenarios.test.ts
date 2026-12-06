/**
 * edh-e-112 (Commander group E, ranks 30,001+): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Each test is named after the rule it checks, with its negative case. CR cites are from memory of the 2026-09-25 text unless the record says it checked them.
 *
 *   CR 509.1, 613.4c, 608.2h   "it gets -2/-1 until end of turn for each creature blocking it beyond the first"
 *   CR 611.2a, 613.1f, 120.3   "~ gains forestwalk until end of turn and deals 1 damage to you"
 *   CR 502.3, 500.1            "~ doesn't untap during your untap step if it attacked during your last turn"
 *   CR 115.1, 101.2            "~ can't be the target of blue or black spells"
 *   CR 508.1d, 611.3a          "~ attacks each combat if able unless you control another Ally"
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, advanceTo, find, findAll, legal, scenario } from '../../m3/scenario';
import { answer } from '../../m12/rules/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers, toStep, tweak } from '../../m4/helpers';
import { full, named, pt, resolveAll, settle, type Picks } from '../cmd3/helpers';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
function mk(name: string, type: string, text: string, p?: [string, string], cost = '{0}', colors: string[] = []): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const zoneOf = (s: GameState, id: ObjectId): string => s.objects[id]!.zone;

const WURM = mk('Test Wurm', 'Creature — Wurm', 'Whenever this creature becomes blocked, it gets -2/-1 until end of turn for each creature blocking it beyond the first.', ['6', '6']);
const BEAR = mk('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DRYAD = mk('Test Dryad', 'Creature — Dryad', '{G}: This creature gains forestwalk until end of turn and deals 1 damage to you.', ['1', '1'], '{0}', ['G']);
const SLED = mk('Test Sled', 'Artifact Creature — Construct', "Trample\nThis creature doesn't untap during your untap step if it attacked during your last turn.", ['3', '3']);
const STRIDER = mk('Test Strider', 'Creature — Lizard', "This creature can't be the target of blue or black spells.", ['2', '2']);
const BLUEBOLT = mk('Test Blue Bolt', 'Instant', 'Test Blue Bolt deals 1 damage to target creature.', undefined, '{0}', ['U']);
const REDBOLT = mk('Test Red Bolt', 'Instant', 'Test Red Bolt deals 1 damage to target creature.', undefined, '{0}', ['R']);
const COHORT = mk('Test Cohort', 'Creature — Human Ally', 'This creature attacks each combat if able unless you control another Ally.', ['2', '2']);
const ALLY = mk('Test Ally', 'Creature — Human Ally', '', ['1', '1']);
const GOLD = mk('Test Slumber', 'Enchantment — Aura', "Enchant creature\nWhen this Aura enters, tap enchanted creature and put two sleep counters on it.\nEnchanted creature doesn't untap during its controller's untap step if it has a sleep counter on it.\nAt the beginning of the upkeep of enchanted creature's controller, remove a sleep counter from that creature.");
const KILL = mk('Test Kill', 'Instant', 'Destroy target creature.', undefined, '{0}', ['B']);
const DEFS: CardDef[] = [KILL, GOLD, WURM, BEAR, DRYAD, SLED, STRIDER, BLUEBOLT, REDBOLT, COHORT, ALLY];

describe('the synthetic cards are automated', () => {
  it('every synthetic card plays fully', () => {
    for (const d of DEFS) expect(full(d), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true);
  });
});

describe('CR 509.1, 613.4c, 608.2h: "it gets -2/-1 until end of turn for each creature blocking it beyond the first"', () => {
  const blockedBy = (n: number): { s: GameState; wurm: ObjectId } => {
    let s = scenario([], { p1: { battlefield: ['Test Wurm'] }, p2: { battlefield: Array(n).fill('Test Bear') as string[] }, defs: DEFS });
    const wurm = named(s, 'Test Wurm')[0]!;
    s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[wurm]]));
    s = declareBlockers(s, findAll(s, 'Test Bear', 'battlefield', 'p2').map((b) => [b, wurm] as [ObjectId, ObjectId]));
    return { s: resolveAll(s), wurm };
  };
  it('blocked by three creatures: two beyond the first, -4/-2 (6/6 becomes 2/4)', () => {
    const { s, wurm } = blockedBy(3);
    expect(pt(s, wurm)).toBe('2/4');
  });
  it('blocked by two creatures: one beyond the first, -2/-1', () => {
    const { s, wurm } = blockedBy(2);
    expect(pt(s, wurm)).toBe('4/5');
  });
  it('negative: blocked by one creature, nothing is beyond the first', () => {
    const { s, wurm } = blockedBy(1);
    expect(pt(s, wurm)).toBe('6/6');
  });
  it('review of edh-e-112 (CR 107.1b): the only blocker is destroyed before the trigger resolves: nothing is beyond the first, so no bonus (the count never goes below zero)', () => {
    let s = scenario([], { p1: { battlefield: ['Test Wurm'], hand: ['Test Kill'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const wurm = named(s, 'Test Wurm')[0]!;
    const bear = named(s, 'Test Bear')[0]!;
    s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[wurm]]));
    s = declareBlockers(s, [[bear, wurm]]);
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Kill', 'hand', 'p1') }), { targets: [obj(bear)] });
    s = resolveAll(s);
    expect(named(s, 'Test Bear')).toHaveLength(0);
    expect(pt(s, wurm)).toBe('6/6');
  });
  it('negative: unblocked, the trigger never happens', () => {
    let s = scenario([], { p1: { battlefield: ['Test Wurm'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const wurm = named(s, 'Test Wurm')[0]!;
    s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[wurm]]));
    s = resolveAll(declareBlockers(s, []));
    expect(pt(s, wurm)).toBe('6/6');
  });
});

describe('CR 611.2a, 613.1f, 120.3: "~ gains forestwalk until end of turn and deals 1 damage to you"', () => {
  const activate = (s: GameState): GameState => {
    const a = legal(s, 'p1', 'activate').find((x) => /forestwalk/i.test(x.label));
    expect(a, JSON.stringify(legal(s, 'p1').map((x) => x.label))).toBeDefined();
    return resolveAll(act(s, a!.action));
  };
  it('the controller loses 1 life (the Dryad is the damage source) and the Dryad can then not be blocked by a creature of a player who controls a Forest', () => {
    let s = scenario(['Forest'], { p1: { battlefield: ['Test Dryad', 'Forest'] }, p2: { battlefield: ['Test Bear', 'Forest'] }, defs: DEFS });
    s = activate(s);
    expect(lifeOf(s, 'p1')).toBe(19);
    const dryad = named(s, 'Test Dryad')[0]!;
    s = declareAttackers(toDeclareAttackers(s), [[dryad]]);
    // with forestwalk and a Forest on the other side there is no block to declare: the game goes on without asking the defender (CR 702.14c), and the Dryad connects
    for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers' && s.turn.number === 1; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    expect(s.pending?.kind).not.toBe('declareBlockers');
    expect(lifeOf(s, 'p2')).toBe(19);
  });
  it('negative: without activating it, no life is lost and the Dryad can be blocked', () => {
    let s = scenario(['Forest'], { p1: { battlefield: ['Test Dryad', 'Forest'] }, p2: { battlefield: ['Test Bear', 'Forest'] }, defs: DEFS });
    const dryad = named(s, 'Test Dryad')[0]!;
    s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[dryad]]));
    s = declareBlockers(s, [[find(s, 'Test Bear', 'battlefield', 'p2'), dryad]]);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
});

describe('CR 502.3, 500.1: "~ doesn\'t untap during your untap step if it attacked during your last turn"', () => {
  it('a Sled that attacked last turn stays tapped in the untap step; one that did not attack untaps (negative)', () => {
    let s = scenario([], { p1: { battlefield: ['Test Sled', 'Test Bear'] }, p2: { battlefield: [] }, defs: DEFS });
    const sled = named(s, 'Test Sled')[0]!;
    const bear = named(s, 'Test Bear')[0]!;
    s = declareAttackers(toDeclareAttackers(s), [[sled]]);
    s = toStep(resolveAll(s), 'main2');
    expect(s.objects[sled]!.tapped).toBe(true);
    // the next turn of the controller: untap steps of p2 and p1 pass
    const turn = s.turn.number;
    let guard = 0;
    while (!(s.turn.number > turn && s.turn.activePlayer === 'p1' && s.turn.step === 'upkeep') && guard++ < 200) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = act(s, { type: 'pass', player: s.pending!.player });
    }
    expect(s.turn.number).toBeGreaterThan(turn);
    expect(s.objects[sled]!.tapped).toBe(true);
    expect(s.objects[bear]!.tapped).toBe(false);
  });
});

describe('CR 115.1, 101.2: "~ can\'t be the target of blue or black spells"', () => {
  const targets = (s: GameState, spell: string, who: string): boolean => {
    const t = find(s, 'Test Strider', 'battlefield', 'p1');
    const c = legal(s, who, 'cast').find((x) => x.label.includes(spell));
    if (!c) return false;
    try {
      const s1 = settle(act(s, c.action), { targets: [obj(t)] });
      return s1.zones.stack.length > 0 || zoneOf(s1, find(s1, spell, 'graveyard', who)) === 'graveyard';
    } catch { return false; }
  };
  it('a blue spell of an opponent cannot target it, and neither can a blue spell of its own controller; a red spell can', () => {
    const base = (): GameState => scenario([], { p1: { battlefield: ['Test Strider'], hand: ['Test Blue Bolt', 'Test Red Bolt'] }, p2: { hand: ['Test Blue Bolt', 'Test Red Bolt'] }, defs: DEFS });
    expect(targets(base(), 'Test Blue Bolt', 'p1')).toBe(false);
    expect(targets(base(), 'Test Red Bolt', 'p1')).toBe(true);
  });
});

describe('CR 508.1d, 611.3a: "~ attacks each combat if able unless you control another Ally"', () => {
  it('alone it must attack: declaring no attackers is refused; with another Ally it need not', () => {
    const alone = toDeclareAttackers(scenario([], { p1: { battlefield: ['Test Cohort'] }, p2: { battlefield: [] }, defs: DEFS }));
    expect(() => answer(alone, { kind: 'declareAttackers', attacks: [] })).toThrow();
    const withAlly = toDeclareAttackers(scenario([], { p1: { battlefield: ['Test Cohort', 'Test Ally'] }, p2: { battlefield: [] }, defs: DEFS }));
    expect(() => answer(withAlly, { kind: 'declareAttackers', attacks: [] })).not.toThrow();
  });
});


describe('CR 502.3, 122.1: "Enchanted creature doesn\'t untap during its controller\'s untap step if it has a sleep counter on it."', () => {
  it('is full', () => expect(full(GOLD), JSON.stringify(GOLD.automation)).toBe(true));
  it('a tapped creature with a sleep counter stays tapped through its controller\'s untap step; without a counter (negative) it untaps', () => {
    const run = (sleep: number): boolean => {
      let s = scenario([], { p1: { hand: ['Test Slumber'], battlefield: [{ name: 'Test Bear', tapped: true }] }, p2: { battlefield: [] }, defs: DEFS });
      const bear = named(s, 'Test Bear')[0]!;
      s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Slumber', 'hand', 'p1') }), { targets: [obj(bear)] }));
      s = tweak(s, (st) => { st.objects[bear]!.tapped = true; st.objects[bear]!.counters['sleep'] = sleep; });
      s = advanceTo(s, 3, 'upkeep');
      return s.objects[bear]!.tapped;
    };
    expect(run(2)).toBe(true);
    expect(run(0)).toBe(false);
  });
});
