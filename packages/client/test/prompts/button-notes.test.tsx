/** Plain words under the rules-named priority buttons (CR 117.3c, 117.4), and totals in words rather than code symbols. */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { legalActions } from '@openmtg/engine';
import { act as apply, castAuto, find, pass, renderPrompt, scenario } from './harness';
import { holdNote, passNote } from '../../src/prompts/buttonNotes';

const board = () => scenario(['Forest', 'Grizzly Bears'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'] } });
const note = (name: string) => screen.getByRole('button', { name }).querySelector('.button-note')?.textContent;

describe('button notes', () => {
  it('empty stack: Pass priority says "move on"; the button keeps its name', () => {
    renderPrompt(board());
    expect(note('Pass priority')).toBe('move on');
    expect(screen.queryByRole('button', { name: 'Resolve all' })).toBeNull();
  });

  it('a spell on the stack: Pass priority says "let it happen", Resolve all "let it all happen"', () => {
    renderPrompt(castAuto(board(), 'Grizzly Bears'));
    expect(note('Pass priority')).toBe('let it happen');
    expect(note('Resolve all')).toBe('let it all happen');
  });

  it('Hold priority says what holding does', () => {
    renderPrompt(board());
    expect(note('Hold priority')).toBe('stop at every step');
    expect(holdNote(true)).toBe('stopping at every step');
    expect(passNote(false)).toBe('move on');
  });

  it('no button text shows a code word: each note is plain lower-case words', () => {
    renderPrompt(castAuto(board(), 'Grizzly Bears'));
    for (const el of document.querySelectorAll('.button-note')) expect(el.textContent).toMatch(/^[a-z ]+$/);
  });
});

describe('mana in the pay question', () => {
  it('"Mana in your pool" shows the round mana symbols, as the cost does, not raw "{G}" text', () => {
    let s = scenario(['Grizzly Bears', 'Forest', 'Mountain'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Mountain', 'Plains'] } });
    for (let i = 0; i < 20 && !(s.turn.step === 'main1' && s.pending?.player === 'p1'); i++) s = pass(s);
    const mana = legalActions(s, 'p1').find((a) => /^Forest/.test(a.label) && a.action.type !== 'playLand');
    expect(mana).toBeTruthy();
    s = apply(s, mana!.action);
    s = apply(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand') });
    renderPrompt(s);
    const line = [...document.querySelectorAll('.prompt-detail')].find((p) => p.textContent?.includes('Mana in your pool:'))!;
    expect(line).toBeTruthy();
    expect(line.textContent).not.toContain('{G}');
    expect(line.querySelectorAll('[data-symbol]').length).toBeGreaterThanOrEqual(2); // the cost's symbols and the pool's
  });
});
