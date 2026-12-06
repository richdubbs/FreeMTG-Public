/**
 * Soulbond (CR 702.95a): "Whenever another unpaired creature you control enters, if this creature is unpaired, you may pair that creature with this creature."
 * The question names the creature that entered (the one "that creature" means), not the soulbond creature itself; saying yes pairs the two.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, castAuto, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt: [string, string], cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard);
}
const FORCEMAGE = card('Trusted Forcemage', 'Creature — Human Shaman', 'Soulbond (You may pair this creature with another unpaired creature when either enters. They remain paired for as long as you control both of them.)\nAs long as this creature is paired with another creature, each of those creatures gets +1/+1.', ['2', '2'], '{0}'); // free, so the test needs no mana
const WOLF = card('Test Wolf', 'Creature — Wolf', '', ['1', '1'], '{0}');

describe('Soulbond: the pairing question when another creature enters', () => {
  it('CR 702.95a: names the creature that entered, and yes pairs the two', () => {
    let s: GameState = scenario([], { defs: [FORCEMAGE, WOLF], p1: { battlefield: ['Trusted Forcemage'], hand: ['Test Wolf'] } });
    s = castAuto(s, 'Test Wolf');
    for (let i = 0; i < 12 && s.pending?.kind !== 'yesNo'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('yesNo');
    const prompt = (s.pending as { prompt?: string }).prompt ?? '';
    expect(prompt).toContain('(it: Test Wolf)');
    expect(prompt).not.toContain('(it: Trusted Forcemage)');
    s = answer(s, { kind: 'yesNo', yes: true } as DecisionAnswer);
    const wolf = s.objects[find(s, 'Test Wolf', 'battlefield', 'p1')]!;
    const mage = s.objects[find(s, 'Trusted Forcemage', 'battlefield', 'p1')]!;
    expect(wolf.pairedWith).toBe(mage.id);
    expect(mage.pairedWith).toBe(wolf.id);
  });
  it('CR 702.95a: when the soulbond creature enters, the choice says it is a creature to pair with it', () => {
    let s: GameState = scenario([], { defs: [FORCEMAGE, WOLF], p1: { battlefield: ['Test Wolf'], hand: ['Trusted Forcemage'] } });
    s = castAuto(s, 'Trusted Forcemage');
    for (let i = 0; i < 12 && s.pending?.kind !== 'chooseObjects'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    expect((s.pending as { prompt?: string }).prompt ?? '').toMatch(/^Trusted Forcemage: choose 0 to 1 to pair with Trusted Forcemage/);
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Test Wolf', 'battlefield', 'p1')] } as DecisionAnswer);
    expect(s.objects[find(s, 'Trusted Forcemage', 'battlefield', 'p1')]!.pairedWith).toBe(find(s, 'Test Wolf', 'battlefield', 'p1'));
  });
});
