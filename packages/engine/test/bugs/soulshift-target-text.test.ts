/**
 * Soulshift N (CR 702.46a): the target of the dies trigger reads with its number, in the target question and in the log line of a trigger with no legal target
 * ("target Spirit card with mana value 3 or less from your graveyard", never "{n}" or "N").
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type OracleCard } from '../../src/index';
import { act, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: ['G'], keywords: [], power: '1', toughness: '1' } as unknown as OracleCard);
}
const GRAFTER = card('Test Grafter', 'Creature — Spirit', 'Sacrifice this creature: You gain 1 life.\nSoulshift 3 (When this creature dies, you may return target Spirit card with mana value 3 or less from your graveyard to your hand.)', '{3}{G}');
const WISP = card('Test Wisp', 'Creature — Spirit', '', '{G}');

const sacGrafter = (graveyard: string[]) => {
  const s = scenario(['Forest'], { defs: [GRAFTER, WISP], p1: { battlefield: ['Test Grafter', 'Forest'], graveyard } });
  return act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Grafter', 'battlefield'), ability: 'p:0:0' } as never);
};

describe('soulshift target wording', () => {
  it('a soulshift trigger with no Spirit card in the graveyard names the mana value in its log line', () => {
    let s = sacGrafter([]);
    for (let i = 0; i < 6 && s.pending?.kind === 'priority'; i++) s = pass(s);
    const line = s.log.map((l) => l.text).find((t) => /removed from the stack/.test(t));
    expect(line).toBeDefined();
    expect(line).toContain('mana value 3 or less');
    expect(line).not.toMatch(/mana value (N|\{n\})/);
  }, 30000);

  it('the target question names the mana value', () => {
    let s = sacGrafter(['Test Wisp']);
    for (let i = 0; i < 6 && s.pending?.kind === 'priority'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseTargets');
    const text = JSON.stringify(s.pending);
    expect(text).toContain('mana value 3 or less');
    expect(text).not.toMatch(/mana value (N|\{n\})/);
  }, 30000);
});
