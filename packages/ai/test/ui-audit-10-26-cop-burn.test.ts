/**
 * Circle of Protection: Red ("{1}: The next time a red source of your choice would deal damage to you this turn, prevent that damage", CR 609.7a, 615.1)
 * against burn on the stack: the computer names the spell, or the creature whose ability aims the damage at it, and takes none. Not against damage that
 * can't be prevented (Skullcrack, CR 615.12): the mana would be wasted.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, legalActions, viewFor, type Action, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { find, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const def = (c: Omit<OracleCard, 'layout'>): CardDef => compileCard({ layout: 'normal', ...c } as OracleCard);
const defs = [
  def({ name: 'Lightning Bolt', mana_cost: '{R}', type_line: 'Instant', oracle_text: 'Lightning Bolt deals 3 damage to any target.', colors: ['R'] }),
  def({ name: 'Skullcrack', mana_cost: '{1}{R}', type_line: 'Instant', oracle_text: "Players can't gain life this turn. Damage can't be prevented this turn. Skullcrack deals 3 damage to target player or planeswalker.", colors: ['R'] }),
  def({ name: 'Banefire', mana_cost: '{X}{R}', type_line: 'Sorcery', oracle_text: "Banefire deals X damage to any target.\nIf X is 5 or more, this spell can't be countered and the damage can't be prevented.", colors: ['R'] }),
  def({ name: 'Forked Bolt', mana_cost: '{R}', type_line: 'Sorcery', oracle_text: 'Forked Bolt deals 2 damage divided as you choose among one or two targets.', colors: ['R'] }),
  def({ name: 'Benevolent Unicorn', mana_cost: '{1}{W}', type_line: 'Creature — Unicorn', oracle_text: 'If a spell would deal damage to a permanent or player, it deals that much damage minus 1 to that permanent or player instead.', colors: ['W'], power: '1', toughness: '2' }),
  def({ name: 'Prodigal Pyromancer', mana_cost: '{2}{R}', type_line: 'Creature — Human Wizard', oracle_text: '{T}: This creature deals 1 damage to any target.', colors: ['R'], power: '1', toughness: '1' }),
];
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

/** Alice (p1) starts `first`, aiming it at Bob; then both play on, Bob by the computer, until the stack is empty. Returns the state and Bob's activations. */
function play(first: (s: GameState) => GameState, alice: string[], bob: string[] = []): { s: GameState; activations: number } {
  let s: GameState = scenario(['Circle of Protection: Red', 'Mountain'], { defs, p1: { battlefield: alice, hand: ['Lightning Bolt', 'Skullcrack', 'Forked Bolt', 'Banefire'] }, p2: { battlefield: ['Circle of Protection: Red', 'Plains', 'Plains', ...bob] } });
  s = first(s);
  let activations = 0;
  for (let i = 0; i < 60 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) {
    const p = s.pending;
    const a: Action = p.player === 'p1'
      ? (p.kind === 'priority' ? { type: 'pass', player: 'p1' } : chooseAction(viewFor(s, 'p1'), viewFor(s, 'p1').pending!, 'x'))
      : chooseAction(viewFor(s, 'p2'), viewFor(s, 'p2').pending!, 'ui-audit-10-26');
    if (a.type === 'activate' && a.player === 'p2') activations++;
    const r = applyAction(s, a);
    expect(r.error).toBeUndefined();
    s = r.state;
  }
  return { s, activations };
}
const answer = (s: GameState, ans: unknown): GameState => applyAction(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer: ans } as Action).state;
function cast(name: string): (s: GameState) => GameState {
  return (s) => {
    s = applyAction(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }).state;
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    return applyAction(s, { type: 'pass', player: 'p1' }).state;
  };
}

describe('the computer uses Circle of Protection: Red against burn', () => {
  it('Lightning Bolt at its face: it names the Bolt and takes no damage', () => {
    const { s, activations } = play(cast('Lightning Bolt'), ['Mountain', 'Mountain']);
    expect(activations).toBe(1);
    expect(lifeOf(s, 'p2')).toBe(20);
  });

  it('a ping from Prodigal Pyromancer: it names the Pyromancer', () => {
    const ping = (s: GameState): GameState => {
      const py = find(s, 'Prodigal Pyromancer', 'battlefield', 'p1');
      const act = legalActions(s, 'p1').find((x) => x.action.type === 'activate' && (x.action as { source: string }).source === py)!.action;
      let t = applyAction(s, act).state;
      if (t.pending?.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      return applyAction(t, { type: 'pass', player: 'p1' }).state;
    };
    const { s, activations } = play(ping, ['Prodigal Pyromancer']);
    expect(s.log.some((l) => /activates Prodigal Pyromancer/.test(l.text))).toBe(true);
    expect(activations).toBe(1);
    expect(lifeOf(s, 'p2')).toBe(20);
  });

  it('Skullcrack (damage can\'t be prevented): no mana spent on the Circle', () => {
    const { s, activations } = play(cast('Skullcrack'), ['Mountain', 'Mountain']);
    expect(activations).toBe(0);
    expect(lifeOf(s, 'p2')).toBe(17);
  });

  it('Forked Bolt split 1 to it and 1 to its Benevolent Unicorn: the 1 comes to 0 anyway, no mana spent', () => {
    const split = (s: GameState): GameState => {
      const uni = find(s, 'Benevolent Unicorn', 'battlefield', 'p2');
      s = applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'Forked Bolt', 'hand', 'p1') }).state;
      s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }, { kind: 'object', id: uni }] });
      if (s.pending?.kind === 'chooseDivision') s = answer(s, { kind: 'chooseDivision', amounts: [1, 1] });
      if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      return applyAction(s, { type: 'pass', player: 'p1' }).state;
    };
    const { s, activations } = play(split, ['Mountain'], ['Benevolent Unicorn']);
    expect(s.log.some((l) => /casts Forked Bolt/.test(l.text))).toBe(true);
    expect(activations).toBe(0);
    expect(lifeOf(s, 'p2')).toBe(20);
  });

  it('Banefire with X = 5 (its damage can\'t be prevented): no mana spent; with X = 4 the Circle is used', () => {
    const fire = (x: number) => (s: GameState): GameState => {
      s = applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'Banefire', 'hand', 'p1') }).state;
      if (s.pending?.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: x });
      s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      return applyAction(s, { type: 'pass', player: 'p1' }).state;
    };
    const five = play(fire(5), Array(6).fill('Mountain'));
    expect(five.s.log.some((l) => /casts Banefire/.test(l.text))).toBe(true);
    expect(five.activations).toBe(0);
    expect(lifeOf(five.s, 'p2')).toBe(15);
    const four = play(fire(4), Array(5).fill('Mountain'));
    expect(four.activations).toBe(1);
    expect(lifeOf(four.s, 'p2')).toBe(20);
  });
});
