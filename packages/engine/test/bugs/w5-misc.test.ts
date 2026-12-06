import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type ChooseTargetsDecision, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../m4/helpers';
import { mpScenario } from '../m12/rules/helpers';

function card(name: string, type: string, text: string, cost = '{0}', pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', type_line: type, oracle_text: text, mana_cost: cost, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard as never);
}

/** Attack with `attacker`, answer the decisions plainly (the trigger's target is `target`, nobody blocks) until combat damage. */
function attackThrough(s0: GameState, attacker: string, target: string, blocks: { blocker: string; attacker: string }[] = []): GameState {
  let s = declareAttackers(toDeclareAttackers(s0), [[attacker]]);
  for (let i = 0; i < 60 && s.turn.step !== 'combatDamage'; i++) {
    const d = s.pending as { kind: string } | undefined;
    if (d?.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
    else if (d?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] });
    else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks });
    else if (d?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else s = pass(s);
  }
  return s;
}

describe('"attacks and isn\'t blocked" (CR 509.3g): it triggers also for a creature put onto the battlefield attacking (Eternal of Harsh Truths ruling)', () => {
  it('a token copy put onto the battlefield attacking triggers it too', () => {
    const s0 = scenario(['Eternal of Harsh Truths', 'Echoing Assault'], { p1: { battlefield: ['Eternal of Harsh Truths', 'Echoing Assault'] } });
    const eternal = find(s0, 'Eternal of Harsh Truths', 'battlefield');
    const before = s0.zones.hand.p1!.length;
    const s = attackThrough(s0, eternal, eternal);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token').length).toBe(1); // the copy entered attacking
    expect(s.zones.hand.p1!.length - before).toBe(2);
  });
  it('Coveted Jewel: a token put onto the battlefield attacking that is unblocked triggers "attack you and aren\'t blocked"', () => {
    const entrant = card('Test Entrant', 'Creature — Soldier', 'Whenever this creature attacks, create a 1/1 white Soldier creature token that\'s tapped and attacking.', '{0}', ['1', '1']);
    const wall = card('Test Wall', 'Creature — Wall', 'Defender', '{0}', ['0', '4']);
    const s0 = scenario(['Coveted Jewel'], { defs: [entrant, wall], p1: { battlefield: ['Test Entrant'] }, p2: { battlefield: ['Coveted Jewel', 'Test Wall'] } });
    const e = find(s0, 'Test Entrant', 'battlefield');
    const s = attackThrough(s0, e, e, [{ blocker: find(s0, 'Test Wall', 'battlefield'), attacker: e }]);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token').length).toBe(1);
    expect(s.log.filter((l) => /Coveted Jewel triggers/.test(l.text)).length).toBe(1);
  });
});

describe('"for each opponent, ... up to one target ... that player controls": the targets decision (CR 601.2c, 115.1)', () => {
  it('says how many targets in all and one for each opponent', () => {
    const grasp = card('Test Grasp', 'Enchantment', 'When this enchantment enters, for each opponent, exile up to one target nonland permanent that player controls until this enchantment leaves the battlefield.');
    const bear = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
    let s = mpScenario({ players: 4, defs: [grasp, bear], zones: { p1: { hand: ['Test Grasp'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] }, p3: { battlefield: ['Test Bear'] }, p4: { battlefield: ['Test Bear'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Grasp', 'hand', 'p1') });
    for (let i = 0; i < 40 && s.pending?.kind !== 'chooseTargets'; i++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    const d = s.pending as ChooseTargetsDecision;
    expect(d.kind).toBe('chooseTargets');
    expect([d.min, d.max, d.objects.length]).toEqual([0, 3, 4]);
    expect(d.prompt).toMatch(/^Choose 0 to 3 targets, at most one for each opponent: /);
  });
});
