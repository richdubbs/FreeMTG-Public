/**
 * The computer's fallback answers (play/src/computer.ts#fallbacks) cover combat: a declaration of attackers that must obey an attack requirement
 * (CR 508.1d) and the assignment of combat damage (CR 510.1c-d, 702.19b), so a combat decision its AI can't answer never stops the game.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type CardDef, type GameState } from '@openmtg/engine';
import { answer, find, pass, scenario } from '../../engine/test/m3/scenario';
import { fallbacks } from '../../play/src/computer';

const def = (name: string, type: string, text: string, pt: [string, string], keywords: string[] = []): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords, power: pt[0], toughness: pt[1] } as never);
const JUGGERNAUT = def('Test Juggernaut', 'Artifact Creature — Juggernaut', 'Test Juggernaut attacks each combat if able.', ['5', '3']);
const TRAMPLER = def('Test Trampler', 'Creature — Beast', 'Trample', ['6', '6'], ['Trample']);
const BRUTE = def('Test Brute', 'Creature — Beast', '', ['6', '6']);
const BEAR = def('Test Bear', 'Creature — Bear', '', ['2', '2']);

const until = (s: GameState, kind: string): GameState => {
  for (let i = 0; i < 40 && s.pending?.kind !== kind; i++) s = pass(s);
  expect(s.pending?.kind).toBe(kind);
  return s;
};
/** The fallbacks for the pending decision, in order, with the first one the engine accepts. */
const firstAccepted = (s: GameState): { all: Action[]; ok: Action | undefined; state: GameState | undefined } => {
  const d = s.pending!;
  const all = fallbacks(d as never, viewFor(s, d.player));
  for (const a of all) {
    const r = applyAction(s, a);
    if (!r.error) return { all, ok: a, state: r.state };
  }
  return { all, ok: undefined, state: undefined };
};

describe('computer fallbacks in combat', () => {
  it('CR 508.1d: a creature that attacks each combat if able: the fallback declares the engine\'s obeying declaration', () => {
    const s = until(scenario([], { defs: [JUGGERNAUT], p1: { battlefield: ['Test Juggernaut'] } }), 'declareAttackers');
    const { ok } = firstAccepted(s);
    expect(ok).toBeDefined();
    expect((ok as { answer: { attacks: { attacker: string }[] } }).answer.attacks.map((a) => a.attacker)).toEqual([find(s, 'Test Juggernaut', 'battlefield')]);
  });

  it('CR 702.19b: trample: lethal damage to the blocker, the rest to the player attacked', () => {
    let s = until(scenario([], { defs: [TRAMPLER, BEAR], p1: { battlefield: ['Test Trampler'] }, p2: { battlefield: ['Test Bear'] } }), 'declareAttackers');
    const trampler = find(s, 'Test Trampler', 'battlefield');
    s = until(answer(s, { kind: 'declareAttackers', attacks: [{ attacker: trampler, defender: 'p2' }] }), 'declareBlockers');
    s = until(answer(s, { kind: 'declareBlockers', blocks: [{ blocker: find(s, 'Test Bear', 'battlefield', 'p2'), attacker: trampler }] }), 'assignDamage');
    const { ok } = firstAccepted(s);
    expect(ok).toBeDefined();
    const amounts = (ok as { answer: { amounts: { id: string; amount: number }[] } }).answer.amounts;
    expect(amounts.find((x) => x.id === 'p2')?.amount).toBe(4);
    expect(amounts.find((x) => x.id !== 'p2')?.amount).toBe(2);
  });

  it('CR 510.1c: no trample, two blockers: the damage is split and the engine accepts it', () => {
    let s = until(scenario([], { defs: [BRUTE, BEAR], p1: { battlefield: ['Test Brute'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] } }), 'declareAttackers');
    const brute = find(s, 'Test Brute', 'battlefield');
    s = until(answer(s, { kind: 'declareAttackers', attacks: [{ attacker: brute, defender: 'p2' }] }), 'declareBlockers');
    const bears = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2');
    s = until(answer(s, { kind: 'declareBlockers', blocks: bears.map((b) => ({ blocker: b, attacker: brute })) }), 'assignDamage');
    const { all, ok } = firstAccepted(s);
    expect(all.length).toBeGreaterThan(0);
    expect(ok).toBeDefined();
    expect((ok as { answer: { amounts: { amount: number }[] } }).answer.amounts.map((x) => x.amount).sort()).toEqual([2, 4]);
  });
});
