/**
 * Restricted and snow mana in the pay prompt (CR 106.6, 107.4h): floating mana the engine won't spend on this cost (Pillar of the Paruns's mana for a
 * one-color spell) is not listed as "Mana in your pool", is named with the card's restriction, and is not counted as paying; snow sources are marked when
 * the cost has {S}, and a {S} is not counted as paid by mana from a source that isn't snow. The priority prompt's unspent-mana line says the restriction.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { ManaPool } from '../../src/board/ManaPool';
import type { CardDef, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, legalActions } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { stillToPay } from '../../src/prompts/payCost';
import { floatingManaLine } from '../../src/prompts/PriorityPrompt';
import { viewFor } from '@openmtg/engine';
import { act, answer, click, find, pass, renderPrompt, scenario } from './harness';

const card = (name: string, type: string, text: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '', type_line: type, oracle_text: text, colors: [], keywords: [] } as unknown as OracleCard);
const PILLAR = card('Pillar of the Paruns', 'Land', '{T}: Add one mana of any color. Spend this mana only to cast a multicolored spell.');
const SNOW_FOREST = card('Snow-Covered Forest', 'Basic Snow Land — Forest', '({T}: Add {G}.)');

/** Alice in her first main phase with {G} from Pillar of the Paruns floating and Grizzly Bears in hand. */
function pillarFloating(lands: string[]): GameState {
  let s: GameState = scenario(['Grizzly Bears', 'Forest', 'Mountain'], { defs: [PILLAR, SNOW_FOREST], p1: { hand: ['Grizzly Bears'], battlefield: ['Pillar of the Paruns', ...lands] } });
  for (let i = 0; i < 20 && !(s.turn.step === 'main1' && s.pending?.player === 'p1'); i++) s = pass(s);
  s = act(s, legalActions(s, 'p1').find((a) => /^Pillar/.test(a.label))!.action);
  return answer(s, { kind: 'chooseColor', color: 'G' });
}

describe('restricted mana in the pool', () => {
  it('CR 106.6: the priority prompt says what the floating mana can be spent on', () => {
    const s = pillarFloating(['Forest']);
    expect(floatingManaLine(viewFor(s, 'p1'), 'p1')).toBe('Unspent mana: {G}. {G}: Spend this mana only to cast a multicolored spell. It empties when this step ends.');
  });
  it('CR 106.6: paying for Grizzly Bears, the Pillar\'s {G} is named apart and does not pay the {G}', async () => {
    const s0 = pillarFloating(['Mountain', 'Forest', 'Plains']);
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Grizzly Bears', 'hand') });
    renderPrompt(s);
    const detail = document.querySelector('.prompt-detail')!.textContent!;
    expect(detail).not.toContain('Mana in your pool: {G}');
    const unusable = document.querySelector('.prompt-unusable')!;
    expect(unusable.textContent).toBe("Mana in your pool that can't be spent on this: G (Spend this mana only to cast a multicolored spell).");
    // the {G} is the round green symbol, as in the cost line, not the raw "{G}" text
    expect(unusable.querySelector('[data-symbol]')?.getAttribute('aria-label')).toBeTruthy();
    await click('Pay by hand');
    await click(/^Mountain/);
    expect(document.querySelector('.prompt-still-owed [aria-label]')?.getAttribute('aria-label')).toBe('Mana cost: one green mana');
  });
});

describe('snow mana', () => {
  it('CR 107.4h: {S} is paid only while snow mana is left', () => {
    expect(stillToPay('{2}{S}', ['R', 'R', 'R'], [], 0)).toBe('{S}');
    expect(stillToPay('{2}{S}', ['R', 'R', 'G'], [], 1)).toBe('');
    expect(stillToPay('{S}{S}', ['G', 'G'], [], 1)).toBe('{S}');
    expect(stillToPay('{S}{S}', ['G', 'G'])).toBe('');
  });
  it('CR 107.4h: snow mana in the pool is called snow, not "a restriction"', () => {
    const s = pillarFloating(['Forest']);
    const v = viewFor(s, 'p1');
    render(<ManaPool pool={[{ type: 'G', snow: true }, { type: 'G' }]} ownerName="Alice" view={v} owner="p1" />);
    const unit = screen.getByRole('listitem');
    expect(unit.getAttribute('aria-label')).toBe('2 green mana, 1 from a snow source');
    expect(unit.hasAttribute('title')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: "What Alice's mana pool holds" }));
    expect(screen.getByRole('note').textContent).toContain('1 {G} from a snow source (can pay {S})');
  });
});
