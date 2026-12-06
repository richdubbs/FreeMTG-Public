/**
 * Who blocks whom, in words, for the player who attacked once blockers are declared (CR 509.2) and for every player in the combat damage step (CR 510):
 * several blockers on one attacker, one creature blocking two attackers (Palace Guard-like "can block any number of creatures", CR 509.1a), unblocked
 * attackers (CR 509.1h) and what each attacker attacks with three players (CR 508.1b). The defender's own line in the declare blockers step is
 * attackersLine (respond-lines.test.tsx).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type AssignDamageDecision, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { defaultAssignment } from '../../src/prompts/combat';
import { mpScenario } from '../../../engine/test/m12/rules/helpers';
import { blocksLine } from '../../src/prompts/respond';
import { answer, declareAttackers, declareBlockers, findAll, passUntil, renderPrompt, scenario, toDeclareAttackers, toDeclareBlockers } from './harness';

function card(name: string, text: string, pt: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Test', oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard);
}
const DEFS = [card('Test Bear', '', ['2', '2']), card('Test Wall', '', ['0', '4']), card('Test Guard', 'Test Guard can block any number of creatures.', ['1', '6'])];

/** Alice attacks Bob with four Test Bears; Bob blocks the first with two Test Walls, the second and third with Test Guard, the fourth not at all. */
function blocked(): GameState {
  let s = scenario([], { p1: { battlefield: ['Test Bear', 'Test Bear', 'Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Wall', 'Test Wall', 'Test Guard'] }, defs: DEFS });
  s = toDeclareAttackers(s);
  const a = findAll(s, 'Test Bear', 'battlefield', 'p1');
  s = toDeclareBlockers(declareAttackers(s, a.map((x) => [x])));
  const [w1, w2] = findAll(s, 'Test Wall', 'battlefield', 'p2');
  const [g] = findAll(s, 'Test Guard', 'battlefield', 'p2');
  return declareBlockers(s, [[w1!, a[0]!], [w2!, a[0]!], [g!, a[1]!], [g!, a[2]!]]);
}

describe('who blocks whom, in words', () => {
  it('the attacking player sees each attacker with its blockers once blockers are declared (CR 509.2)', () => {
    const s = blocked();
    expect(s.turn.step).toBe('declareBlockers');
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    const line = 'Your attackers: Test Bear (attacking Bob, blocked by Test Wall and Test Wall); 2 Test Bear (attacking Bob, blocked by Test Guard); Test Bear (attacking Bob, not blocked).';
    expect(blocksLine(viewFor(s, 'p1'), 'p1')).toBe(line);
    renderPrompt(s);
    expect(document.querySelector('.prompt-blocks')?.textContent).toBe(line);
    // the defender keeps its own line (attackersLine), not a second one
    expect(blocksLine(viewFor(s, 'p2'), 'p2')).toBeNull();
  });

  it('every player sees the blocks in the combat damage step (CR 510); a blocked attacker whose blockers died stays blocked (CR 509.1h)', () => {
    let s = blocked();
    s = passUntil(s, (x) => x.pending?.kind === 'assignDamage', 'the damage assignment');
    for (let i = 0; i < 4 && s.pending?.kind === 'assignDamage'; i++) {
      const d = s.pending as AssignDamageDecision;
      s = answer(s, { kind: 'assignDamage', amounts: Object.entries(defaultAssignment(d)).map(([id, amount]) => ({ id, amount })) });
    }
    s = passUntil(s, (x) => x.turn.step === 'combatDamage' && x.pending?.kind === 'priority', 'the combat damage step');
    // no blocker died (2 damage to 0/4 walls and a 1/6 guard): the same pairs as declared
    expect(blocksLine(viewFor(s, 'p2'), 'p2')).toBe('Blocks: Test Bear (attacking you, blocked by Test Wall and Test Wall); 2 Test Bear (attacking you, blocked by Test Guard); Test Bear (attacking you, not blocked).');
    expect(blocksLine(viewFor(s, 'p1'), 'p1')).toMatch(/^Your attackers: /);
    s = passUntil(s, (x) => x.turn.step !== 'combatDamage', 'the end of combat');
    expect(blocksLine(viewFor(s, 'p1'), 'p1')).toBeNull();
  });

  it('a blocked attacker whose blocker died in the first-strike step is still blocked (CR 509.1h, 506.4)', () => {
    let s = scenario([], { p1: { battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Striker'] }, defs: [...DEFS, card('Test Striker', 'First strike', ['1', '1'])] });
    s = toDeclareAttackers(s);
    const [a] = findAll(s, 'Test Bear', 'battlefield', 'p1');
    s = toDeclareBlockers(declareAttackers(s, [[a!]]));
    const [b] = findAll(s, 'Test Striker', 'battlefield', 'p2');
    s = declareBlockers(s, [[b!, a!]]);
    // first-strike damage: the 1/1 striker deals 1 to the 2/2 bear; then the bear kills the striker in the regular step
    s = passUntil(s, (x) => x.turn.step === 'combatDamage' && x.pending?.kind === 'priority' && x.zones.battlefield.includes(b!), 'the first-strike damage step');
    expect(blocksLine(viewFor(s, 'p1'), 'p1')).toBe('Your attackers: Test Bear (attacking Bob, blocked by Test Striker).');
    s = passUntil(s, (x) => x.turn.step === 'combatDamage' && x.pending?.kind === 'priority' && !x.zones.battlefield.includes(b!), 'the regular damage step');
    expect(blocksLine(viewFor(s, 'p1'), 'p1')).toBe('Your attackers: Test Bear (attacking Bob, blocked, its blockers are gone).');
  });

  it('with three players each attacker says whom it attacks (CR 508.1b)', () => {
    let s = mpScenario({ players: 3, defs: DEFS, zones: { p1: { battlefield: ['Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Wall'] } } });
    s = passUntil(s, (x) => x.pending?.kind === 'declareAttackers', 'declare attackers');
    const a = findAll(s, 'Test Bear', 'battlefield', 'p1');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: a[0]!, defender: 'p2' }, { attacker: a[1]!, defender: 'p3' }] });
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'Bob blocks');
    const [w] = findAll(s, 'Test Wall', 'battlefield', 'p2');
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: w!, attacker: a[0]! }] });
    s = passUntil(s, (x) => x.pending?.kind === 'priority' && x.pending.player === 'p1' && x.turn.step === 'declareBlockers', "Alice's priority after blocks");
    const names = s.players.map((p) => p.name);
    expect(blocksLine(viewFor(s, 'p1'), 'p1')).toBe(`Your attackers: Test Bear (attacking ${names[1]}, blocked by Test Wall); Test Bear (attacking ${names[2]}, not blocked).`);
  });
});
