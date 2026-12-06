/** A-26 (CR 508.1d, 508.1h, 509.1c-d): a cost to attack or block leaves out only the attacks or blocks it taxes; the requirements that can be obeyed for free still count. */
import { describe, expect, it } from 'vitest';
import { applyAction, type DecisionAnswer, type GameState } from '../../../src/index';
import { act, drive, find, mpScenario, passUntil, resolveStack } from '../../m12/rules/helpers';
import { answer, pass, scenario } from '../../m3/scenario';
import { cast, target } from '../cr-examples/helpers';

const refused = (s: GameState, a: DecisionAnswer): boolean => applyAction(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer: a }).error !== undefined;

function goaded(prisonOf: 'p1' | 'p3'): GameState {
  let s = mpScenario({ players: 3, cards: ['Disrupt Decorum', 'Mountain', 'Grizzly Bears', 'Ghostly Prison'], zones: {
    p1: { battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', ...(prisonOf === 'p1' ? ['Ghostly Prison'] : [])], hand: ['Disrupt Decorum'] },
    p2: { battlefield: ['Grizzly Bears'] },
    p3: { battlefield: prisonOf === 'p3' ? ['Ghostly Prison'] : [] } } });
  s = resolveStack(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Disrupt Decorum', 'hand', 'p1') })));
  return passUntil(s, (x) => x.pending?.kind === 'declareAttackers' && x.turn.activePlayer === 'p2', 'Bob attack', 400);
}

describe('A-26: goad with an attack tax on the battlefield', () => {
  it("Alice's Ghostly Prison: the goaded Bears must attack Carol, for free", () => {
    const s = goaded('p1');
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    expect(refused(s, { kind: 'declareAttackers', attacks: [] })).toBe(true);
    expect(refused(s, { kind: 'declareAttackers', attacks: [{ attacker: bears, defender: 'p3' }] })).toBe(false);
  });
  it("Carol's Ghostly Prison and no mana: the Bears must attack Alice, the goader (the attack on Carol has a cost)", () => {
    const s = goaded('p3');
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    expect(refused(s, { kind: 'declareAttackers', attacks: [] })).toBe(true);
    expect(refused(s, { kind: 'declareAttackers', attacks: [{ attacker: bears, defender: 'p1' }] })).toBe(false);
  });
});

describe('A-26: a tax on one creature leaves the requirements of the others', () => {
  it("Bob's Fumiko the Lowblood, Brainwash on one of Alice's two creatures: the untaxed Hill Giant must still attack", () => {
    let s = scenario(['Fumiko the Lowblood', 'Brainwash', 'Hill Giant', 'Grizzly Bears', 'Plains'], { p1: { hand: ['Brainwash'], battlefield: ['Hill Giant', 'Grizzly Bears', 'Plains'] }, p2: { battlefield: ['Fumiko the Lowblood'] } });
    s = pass(pass(cast(s, 'Brainwash', [target(find(s, 'Grizzly Bears', 'battlefield'))])));
    while (s.pending?.kind !== 'declareAttackers') s = pass(s);
    const giant = find(s, 'Hill Giant', 'battlefield');
    expect(refused(s, { kind: 'declareAttackers', attacks: [] })).toBe(true);
    expect(refused(s, { kind: 'declareAttackers', attacks: [{ attacker: giant, defender: 'p2' }] })).toBe(false);
  });

  it('a lured attacker and a taxed one: a creature that can block the lured one for free must block it', () => {
    let s = scenario(['Prized Unicorn', 'Awesome Presence', 'Grizzly Bears', 'Hill Giant', 'Island'], {
      p1: { hand: ['Awesome Presence'], battlefield: ['Prized Unicorn', 'Grizzly Bears', 'Island'] }, p2: { battlefield: ['Hill Giant'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    const unicorn = find(s, 'Prized Unicorn', 'battlefield');
    s = pass(pass(cast(s, 'Awesome Presence', [target(bears)])));
    while (s.pending?.kind !== 'declareAttackers') s = pass(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: unicorn, defender: 'p2' }, { attacker: bears, defender: 'p2' }] });
    while (s.pending?.kind !== 'declareBlockers') s = pass(s);
    const giant = find(s, 'Hill Giant', 'battlefield');
    expect(refused(s, { kind: 'declareBlockers', blocks: [] })).toBe(true);
    expect(refused(s, { kind: 'declareBlockers', blocks: [{ blocker: giant, attacker: unicorn }] })).toBe(false);
  });
});
