/**
 * The text frame of a Class (CR 717) or leveler (CR 711) on the battlefield dims the levels and level bands not in effect, so the card picture agrees with
 * the level marker beside it; a card off the battlefield (the hand, the deck builder) draws every level alike.
 */
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { viewFor } from '@openmtg/engine';
import { GameBoard, type BoardCardProps } from '../../src/board';
import { grantedMarkers } from '../../src/board/Markers';
import { CardFrame } from '../../src/cards/CardFrame';
import { modelFromDef } from '../../src/cards/model';
import { CardImagesProvider } from '../../src/images/context';
import { def, testImages } from '../card-fixtures';
import { find, scenario, tweak } from '../prompts/harness';

function show(ui: ReactElement) {
  const { images } = testImages();
  return render(<CardImagesProvider images={images}>{ui}</CardImagesProvider>);
}

const frame = (name: string, level?: number) => show(<CardFrame card={modelFromDef(def(name))} {...(level !== undefined ? { level } : {})} />).container;
const lockedText = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('.frame-line[data-locked]')].map((l) => l.textContent ?? '');

describe('CR 717: a Class dims the levels it has not gained', () => {
  it('Bard Class at level 2: level 3 and its text are dimmed, levels 1 and 2 are not', () => {
    const c = frame('Bard Class', 2);
    const levels = [...c.querySelectorAll('.class-level')];
    expect(levels.map((l) => l.getAttribute('aria-label'))).toEqual(['Level 2', 'Level 3 (not in effect)']);
    const locked = lockedText(c);
    expect(locked[0]).toMatch(/^Level 3/);
    expect(locked.length).toBeGreaterThan(1);
    expect(locked.every((t) => !/Legendary creatures you control enter/.test(t))).toBe(true);
    expect(c.querySelectorAll('.frame-locked')).toHaveLength(locked.length);
  });

  it('Bard Class at level 1 dims levels 2 and 3; at level 3 nothing; with no level (off the battlefield) nothing', () => {
    expect(frame('Bard Class', 1).querySelectorAll('.class-level[data-locked]')).toHaveLength(2);
    expect(lockedText(frame('Bard Class', 3))).toEqual([]);
    expect(lockedText(frame('Bard Class'))).toEqual([]);
  });
});

describe('CR 711: a leveler dims the bands its level counters are not in', () => {
  const bands = (c: HTMLElement) => [...c.querySelectorAll('.level-band')].map((b) => b.getAttribute('aria-label'));
  it('Student of Warfare with 3 level counters: LEVEL 2-6 in effect, LEVEL 7+ dimmed with its P/T and text', () => {
    const c = frame('Student of Warfare', 3);
    expect(bands(c)).toEqual(['Level 2-6', 'Level 7+ (not in effect)']);
    expect([...c.querySelectorAll('.level-pt[data-locked]')].map((p) => p.textContent)).toEqual(['4/4']);
    expect(lockedText(c).some((t) => /Double strike/.test(t))).toBe(true);
    // the level up line above the bands always applies
    expect(lockedText(c).some((t) => /Level up/.test(t))).toBe(false);
  });

  it('with 0 counters both bands are dimmed, with 7 only LEVEL 2-6 is; with no level none is', () => {
    expect(bands(frame('Student of Warfare', 0))).toEqual(['Level 2-6 (not in effect)', 'Level 7+ (not in effect)']);
    expect(bands(frame('Student of Warfare', 7))).toEqual(['Level 2-6 (not in effect)', 'Level 7+']);
    expect(lockedText(frame('Student of Warfare'))).toEqual([]);
  });
});

describe('the board passes a permanent its level', () => {
  const spy = (p: BoardCardProps) => <span className="spy" data-def={p.def?.name ?? 'back'} data-level={p.level ?? 'none'} />;
  it('a Class on the battlefield gets its level (1 without the designation), a leveler its level counters', () => {
    let s = scenario(['Bard Class', 'Student of Warfare'], { p1: { battlefield: ['Bard Class', { name: 'Student of Warfare', counters: { level: 3 } }] } });
    const bard = find(s, 'Bard Class', 'battlefield');
    const levelOf = (st: typeof s, id: string) => {
      const { container, unmount } = render(<GameBoard view={viewFor(st, 'p1')} renderCard={spy} />);
      const level = container.querySelector(`.board-card[data-object-id="${id}"] .spy`)!.getAttribute('data-level');
      unmount();
      return level;
    };
    expect(levelOf(s, bard)).toBe('1');
    expect(levelOf(s, find(s, 'Student of Warfare', 'battlefield'))).toBe('3');
    s = tweak(s, (t) => void (t.objects[bard]!.classLevel = 2));
    expect(levelOf(s, bard)).toBe('2');
  });
});

describe('the abilities a level gives its own permanent are not badged as gained from another effect', () => {
  it('Bard Class at level 3 and Student of Warfare with 7 level counters get no "Has:" badges for their own printed level text', () => {
    let s = scenario(['Bard Class', 'Student of Warfare'], { p1: { battlefield: ['Bard Class', { name: 'Student of Warfare', counters: { level: 7 } }] } });
    const bard = find(s, 'Bard Class', 'battlefield');
    s = tweak(s, (t) => void (t.objects[bard]!.classLevel = 3));
    const v = viewFor(s, 'p1');
    const student = find(s, 'Student of Warfare', 'battlefield');
    // the engine gives them through the card's own level abilities ...
    expect(v.chars![bard]!.abilities.filter((a) => a.key.startsWith('g:')).length).toBeGreaterThan(0);
    expect(v.chars![student]!.abilities.some((a) => a.key.startsWith('g:') && a.text === 'Double strike')).toBe(true);
    // ... but they are printed on the card: no "gained from an effect" marker
    expect(grantedMarkers(v, v.objects[bard]!)).toEqual([]);
    expect(grantedMarkers(v, v.objects[student]!)).toEqual([]);
    const { container } = render(<GameBoard view={v} />);
    expect(container.querySelector(`.board-card[data-object-id="${bard}"]`)!.textContent).not.toMatch(/Has:/);
  });
});
