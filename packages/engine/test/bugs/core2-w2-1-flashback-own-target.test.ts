/**
 * A spell is on the stack as its targets are chosen (CR 601.2a, 601.2c, 115.5; cited from memory): a flashback card in the graveyard is no target of its own
 * "target card from your graveyard", so with nothing else there the flashback cast is not offered (as the hand cast is not).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, legalActions, type OracleCard } from '../../src/index';
import { scenario } from '../m3/scenario';

const REVIVAL = compileCard({ layout: 'normal', name: "Dryad's Revival", mana_cost: '{2}{G}', type_line: 'Sorcery', colors: ['G'],
  oracle_text: 'Return target card from your graveyard to your hand.\nFlashback {4}{G} (You may cast this card from your graveyard for its flashback cost. Then exile it.)' } as OracleCard);
const FORESTS = Array<string>(10).fill('Forest');
const flashback = (s: ReturnType<typeof scenario>) => legalActions(s, 'p1').filter((x) => /flashback/.test(x.label));

describe("flashback and the card's own target", () => {
  it('the only card in the graveyard is the flashback card: not offered', () => {
    const s = scenario(['Forest', 'Plains'], { defs: [REVIVAL], p1: { graveyard: ["Dryad's Revival"], battlefield: FORESTS } });
    expect(flashback(s)).toEqual([]);
  });

  it('negative: another card in the graveyard: offered, and the cast is accepted', () => {
    const s = scenario(['Forest', 'Plains'], { defs: [REVIVAL], p1: { graveyard: ["Dryad's Revival", 'Plains'], battlefield: FORESTS } });
    const a = flashback(s);
    expect(a).toHaveLength(1);
    expect(applyAction(s, a[0]!.action).error).toBeUndefined();
  });
});
