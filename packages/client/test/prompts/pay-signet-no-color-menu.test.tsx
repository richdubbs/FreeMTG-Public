/**
 * Paying by hand (CR 106.1, 605.3a): a source that adds two fixed mana ("{1}, {T}: Add {R}{W}", a Signet) has no colour menu once picked; a source that
 * adds one mana of a choice (a dual land) keeps its menu.
 */
import type { CardDef, OracleCard } from '@openmtg/engine';
import { compileCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { act, click, find, renderPrompt, scenario } from './harness';

const SIGNET: CardDef = compileCard({ name: 'Test Signet', layout: 'normal', mana_cost: '{2}', type_line: 'Artifact', oracle_text: '{1}, {T}: Add {R}{W}.', colors: [], keywords: [] } as unknown as OracleCard);
const DUAL: CardDef = compileCard({ name: 'Test Dual', layout: 'normal', mana_cost: '', type_line: 'Land', oracle_text: '{T}: Add {R} or {W}.', colors: [], keywords: [] } as unknown as OracleCard);

describe('PayCostPrompt by hand: colour menus', () => {
  it('a Signet picked has no Red/White menu; a dual land picked has one', async () => {
    const s0 = scenario(['Grizzly Bears', 'Forest', 'Mountain'], { defs: [SIGNET, DUAL], p1: { hand: ['Grizzly Bears'], battlefield: ['Test Signet', 'Test Dual', 'Forest', 'Mountain', 'Mountain'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Grizzly Bears', 'hand') });
    renderPrompt(s);
    await click('Pay by hand');
    await click(/^Test Signet/);
    expect(document.querySelector('select[aria-label^="Color from Test Signet"]')).toBeNull();
    await click(/^Test Dual/);
    expect(document.querySelector('select[aria-label^="Color from Test Dual"]')).not.toBeNull();
  });
});
