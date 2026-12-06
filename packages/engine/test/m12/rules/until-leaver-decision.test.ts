/**
 * CR 610.3, 800.4a: what a player's permanent exiled "until this leaves the battlefield" returns when that player leaves the game, also when they concede while
 * another player's decision that is not a priority stop is pending (here the declare attackers decision of the active player): the concession is applied to the
 * state that decision's action started from and the action is run again, and the leave events of the concession end the duration before that.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '../../../src/index';
import { act, concede, drive, find, mpScenario, namesOn, passUntil, resolveStack } from './helpers';

const HOSTAGE_TAKER: CardDef = compileCard({
  layout: 'normal', name: 'Hostage Taker', mana_cost: '{2}{U}{B}', type_line: 'Creature — Human Pirate', power: '2', toughness: '3', colors: ['B', 'U'],
  oracle_text: 'When this creature enters, exile another target creature or artifact until this creature leaves the battlefield. You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell.',
} as OracleCard);
const obj = (id: string): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id }] });

/** Bob's Hostage Taker exiles Alice's Hill Giant on Bob's turn; then Alice's next declare attackers decision is pending. */
function taken(): GameState {
  let s = mpScenario({ players: 3, cards: ['Hill Giant', 'Grizzly Bears', 'Island', 'Swamp'], defs: [HOSTAGE_TAKER], zones: {
    p1: { battlefield: ['Hill Giant', 'Grizzly Bears'] },
    p2: { battlefield: ['Island', 'Island', 'Swamp', 'Swamp'], hand: ['Hostage Taker'] } } });
  const giant = find(s, 'Hill Giant', 'battlefield', 'p1');
  s = passUntil(s, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'main1' && x.pending?.player === 'p2', "Bob's main phase", 400);
  s = drive(act(s, { type: 'cast', player: 'p2', card: find(s, 'Hostage Taker', 'hand', 'p2') }));
  s = resolveStack(s, [obj(giant)]);
  s = resolveStack(s, [obj(giant)]);
  expect(namesOn(s, 'p1')).not.toContain('Hill Giant');
  return passUntil(s, (x) => x.pending?.kind === 'declareAttackers' && x.turn.activePlayer === 'p1', "Alice's declare attackers", 600);
}

describe('CR 610.3, 800.4a: an "until this leaves" exile ends when its controller concedes during another player\'s declare attackers decision', () => {
  it("Bob concedes while Alice's declare attackers decision is pending: Alice's Hill Giant returns", () => {
    let s = taken();
    expect(s.pending?.player).toBe('p1');
    s = concede(s, 'p2').state;
    expect(namesOn(s, 'p1')).toContain('Hill Giant');
    // and stays back after Alice answers
    if (s.pending?.kind === 'declareAttackers') s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'declareAttackers', attacks: [] } });
    expect(namesOn(s, 'p1')).toContain('Hill Giant');
  });

  it('negative: Carol (not the exiler) concedes at the same point: the Hill Giant stays in exile', () => {
    let s = taken();
    s = concede(s, 'p3').state;
    expect(namesOn(s, 'p1')).not.toContain('Hill Giant');
    expect(namesOn(s, 'p2')).toContain('Hostage Taker');
  });
});

/** Four players: `holder`'s Banisher Priest exiles Alice's Grizzly Bears on the holder's turn. */
function banished(holder: 'p2' | 'p3', extra: { p2?: { battlefield?: string[]; hand?: string[]; library?: string[] }; p4?: { battlefield?: string[] } } = {}): GameState {
  const priest = { battlefield: ['Plains', 'Plains', 'Plains'], hand: ['Banisher Priest'] };
  const p2 = { battlefield: [...(extra.p2?.battlefield ?? []), ...(holder === 'p2' ? priest.battlefield : [])], hand: [...(extra.p2?.hand ?? []), ...(holder === 'p2' ? priest.hand : [])], library: extra.p2?.library ?? [] };
  let s = mpScenario({ players: 4, cards: ['Banisher Priest', 'Grizzly Bears', 'Hill Giant', 'Faithless Looting', 'Mountain', 'Plains'], zones: {
    p1: { battlefield: ['Grizzly Bears', 'Hill Giant'] },
    p2,
    p3: holder === 'p3' ? priest : {},
    p4: { battlefield: extra.p4?.battlefield ?? [] } } });
  const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
  s = passUntil(s, (x) => x.turn.activePlayer === holder && x.turn.step === 'main1' && x.pending?.player === holder, "the holder's main phase", 600);
  s = drive(act(s, { type: 'cast', player: holder, card: find(s, 'Banisher Priest', 'hand', holder) }));
  s = resolveStack(s, [obj(bears)]);
  s = resolveStack(s, [obj(bears)]);
  expect(namesOn(s, 'p1')).not.toContain('Grizzly Bears');
  return s;
}

describe('CR 610.3, 800.4a: Banisher Priest\'s exile ends when its controller concedes while neither the deciding nor the active player', () => {
  it("Dave attacks Alice; at Alice's declare blockers decision Bob (the Priest's controller, not the last to pass) concedes: Alice's Grizzly Bears return", () => {
    let s = banished('p2', { p4: { battlefield: ['Hill Giant'] } });
    s = passUntil(s, (x) => x.pending?.kind === 'declareAttackers' && x.turn.activePlayer === 'p4', "Dave's declare attackers", 600);
    const giant = find(s, 'Hill Giant', 'battlefield', 'p4');
    s = act(s, { type: 'answer', player: 'p4', decisionId: s.pending!.id, answer: { kind: 'declareAttackers', attacks: [{ attacker: giant, defender: 'p1' }] } });
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', "Alice's declare blockers", 50);
    expect(s.pending?.player).toBe('p1');
    s = concede(s, 'p2').state;
    expect(namesOn(s, 'p1')).toContain('Grizzly Bears');
  });

  it("Bob's Faithless Looting asks Bob what to discard; Carol concedes then: Alice's Grizzly Bears return", () => {
    let s = banished('p3', { p2: { battlefield: ['Mountain'], hand: ['Faithless Looting', 'Plains', 'Plains'], library: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'] } });
    s = passUntil(s, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'main1' && x.pending?.player === 'p2', "Bob's main phase", 600);
    s = drive(act(s, { type: 'cast', player: 'p2', card: find(s, 'Faithless Looting', 'hand', 'p2') }));
    for (let i = 0; i < 10 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.pending?.player).toBe('p2');
    expect(s.pending?.kind).not.toBe('priority'); // the discard of the resolving spell
    s = concede(s, 'p3').state;
    expect(namesOn(s, 'p1')).toContain('Grizzly Bears');
  });
});

