/**
 * On-card keyword and status symbol medallions (cardSymbols.tsx, CardOverlay.tsx) and the hover zoom symbol legend (GameBoard.tsx).
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fireEvent, render, within } from '@testing-library/react';
import { viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { SymbolGlyph, keywordSymbolAndMeaning } from '../../src/board/cardSymbols';
import { castAuto, find, passBoth, scenario } from '../../../engine/test/m3/scenario';
import { decl } from './css';

describe('CR 702 keyword symbol coverage', () => {
  it('maps every engine keyword definition to an original SVG glyph and a dedicated plain-English explanation', () => {
    const dir = path.resolve(__dirname, '../../../engine/src/keywords/data');
    const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
    expect(files.length).toBeGreaterThanOrEqual(200);

    for (const file of files) {
      const data = JSON.parse(readFileSync(path.join(dir, file), 'utf8')) as { name: string };
      const info = keywordSymbolAndMeaning(data.name);
      expect(info.title.length, file).toBeGreaterThan(0);
      expect(info.meaning, file).not.toMatch(/^Keyword ability:/);
      const { container, unmount } = render(<SymbolGlyph id={info.symbolId} />);
      expect(container.querySelector('svg.overlay-badge-svg'), file).not.toBeNull();
      unmount();
    }
  });

  it('includes dynamic parameter details for parameterized keywords like Ward, Protection, Toxic, Crew and Equip', () => {
    expect(keywordSymbolAndMeaning('ward', 'Ward {2}').meaning).toContain('{2}');
    expect(keywordSymbolAndMeaning('protection', 'Protection from red').meaning).toContain('red');
    expect(keywordSymbolAndMeaning('toxic', 'Toxic 2').meaning).toContain('2 poison counters');
    expect(keywordSymbolAndMeaning('crew', 'Crew 3').meaning).toContain('total power 3');
    expect(keywordSymbolAndMeaning('equip', 'Equip {1}').meaning).toContain('Pay {1}');
  });

  it('names a ward cost that is not mana as the action it is (Sunset Saboteur, Evin, Waterdeep Opportunist)', () => {
    expect(keywordSymbolAndMeaning('ward', 'Ward {2}').meaning).toMatch(/unless they pay \{2\}\.$/);
    expect(keywordSymbolAndMeaning('ward', 'Ward—Discard a card.').meaning).toMatch(/unless they discard a card\.$/);
    expect(keywordSymbolAndMeaning('ward', 'Ward—Sacrifice a creature.').meaning).toMatch(/unless they sacrifice a creature\.$/);
    expect(keywordSymbolAndMeaning('ward', 'Ward—Pay 3 life.').meaning).toMatch(/unless they pay 3 life\.$/);
  });
});

describe('on-card symbols and hover zoom symbol legend', () => {
  it('draws printed keywords, granted keywords, summoning sickness and damage as symbols on the card and hides battlefield text strips visually', () => {
    let s = scenario(['Serra Angel', 'Grizzly Bears', 'Act of Treason', 'Mountain'], {
      p1: {
        hand: ['Act of Treason'],
        battlefield: [{ name: 'Serra Angel', since: 1 }, { name: 'Grizzly Bears', since: 1 }, 'Mountain', 'Mountain', 'Mountain'],
      },
    });
    const angel = find(s, 'Serra Angel', 'battlefield');
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s.objects[bears]!.damage = 1;

    const beforeView = viewFor(s, 'p1');
    const { container, rerender } = render(<GameBoard view={beforeView} />);

    // Battlefield marker strips stay in the DOM for screen readers while occupying zero visual space.
    const stripStyle = decl(".board-card[data-zone='battlefield'] > .marker-strip");
    expect(stripStyle.position).toBe('absolute');
    expect(stripStyle.width).toBe('1px');
    expect(stripStyle.height).toBe('1px');

    const angelSlot = container.querySelector<HTMLElement>(`.board-card[data-object-id="${angel}"]`)!;
    const angelSymbols = [...angelSlot.querySelectorAll('.overlay-badge')].map((b) => b.getAttribute('data-symbol'));
    expect(angelSymbols).toContain('sick');
    expect(angelSymbols).toContain('flying');
    expect(angelSymbols).toContain('vigilance');

    const bearsSlotBefore = container.querySelector<HTMLElement>(`.board-card[data-object-id="${bears}"]`)!;
    expect(bearsSlotBefore.querySelector('.overlay-badge[data-symbol="sick"]')).not.toBeNull();
    expect(bearsSlotBefore.querySelector('.overlay-badge[data-symbol="damage"] .overlay-badge-num')?.textContent).toBe('1');

    // Granting haste removes summoning sickness and displays a single granted haste medallion on the card.
    s = castAuto(s, 'Act of Treason', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] }] });
    s = passBoth(s);
    rerender(<GameBoard view={viewFor(s, 'p1')} />);

    const bearsSlotAfter = container.querySelector<HTMLElement>(`.board-card[data-object-id="${bears}"]`)!;
    expect(bearsSlotAfter.querySelector('.overlay-badge[data-symbol="sick"]')).toBeNull();
    const hasteBadges = bearsSlotAfter.querySelectorAll('.overlay-badge[data-symbol="haste"]');
    expect(hasteBadges).toHaveLength(1);
    expect(hasteBadges[0]!.getAttribute('data-tone')).toBe('granted');

    // Hovering a card displays the matching symbols beside the zoomed card with their titles and plain-English meanings.
    fireEvent.mouseEnter(bearsSlotAfter);
    const zoom = container.querySelector<HTMLElement>('.zoom:not(.zoom-empty)')!;
    const legend = zoom.querySelector<HTMLElement>('.zoom-symbols')!;
    expect(legend).not.toBeNull();
    expect(legend.querySelector('.zoom-symbol-badge[data-symbol="haste"]')).not.toBeNull();
    expect(within(legend).getByText('Haste (granted until end of turn)')).toBeTruthy();
    expect(legend.textContent).toContain('Gained from Act of Treason until end of turn.');
    expect(legend.textContent).toContain('Can attack and use tap abilities right away');
    expect(within(legend).getByText('1 damage')).toBeTruthy();
    expect(legend.textContent).toContain('1 damage marked on this permanent');
  });

  it('counter-rotates on-card symbol badges when a permanent is tapped so glyphs remain upright', () => {
    expect(decl('.board-card-image')['--badge-rot']).toBe('0deg');
    expect(decl('.board-card.is-tapped > .board-card-image')['--badge-rot']).toBe('-90deg');
    expect(decl('.overlay-badge').transform).toBe('rotate(var(--badge-rot, 0deg))');
  });

  it('draws a Monstrous badge (CR 701.37b) and a Paired badge naming the partner (CR 702.95) on the card and in the hover legend', () => {
    const s = scenario(['Grizzly Bears', 'Serra Angel'], {
      p1: { battlefield: [{ name: 'Grizzly Bears', since: 1 }, { name: 'Serra Angel', since: 1 }] },
    });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    const angel = find(s, 'Serra Angel', 'battlefield');
    s.objects[bears]!.monstrous = true;
    s.objects[bears]!.pairedWith = angel;
    s.objects[angel]!.pairedWith = bears;

    const { container } = render(<GameBoard view={viewFor(s, 'p1')} />);
    const bearsSlot = container.querySelector<HTMLElement>(`.board-card[data-object-id="${bears}"]`)!;
    const angelSlot = container.querySelector<HTMLElement>(`.board-card[data-object-id="${angel}"]`)!;
    expect(bearsSlot.querySelectorAll('.overlay-badge[data-symbol="monstrous"]')).toHaveLength(1);
    expect(bearsSlot.querySelectorAll('.overlay-badge[data-symbol="paired"]')).toHaveLength(1);
    expect(angelSlot.querySelector('.overlay-badge[data-symbol="monstrous"]')).toBeNull();
    expect(angelSlot.querySelectorAll('.overlay-badge[data-symbol="paired"]')).toHaveLength(1);

    fireEvent.mouseEnter(bearsSlot);
    const legend = container.querySelector<HTMLElement>('.zoom:not(.zoom-empty) .zoom-symbols')!;
    expect(within(legend).getByText('Monstrous')).toBeTruthy();
    expect(legend.textContent).not.toMatch(/CR \d/);
    expect(within(legend).getByText('Paired with Serra Angel')).toBeTruthy();
    expect(legend.textContent).toContain('Soulbond: paired with Serra Angel while you control both creatures.');
  });
});
