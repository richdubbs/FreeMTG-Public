/**
 * Detain (CR 701.35a): "Until your next turn, that permanent can't attack or block and its activated abilities can't be activated." The log line of the
 * detain names the permanents detained and what it does to them (it said only "Azorius Arrester: detain."), and the detain holds until the detaining
 * player's next turn.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, legalActions } from '../../src/index';
import { answer, castAuto, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const ARRESTER = card('Azorius Arrester', 'Creature — Human Soldier', 'When this creature enters, detain target creature an opponent controls. (Until your next turn, that creature can\'t attack or block and its activated abilities can\'t be activated.)', '{1}{W}', ['2', '1']);
const JUSTICIAR = card('Azorius Justiciar', 'Creature — Human Wizard', 'When this creature enters, detain up to two target creatures your opponents control. (Until your next turn, those creatures can\'t attack or block and their activated abilities can\'t be activated.)', '{2}{W}{W}', ['2', '3']);
const BEAST = card('Test Beast', 'Creature — Beast', '{T}: You gain 1 life.', '{2}', ['3', '3']);
const BEETLE = card('Test Beetle', 'Creature — Insect', '', '{1}', ['2', '2']);

const resolve = (s: GameState): GameState => { for (let i = 0; i < 8 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = pass(s); return s; };
const target = (...ids: string[]): DecisionAnswer => ({ kind: 'chooseTargets', targets: ids.map((id) => ({ kind: 'object' as const, id })) });

describe('detain: the log names what is detained', () => {
  it('CR 701.35a: one target; it is detained until the detaining player\'s next turn', () => {
    let s = scenario(['Plains'], { defs: [ARRESTER, BEAST], p1: { hand: ['Azorius Arrester'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Test Beast'] } });
    s = resolve(castAuto(s, 'Azorius Arrester'));
    s = resolve(answer(s, target(find(s, 'Test Beast', 'battlefield'))));
    expect(s.log.map((l) => l.text)).toContain("Azorius Arrester: detain Test Beast (until Alice's next turn, it can't attack or block and its activated abilities can't be activated).");
    // Bob's turn: the Beast can't use its ability, and Bob is not asked to attack with it
    for (let i = 0; i < 40 && !(s.turn.number === 2 && s.turn.step === 'main1'); i++) s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : pass(s);
    expect(legalActions(s, 'p2').some((a) => /Test Beast/.test(a.label))).toBe(false);
    // Alice's next turn: free again
    for (let i = 0; i < 60 && !(s.turn.number === 3 && s.turn.step === 'main1'); i++) s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : s.pending?.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : pass(s);
    expect(s.turn.number).toBe(3);
    s = pass(s); // Alice passes: Bob holds priority in Alice's main phase
    expect(s.pending?.player).toBe('p2');
    expect(legalActions(s, 'p2').some((a) => /Test Beast/.test(a.label))).toBe(true);
  });
  it('CR 701.35a: up to two targets are both named', () => {
    let s = scenario(['Plains'], { defs: [JUSTICIAR, BEAST, BEETLE], p1: { hand: ['Azorius Justiciar'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Test Beast', 'Test Beetle'] } });
    s = resolve(castAuto(s, 'Azorius Justiciar'));
    s = resolve(answer(s, target(find(s, 'Test Beast', 'battlefield'), find(s, 'Test Beetle', 'battlefield'))));
    expect(s.log.map((l) => l.text)).toContain("Azorius Justiciar: detain Test Beast and Test Beetle (until Alice's next turn, they can't attack or block and their activated abilities can't be activated).");
  });
});
