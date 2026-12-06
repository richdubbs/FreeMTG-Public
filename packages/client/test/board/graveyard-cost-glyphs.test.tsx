/**
 * CR 118.9, 702.34a, 702.146a: the price of a way to cast from the graveyard (flashback, disturb) is drawn with mana glyphs beside the label, as the other ways to
 * cast are ("Cast Lantern Flare (cleave) {X}{R}{W}"), not as raw "{2}{U}" text; the button's name for screen readers keeps the words.
 */
import { cleanup, screen } from '@testing-library/react';
import { compileCard, type CardDef, type OracleCard } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { click, renderPrompt, scenario } from '../prompts/harness';

afterEach(cleanup);

const THINK = compileCard({ name: 'Think Twice', layout: 'normal', mana_cost: '{1}{U}', type_line: 'Instant', oracle_text: 'Draw a card.\nFlashback {2}{U} (You may cast this card from your graveyard for its flashback cost. Then exile it.)', colors: [], keywords: [] } as OracleCard) as CardDef;

describe('the cost of a cast from the graveyard is drawn with mana glyphs', () => {
  it('flashback {2}{U}: two glyphs, no raw braces on screen, the same accessible name', async () => {
    renderPrompt(scenario(['Island'], { defs: [THINK], p1: { battlefield: Array(4).fill('Island'), graveyard: ['Think Twice'] } }));
    await click(/^Think Twice/);
    const button = screen.getByRole('button', { name: 'Cast Think Twice with flashback ({2}{U})' });
    const shown = button.querySelector('.prompt-cost-note [aria-hidden="true"]')!;
    expect([...shown.querySelectorAll('.mana-glyph')].map((g) => g.getAttribute('data-symbol'))).toEqual(['2', 'U']);
    expect(shown.textContent).not.toContain('{');
  });
});
