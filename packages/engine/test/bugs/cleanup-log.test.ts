/**
 * The cleanup step (CR 514.2) removes damage and ends "until end of turn" effects; the log says so, as it says when the effect began. An end-step trigger is
 * named in the log (CR 603.2), and a trigger during cleanup gives players priority in a cleanup step the prompt names (CR 514.3a).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, castAuto, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const GIANT_GROWTH = card('Giant Growth', 'Instant', 'Target creature gets +3/+3 until end of turn.');
const SHOCK = card('Shock', 'Instant', 'Shock deals 2 damage to any target.');
const OX = card('Test Ox', 'Creature — Ox', '', { pt: ['2', '4'] });
const ENDER = card('Test Ender', 'Creature — Bird', 'At the beginning of your end step, you gain 1 life.', { pt: ['1', '1'] });
const BUCCANEER = card('Glint-Horn Buccaneer', 'Creature — Minotaur Pirate', 'Haste\nWhenever you discard a card, Glint-Horn Buccaneer deals 1 damage to each opponent.', { pt: ['2', '4'] });
const JUNK = card('Test Junk', 'Sorcery', '');

/** Pass (declaring no attackers, discarding the first cards asked for) until turn 2 begins; returns the states seen in the cleanup step too. */
function toNextTurn(s: GameState): { s: GameState; cleanupPrompts: string[] } {
  const cleanupPrompts: string[] = [];
  for (let i = 0; i < 100 && s.turn.number === 1; i++) {
    const d = s.pending;
    if (s.turn.step === 'cleanup' && d) cleanupPrompts.push(d.prompt);
    if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer);
    else if (d?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) } as DecisionAnswer);
    else s = pass(s);
  }
  return { s, cleanupPrompts };
}
const texts = (s: GameState, from: number): string[] => s.log.slice(from).map((l) => l.text);

describe('cleanup step in the log', () => {
  it('CR 514.2: damage removed and "until end of turn" effects ending are logged, before the next turn begins', () => {
    let s = scenario([], { p1: { battlefield: ['Test Ox', 'Test Ender'], hand: ['Giant Growth', 'Shock'] }, defs: [GIANT_GROWTH, SHOCK, OX, ENDER] });
    for (let i = 0; i < 20 && s.turn.step !== 'main1'; i++) s = pass(s);
    const ox = () => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Ox', 'battlefield') }] }) as DecisionAnswer;
    s = castAuto(s, 'Giant Growth', { answers: [ox()] });
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.log.some((l) => l.text === "Giant Growth's effect begins (until end of turn).")).toBe(true);
    s = castAuto(s, 'Shock', { answers: [ox()] });
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(s);
    const from = s.log.length;
    s = toNextTurn(s).s;
    const t = texts(s, from);
    expect(t).toContain("Alice's Test Ender triggers: At the beginning of your end step, you gain 1 life.");
    const healed = t.indexOf('Damage is removed from Test Ox.');
    const ended = t.indexOf('"Until end of turn" effects end: Giant Growth.');
    const next = t.indexOf('Turn 2: Bob.');
    expect(healed).toBeGreaterThan(-1);
    expect(ended).toBeGreaterThan(healed);
    expect(next).toBeGreaterThan(ended);
    expect(s.objects[find(s, 'Test Ox', 'battlefield')]!.damage).toBe(0);
  });

  it('nothing to undo: no cleanup lines', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Ox'] }, defs: [OX] });
    const s = toNextTurn(s0).s;
    expect(texts(s, 0).some((x) => x.startsWith('Damage is removed') || x.startsWith('"Until end of turn"'))).toBe(false);
  });

  it('CR 514.3a: a trigger from the hand-size discard gives priority in a cleanup step the prompt names', () => {
    const s0 = scenario([], { p1: { battlefield: ['Glint-Horn Buccaneer'], hand: Array(9).fill('Test Junk') }, defs: [BUCCANEER, JUNK] });
    const { s, cleanupPrompts } = toNextTurn(s0);
    expect(cleanupPrompts).toContain('Alice: respond to ability of Glint-Horn Buccaneer or pass.');
    expect(cleanupPrompts).toContain('Alice: Cleanup step. Take an action or pass.');
    expect(cleanupPrompts).toContain("Bob: Alice's cleanup step. Take an action or pass.");
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(18);
  });
});
