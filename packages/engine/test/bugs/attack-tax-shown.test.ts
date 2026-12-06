/**
 * Costs to attack and block (CR 508.1h-j, 509.1d-f) as the declaring player sees them: each taxed creature says what attacking (or blocking) with it costs and
 * which card asks for it, the payment question names the cards, and a declaration the player can't pay is refused with the reason.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type CardDef, type DecisionAnswer, type DeclareAttackersDecision, type GameState, type OracleCard } from '../../src/index';
import { find, findAll, pass, scenario } from '../m3/scenario';

const enchantment = (name: string, cost: string, text: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: 'Enchantment', oracle_text: text, colors: ['W'], keywords: [] } as unknown as OracleCard);
const ANNEX = enchantment("Norn's Annex", '{3}{W/P}{W/P}', "({W/P} can be paid with either {W} or 2 life.)\nCreatures can't attack you or planeswalkers you control unless their controller pays {W/P} for each of those creatures.");
const SPHERE = enchantment('Sphere of Safety', '{4}{W}', "Creatures can't attack you or planeswalkers you control unless their controller pays {X} for each of those creatures, where X is the number of enchantments you control.");
const OWN = new Set(["Norn's Annex", 'Sphere of Safety']);

function toAttack(cards: string[], p1: string[], p2: string[]): GameState {
  let s = scenario(cards.filter((c) => !OWN.has(c)), { p1: { battlefield: p1 }, p2: { battlefield: p2 }, defs: [ANNEX, SPHERE] });
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  expect(s.pending?.kind).toBe('declareAttackers');
  return s;
}
const send = (s: GameState, a: DecisionAnswer) => applyAction(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer: a });

describe('attack taxes on the declaring screen', () => {
  it("Ghostly Prison and Norn's Annex: each attacker carries its cost and the cards asking", () => {
    const s = toAttack(['Ghostly Prison', "Norn's Annex", 'Grizzly Bears', 'Mountain'], ['Grizzly Bears', 'Mountain', 'Mountain'], ['Ghostly Prison', "Norn's Annex"]);
    const d = s.pending as DeclareAttackersDecision;
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    const c = d.candidates.find((x) => x.id === bears)!;
    expect(c.taxCosts).toEqual([{ defender: 'p2', cost: '{2}{W/P}', sources: ['Ghostly Prison', "Norn's Annex"] }]);
  });

  it('Sphere of Safety: the X is the number of enchantments', () => {
    const s = toAttack(['Sphere of Safety', 'Ghostly Prison', 'Grizzly Bears'], ['Grizzly Bears'], ['Sphere of Safety', 'Ghostly Prison']);
    const d = s.pending as DeclareAttackersDecision;
    expect(d.candidates[0]!.taxCosts).toEqual([{ defender: 'p2', cost: '{4}', sources: ['Sphere of Safety', 'Ghostly Prison'] }]);
  });

  it('Propaganda: the payment question names the card; a player who cannot pay is told why', () => {
    const s = toAttack(['Propaganda', 'Grizzly Bears', 'Mountain'], ['Grizzly Bears', 'Mountain'], ['Propaganda']);
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    const r = send(s, { kind: 'declareAttackers', attacks: [{ attacker: bears, defender: 'p2' }] });
    expect(r.error).toBeDefined();
    expect(r.error!.message ?? String(r.error)).toMatch(/costs \{2\} \(Propaganda: Grizzly Bears\), which you can't pay/);
    const s2 = toAttack(['Propaganda', 'Grizzly Bears', 'Mountain'], ['Grizzly Bears', 'Mountain', 'Mountain'], ['Propaganda']);
    const r2 = send(s2, { kind: 'declareAttackers', attacks: [{ attacker: find(s2, 'Grizzly Bears', 'battlefield', 'p1'), defender: 'p2' }] });
    expect(r2.state.pending?.kind).toBe('yesNo');
    expect(r2.state.pending?.prompt).toMatch(/costs \{2\} \(Propaganda: Grizzly Bears\)/);
  });

  it('several attackers with the same name and two copies of a tax card: the question counts them, so the total adds up', () => {
    const s = toAttack(['Propaganda', 'Ghostly Prison', 'Grizzly Bears', 'Hill Giant', 'Mountain'], ['Grizzly Bears', 'Grizzly Bears', 'Hill Giant', ...Array(18).fill('Mountain')], ['Propaganda', 'Propaganda', 'Ghostly Prison']);
    const attacks = [...findAll(s, 'Grizzly Bears', 'battlefield', 'p1'), find(s, 'Hill Giant', 'battlefield', 'p1')].map((attacker) => ({ attacker, defender: 'p2' as const }));
    const r = send(s, { kind: 'declareAttackers', attacks });
    expect(r.state.pending?.prompt).toMatch(/costs \{18\} \(Propaganda: 4 × Grizzly Bears, 2 × Hill Giant; Ghostly Prison: 2 × Grizzly Bears, Hill Giant\)\. Pay it/);
  });
});
