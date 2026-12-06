/**
 * edh-j-109: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). Each test is named after the
 * rule it checks, with its negative case. CR cites are from memory: unverified.
 *
 *   CR 603.7, 603.7b, 509.1h, 506.4, 510.1  "This turn, when target creature you control attacks and isn't blocked, you may gain life equal to its power. If you do, it assigns no combat damage this turn."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { answer, find, pass, scenario } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
import { activate, resolveAll, target } from '../../m5/cr-examples/helpers';
import { mpScenario } from '../../m12/rules/helpers';
import { cast as castMp } from '../../m5/cr-examples/helpers';

function mk(name: string, type: string, text: string, p?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;

describe('CR 603.7, 603.7b, 509.1h, 510.1: "This turn, when target creature you control attacks and isn\'t blocked, you may gain life equal to its power. If you do, it assigns no combat damage this turn."', () => {
  const CONE = mk('Test Cone', 'Artifact', "{T}, Sacrifice this artifact: This turn, when target creature you control attacks and isn't blocked, you may gain life equal to its power. If you do, it assigns no combat damage this turn.");
  const BEAR = mk('Test Bear', 'Creature — Bear', '', ['3', '3']);
  const OX = mk('Test Ox', 'Creature — Ox', '', ['4', '4']);
  const WALL = mk('Test Wall', 'Creature — Wall', '', ['0', '4']);
  const DEFS = [CONE, BEAR, OX, WALL];
  it('is automated', () => expect(full(CONE)).toBe(true));

  function run(opts: { yes: boolean; attack: ('Test Bear' | 'Test Ox')[]; block?: boolean; cone?: 'Test Bear' | 'Test Ox' }): { s: GameState; asked: number } {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Cone', 'Test Bear', 'Test Ox'] }, p2: { battlefield: ['Test Wall'] } });
    s = activate(s, find(s, 'Test Cone', 'battlefield'), [target(find(s, opts.cone ?? 'Test Bear', 'battlefield'))]);
    // the ability resolves: the delayed trigger now waits for the target's attack
    s = resolveAll(s);
    s = toDeclareAttackers(s);
    s = declareAttackers(s, opts.attack.map((n) => [find(s, n, 'battlefield')] as [string]));
    let asked = 0;
    for (let i = 0; i < 80 && s.turn.step !== 'main2'; i++) {
      if (s.pending?.kind === 'yesNo') { asked++; s = answer(s, { kind: 'yesNo', yes: opts.yes }); }
      else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: opts.block === true ? [{ blocker: find(s, 'Test Wall', 'battlefield'), attacker: find(s, opts.attack[0]!, 'battlefield') }] : [] });
      else s = pass(s);
    }
    return { s, asked };
  }

  it('yes: the unblocked creature\'s controller gains life equal to its power and the creature deals no combat damage', () => {
    const { s, asked } = run({ yes: true, attack: ['Test Bear'] });
    expect(asked).toBe(1);
    expect(life(s, 'p1')).toBe(23);
    expect(life(s, 'p2')).toBe(20);
  });
  it('no (negative): no life is gained and the creature deals its combat damage', () => {
    const { s, asked } = run({ yes: false, attack: ['Test Bear'] });
    expect(asked).toBe(1);
    expect(life(s, 'p1')).toBe(20);
    expect(life(s, 'p2')).toBe(17);
  });
  it('blocked (negative): the delayed trigger does not trigger, the blocker takes the damage', () => {
    const { s, asked } = run({ yes: true, attack: ['Test Bear'], block: true });
    expect(asked).toBe(0);
    expect(life(s, 'p1')).toBe(20);
    expect(life(s, 'p2')).toBe(20);
  });
  it('another creature (negative): an unblocked attacker other than the target neither gains life nor loses its damage', () => {
    const { s, asked } = run({ yes: true, attack: ['Test Ox'], cone: 'Test Bear' });
    expect(asked).toBe(0);
    expect(life(s, 'p1')).toBe(20);
    expect(life(s, 'p2')).toBe(16);
  });
  it('only the target: with both attacking unblocked, only the target\'s damage is dropped and only its power is gained', () => {
    const { s, asked } = run({ yes: true, attack: ['Test Bear', 'Test Ox'], cone: 'Test Ox' });
    expect(asked).toBe(1);
    expect(life(s, 'p1')).toBe(24);
    expect(life(s, 'p2')).toBe(17);
  });
  it('fail closed: "you gain" without the choice, or "attacks" alone, stays manual', () => {
    expect(full(mk('Test A', 'Artifact', "{T}, Sacrifice this artifact: This turn, when target creature you control attacks and isn't blocked, you gain life equal to its power. If you do, it assigns no combat damage this turn."))).toBe(false);
    expect(full(mk('Test B', 'Artifact', '{T}, Sacrifice this artifact: This turn, when target creature you control attacks, you may gain life equal to its power. If you do, it assigns no combat damage this turn.'))).toBe(false);
  });
});

describe('CR 508.1d, 115.1, 611.2a, 500.1: "Choose two target players. Until your next turn, each creature they control attacks the other chosen player each combat if able."', () => {
  const WAR = mk('Test War', 'Sorcery', 'Choose two target players. Until your next turn, each creature they control attacks the other chosen player each combat if able.');
  const BEAR = mk('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const DEFS = [WAR, BEAR];
  it('is automated', () => expect(full(WAR)).toBe(true));
  function setup(): GameState {
    let s = mpScenario({ defs: DEFS, zones: { p1: { hand: ['Test War'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear'] }, p3: { battlefield: ['Test Bear'] }, p4: { battlefield: ['Test Bear'] } } });
    s = castMp(s, 'Test War', [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }, { kind: 'player', id: 'p3' }] }]);
    return resolveAll(s);
  }
  const bearOf = (s: GameState, p: string): string => s.zones.battlefield.find((x) => s.objects[x]!.controller === p && s.defs[s.objects[x]!.defId]!.name === 'Test Bear')!;
  /** Pass priority until `who` has the declare-attackers decision (other decisions: no attackers, no blockers). */
  const toAttackersOf = (s: GameState, who: string): GameState => {
    let t = s;
    for (let i = 0; i < 400 && !(t.pending?.kind === 'declareAttackers' && t.pending.player === who); i++) {
      if (t.pending?.kind === 'declareAttackers') t = answer(t, { kind: 'declareAttackers', attacks: [] });
      else if (t.pending?.kind === 'declareBlockers') t = answer(t, { kind: 'declareBlockers', blocks: [] });
      else t = pass(t);
    }
    return t;
  };
  it('each of the two players\' creatures must attack the OTHER chosen player: not a third player, not nobody', () => {
    const s = setup();
    const t2 = toAttackersOf(s, 'p2');
    expect(t2.pending?.player).toBe('p2');
    expect(() => answer(t2, { kind: 'declareAttackers', attacks: [] })).toThrow();
    expect(() => answer(t2, { kind: 'declareAttackers', attacks: [{ attacker: bearOf(t2, 'p2'), defender: 'p4' }] })).toThrow();
    expect(() => answer(t2, { kind: 'declareAttackers', attacks: [{ attacker: bearOf(t2, 'p2'), defender: 'p1' }] })).toThrow();
    expect(() => answer(t2, { kind: 'declareAttackers', attacks: [{ attacker: bearOf(t2, 'p2'), defender: 'p3' }] })).not.toThrow();
  });
  it('the other chosen player\'s creatures must attack the first one', () => {
    const s = setup();
    // p2's turn goes by with its bear attacking p3 as required; then p3's turn
    let t = toAttackersOf(s, 'p2');
    t = answer(t, { kind: 'declareAttackers', attacks: [{ attacker: bearOf(t, 'p2'), defender: 'p3' }] });
    t = toAttackersOf(t, 'p3');
    expect(t.pending?.player).toBe('p3');
    expect(() => answer(t, { kind: 'declareAttackers', attacks: [] })).toThrow();
    expect(() => answer(t, { kind: 'declareAttackers', attacks: [{ attacker: bearOf(t, 'p3'), defender: 'p4' }] })).toThrow();
    expect(() => answer(t, { kind: 'declareAttackers', attacks: [{ attacker: bearOf(t, 'p3'), defender: 'p2' }] })).not.toThrow();
  });
  it('a player who was not chosen (negative): their creatures may stay home', () => {
    const s = setup();
    let t = toAttackersOf(s, 'p2');
    t = answer(t, { kind: 'declareAttackers', attacks: [{ attacker: bearOf(t, 'p2'), defender: 'p3' }] });
    t = toAttackersOf(t, 'p3');
    t = answer(t, { kind: 'declareAttackers', attacks: [{ attacker: bearOf(t, 'p3'), defender: 'p2' }] });
    t = toAttackersOf(t, 'p4');
    expect(t.pending?.player).toBe('p4');
    expect(() => answer(t, { kind: 'declareAttackers', attacks: [] })).not.toThrow();
  });
  it('until your next turn (negative): once the caster\'s next turn begins the requirement is over', () => {
    const s = setup();
    let t = s;
    // go through p2, p3, p4 turns attacking as required, then p1's next turn begins: p1's creature is free, and in p2's turn after that the bear may stay home
    for (const who of ['p2', 'p3', 'p4']) {
      t = toAttackersOf(t, who);
      const other = who === 'p2' ? 'p3' : who === 'p3' ? 'p2' : undefined;
      t = answer(t, { kind: 'declareAttackers', attacks: other ? [{ attacker: bearOf(t, who), defender: other }] : [] });
    }
    t = toAttackersOf(t, 'p1');
    expect(() => answer(t, { kind: 'declareAttackers', attacks: [] })).not.toThrow();
    let u = toAttackersOf(answer(t, { kind: 'declareAttackers', attacks: [] }), 'p2');
    expect(u.pending?.player).toBe('p2');
    expect(() => answer(u, { kind: 'declareAttackers', attacks: [] })).not.toThrow();
  });
});
