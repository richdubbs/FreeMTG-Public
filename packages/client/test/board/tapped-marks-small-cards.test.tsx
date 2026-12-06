/**
 * Many small marks on one card on a phone or tablet table, tapped or not: counters, damage, summoning sick, keywords. A card narrower than 54 px draws
 * three bands that never meet (the first counter kind, one pill with the first symbol and "+N" for the others, the P/T); a mid-size card with counters
 * keeps its symbols in one column, two of them and "+N", with the counters clear of it. Driven with the real engine (CR 122.1, 120.3, 302.6, 701.26a);
 * the layout itself is measured in the browser, so here the drawn items and the stylesheet's rules are checked.
 */
import { render } from '@testing-library/react';
import type { CardDef, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { cssRules } from './css';
import { find, pass, scenario } from '../../../engine/test/m3/scenario';

const DEFS: CardDef[] = [
  compileCard({ name: 'Test Drake', layout: 'normal', mana_cost: '{1}{U}', type_line: 'Creature — Drake', oracle_text: 'Flying, trample, vigilance', colors: ['U'], keywords: ['Flying', 'Trample', 'Vigilance'], power: '2', toughness: '2' } as OracleCard),
];

function board(): { s: GameState; mine: string; theirs: string } {
  let s = scenario([], { p1: { battlefield: ['Test Drake'] }, p2: { battlefield: ['Test Drake'] }, defs: DEFS });
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  const mine = find(s, 'Test Drake', 'battlefield', 'p1');
  const theirs = find(s, 'Test Drake', 'battlefield', 'p2');
  s = structuredClone(s);
  for (const id of [mine, theirs]) {
    const o = s.objects[id]!;
    o.counters = { '+1/+1': 3, stun: 1 };
    o.damage = 1;
    o.tapped = true;
  }
  return { s, mine, theirs };
}

const decls = (selector: string, media?: string) => cssRules().filter((r) => r.selectors.includes(selector) && (media === undefined ? !r.media : r.media?.includes(media)));

describe('marks on tapped cards on small screens', () => {
  it('a tapped card with damage and three keywords draws the narrow pill (first symbol and "+N") and the column chip, on both sides', () => {
    const { s, mine, theirs } = board();
    const { container } = render(<GameBoard view={viewFor(s, 'p1')} />);
    for (const id of [mine, theirs]) {
      const card = container.querySelector(`[data-object-id="${id}"]`) as HTMLElement;
      expect(card.classList.contains('is-tapped')).toBe(true);
      const badges = [...card.querySelectorAll('.overlay-badges > .overlay-badge:not([data-more])')];
      const kinds = badges.map((b) => b.getAttribute('data-symbol'));
      expect(kinds[0]).toBe('damage');
      expect(kinds).toEqual(expect.arrayContaining(['flying', 'trample', 'vigilance']));
      const n = kinds.length;
      const pill = card.querySelector('.overlay-badges > [data-more="narrow"]')!;
      expect(pill.getAttribute('data-tone')).toBe('damage');
      expect(pill.textContent).toBe(`1+${n - 1}`);
      expect(pill.getAttribute('title')).toContain(`and ${n - 1} more`);
      expect(card.querySelector('.overlay-badges > [data-more="column"]')!.textContent).toBe(`+${n - 2}`);
      expect(card.querySelector('.card-counters [data-counter="+1/+1"]')).not.toBeNull();
    }
  });

  it('no column chip for three symbols or fewer, no pill for one', () => {
    const { s, mine } = board();
    s.objects[mine]!.damage = 0;
    const { container } = render(<GameBoard view={viewFor(s, 'p1')} />);
    const card = container.querySelector(`[data-object-id="${mine}"]`)!;
    expect(card.querySelectorAll('.overlay-badges > .overlay-badge:not([data-more])').length).toBe(3);
    expect(card.querySelector('[data-more="column"]')).toBeNull();
    expect(card.querySelector('.overlay-badges > [data-more="narrow"]')!.textContent).toBe('+2');
  });

  it('the stylesheet: pill and column chip hidden by default; under 54 px only the pill, kept with the card when tapped; mid-size one column', () => {
    expect(decls(".overlay-badge[data-more='narrow']")[0]!.decls.display).toBe('none');
    expect(decls(".overlay-badge[data-more='column']")[0]!.decls.display).toBe('none');
    expect(decls(".overlay-badges:has(> [data-more='narrow']) > .overlay-badge:not([data-more='narrow'])", 'width < 54px')[0]!.decls.display).toBe('none');
    const pill = decls(".overlay-badges > .overlay-badge[data-more='narrow']", 'width < 54px')[0]!.decls;
    expect(pill.display).toBe('inline-flex');
    expect(pill.transform).toBe('none');
    const band = decls('.overlay-badges', 'width < 54px')[0]!.decls;
    expect(band['flex-wrap']).toBe('nowrap');
    expect(band.top).toBe('auto');
    expect(decls(".card-overlay:has(> .card-counters) > .overlay-badges:has(> [data-more='column']) > .overlay-badge:not([data-more]):nth-child(n + 3)", '54px <= width < 100px')[0]!.decls.display).toBe('none');
    expect(decls('.card-overlay:has(> .overlay-badges) > .card-counters', '54px <= width < 100px')[0]!.decls.right).toContain('21cqw');
  });
});
