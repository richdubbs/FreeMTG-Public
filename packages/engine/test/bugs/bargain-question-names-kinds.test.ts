/**
 * Bargain (CR 702.166a): "You may sacrifice an artifact, enchantment, or token as you cast this spell." The question and the sacrifice choice say what may be
 * sacrificed, not just "Sacrifice 1 permanent".
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; keywords?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: o.keywords ?? [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const TORCH = card('Torch the Tower', 'Instant', 'Bargain (You may sacrifice an artifact, enchantment, or token as you cast this spell.)\nTorch the Tower deals 2 damage to target creature or planeswalker. If this spell was bargained, instead it deals 3 damage to that permanent and you scry 1.\nIf a permanent dealt damage by Torch the Tower would die this turn, exile it instead.', { cost: '{R}', keywords: ['Bargain'] });
const TRINKET = card('Test Trinket', 'Artifact', '');
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });

describe('bargain: the question says what may be sacrificed', () => {
  it('CR 702.166a: "artifact, enchantment, or token" in the question and in the choice of what to sacrifice', () => {
    let s: GameState = scenario(['Mountain'], { p1: { hand: ['Torch the Tower'], battlefield: ['Mountain', 'Test Trinket', 'Test Trinket'] }, p2: { battlefield: ['Test Bear'] }, defs: [TORCH, TRINKET, BEAR] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Torch the Tower', 'hand') });
    const prompts: string[] = [];
    for (let i = 0; i < 8 && s.pending && s.zones.stack.length > 0 && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      prompts.push(d.prompt);
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Bear', 'battlefield') }] } as DecisionAnswer);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Test Trinket', 'battlefield')] });
      else break;
    }
    expect(prompts).toContain('Pay the bargain cost (sacrifice 1 artifact, enchantment, or token) for Torch the Tower?');
    expect(prompts).toContain('Sacrifice 1 artifact, enchantment, or token to pay for Torch the Tower.');
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === 'Test Trinket')).toBe(true);
  });
});
