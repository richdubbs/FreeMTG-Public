/**
 * Peerless Recycling (CR 601.2b, 601.2c, 702.174a): "Gift a card ... Return target permanent card from your graveyard to your hand. If the gift was promised,
 * instead return two target permanent cards from your graveyard to your hand." With one permanent card in the graveyard the gift can't be promised (two
 * targets would be needed); the log says why instead of only "can't pay the gift cost". With two such cards the player is asked about the gift.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, find, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const RECYCLE = card('Test Gift Recycling', 'Instant', 'Gift a card (You may promise an opponent a gift as you cast this spell. If you do, they draw a card before its other effects.)\nReturn target permanent card from your graveyard to your hand. If the gift was promised, instead return two target permanent cards from your graveyard to your hand.', { cost: '{1}{G}' });
const BEAR = card('Test Gift Bear', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{1}{G}' });

function start(bears: number): GameState {
  const s = scenario(['Forest'], { defs: [RECYCLE, BEAR], p1: { hand: ['Test Gift Recycling'], battlefield: ['Forest', 'Forest'], graveyard: Array(bears).fill('Test Gift Bear') } });
  return act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gift Recycling', 'hand', 'p1') });
}

describe('a gift that would need more targets than there are', () => {
  it('one permanent card in the graveyard: cast without the gift, and the log says the targets are why', () => {
    const s = start(1);
    const line = s.log.find((l) => /promise a gift for Test Gift Recycling/.test(l.text))?.text ?? '';
    expect(line).toMatch(/can't promise a gift for Test Gift Recycling \(what the gift adds can't be done now, such as a target it needs\), so it is cast without it\./);
  });
  it('negative: two permanent cards in the graveyard: the player is asked about the gift, no such line', () => {
    const s = start(2);
    expect(s.log.some((l) => /promise a gift for Test Gift Recycling/.test(l.text))).toBe(false);
    expect(JSON.stringify(s.pending)).toMatch(/gift/i);
  });
});
