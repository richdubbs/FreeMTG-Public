/**
 * Life total changes in the log name their source (CR 119.3, 119.7, 119.8, 701.12c): "Target player loses 3 life and you gain 3 life" logs the gain as from the
 * spell, an exchange of life totals names the ability's source, and a gain or loss a "can't" stops names the card that stops it (Platinum Emperion, Erebos).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, legalActions } from '../../src/index';
import { act, answer, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const BITE = card("Sovereign's Bite", 'Sorcery', 'Target player loses 3 life and you gain 3 life.');
const EREBOS = card('Erebos, God of the Dead', 'Legendary Enchantment Creature — God', "Your opponents can't gain life.", ['5', '7']);
type T = { kind: string; id: string }[];
const P1: T = [{ kind: 'player', id: 'p1' }], P2: T = [{ kind: 'player', id: 'p2' }];

/** p1 takes the action whose label matches, answers targets, modes and costs, and both pass until the stack is empty; returns the new log lines. */
function run(s: GameState, label: RegExp, targets: T[]): { s: GameState; lines: string[] } {
  const from = s.log.length;
  const a = legalActions(s, 'p1').find((x) => label.test(x.label))!;
  s = act(s, a.action);
  for (let i = 0; i < 30 && s.pending; i++) {
    const d = s.pending;
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: targets.shift() ?? [] } as never);
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: ['0'] } as never);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return { s, lines: s.log.slice(from).map((l) => l.text) };
}

describe('life changes in the log name their source', () => {
  it('CR 119.3, 119.8: the gain names the spell; the loss Platinum Emperion stops names Platinum Emperion', () => {
    const s = scenario(['Platinum Emperion'], { defs: [BITE], p1: { hand: ["Sovereign's Bite"] }, p2: { battlefield: ['Platinum Emperion'] } });
    const { lines } = run(s, /Sovereign's Bite/, [P2]);
    expect(lines).toContain("Alice gains 3 life (Sovereign's Bite). Life: 23.");
    expect(lines.some((l) => /^Bob can't lose life .*Your life total can't change.*\(Platinum Emperion\)/.test(l))).toBe(true);
  });
  it('CR 701.12c: an exchange of life totals names its source', () => {
    let s = scenario(['Sorin Markov', 'Soul Conduit'], { p1: { battlefield: [{ name: 'Sorin Markov', counters: { loyalty: 6 } }, 'Soul Conduit', ...Array(6).fill('Plains')] } });
    s = run(s, /becomes 10/, [P2]).s;
    const { lines } = run(s, /exchange life totals/, [[...P1, ...P2]]);
    expect(lines).toContain('Alice loses 10 life (Soul Conduit). Life: 10.');
    expect(lines).toContain('Bob gains 10 life (Soul Conduit). Life: 20.');
  });
  it('CR 119.7: a gain "can\'t gain life" stops names the card that stops it', () => {
    const s = scenario(['Healing Salve'], { defs: [EREBOS], p1: { hand: ['Healing Salve'], battlefield: ['Plains'] }, p2: { battlefield: ['Erebos, God of the Dead'] } });
    const { s: t, lines } = run(s, /Healing Salve/, [P1]);
    expect(lines.some((l) => /^Healing Salve resolves: Alice can't gain life .*\(Erebos, God of the Dead\)/.test(l))).toBe(true);
    expect(t.players[0]!.life).toBe(20);
  });
});
