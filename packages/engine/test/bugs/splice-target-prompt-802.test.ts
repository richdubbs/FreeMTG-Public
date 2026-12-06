/**
 * Splice (CR 702.47b): the target of a spliced card's text is chosen as the spell is cast. The question names the spliced card, so the player can tell it from the
 * spell's own target (two "any target" questions for one spell otherwise read the same).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}', extra: Partial<OracleCard> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...extra } as OracleCard);
}

describe('splice: the target question names the spliced card', () => {
  const HOST = card('Test Arcane Drain', 'Instant — Arcane', 'Target player loses 1 life.');
  const ZAP = card('Test Splice Zap', 'Instant — Arcane', 'Test Splice Zap deals 2 damage to any target.\nSplice onto Arcane {0}');
  const defs = [HOST, ZAP];
  it('the spell\'s own target names the spell, the spliced target names the spliced card', () => {
    const s0 = scenario([], { p1: { hand: ['Test Arcane Drain', 'Test Splice Zap'] }, defs });
    let s: GameState = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Arcane Drain', 'hand', 'p1') });
    const prompts: string[] = [];
    for (let guard = 0; guard < 20 && s.pending && s.pending.kind !== 'priority'; guard++) {
      const d = s.pending;
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseTargets') { prompts.push(d.prompt); s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] as never }); }
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected ${d.kind}`);
    }
    expect(prompts.length).toBe(2);
    expect(prompts[0]).toMatch(/\(for Test Arcane Drain\)/);
    expect(prompts[1]).toMatch(/\(for Test Splice Zap, spliced onto Test Arcane Drain\)/);
  });
  it('two copies of one card spliced, both aimed at the same creature: each deals its damage (two instructions, CR 115.3, 702.47b)', () => {
    const WALL = card('Test Wall', 'Creature — Wall', '', '{0}', { power: '0', toughness: '7' });
    const s0 = scenario([], { p1: { hand: ['Test Arcane Drain', 'Test Splice Zap', 'Test Splice Zap'] }, p2: { battlefield: ['Test Wall'] }, defs: [...defs, WALL] });
    const wall = find(s0, 'Test Wall', 'battlefield', 'p2');
    let s: GameState = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Arcane Drain', 'hand', 'p1') });
    for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [(d as unknown as { options: string[] }).options[0]!] });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [/player/.test(d.prompt) ? { kind: 'player', id: 'p2' } : { kind: 'object', id: wall }] as never });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected ${d.kind}`);
    }
    expect(s.objects[wall]!.damage).toBe(4);
  });
});
