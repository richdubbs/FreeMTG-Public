/**
 * Battlefield space and player-meta layout:
 * 1. On wide screens, top seats place `.player-meta` horizontally in row 2 under `.hand` (to the left of `.avatar-disc` and `.piles`), so deck names,
 *    commander damage and life-change lines stretch sideways instead of forming a tall column that crushes `.battlefield`.
 * 2. Non-land, non-creature permanents (`.bf-others`: artifacts, enchantments, planeswalkers, battles) stand in their own full-height right-hand wing
 *    wrapping across two horizontal planes (`twoPlaneUnits`), keeping multi-card piles whole in `.bf-run` wrappers so lands keep the main column's width.
 */
import { render } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard, battlefieldRows } from '../../src/board';
import { twoPlaneUnits } from '../../src/board/Battlefield';
import { scenario } from '../../../engine/test/m3/scenario';
import { cssOf } from '../css-rules';
import { cssRules, type CssRule } from './css';

const WIDE = '(min-width: 701px) and (orientation: landscape), (min-width: 1025px)';
const BOARD = cssRules(cssOf('board/board.css'));
const TABLE = cssRules(cssOf('board/table/table.css'));

function decl(rules: CssRule[], selector: string, media?: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rules) {
    const inMedia = media === undefined ? r.media === undefined : r.media?.includes(media) === true;
    if (inMedia && r.selectors.includes(selector)) Object.assign(out, r.decls);
  }
  return out;
}

function makeCard(name: string, type: string, text = '', pt?: [string, string]): CardDef {
  return compileCard({
    name,
    layout: 'normal',
    mana_cost: '{0}',
    type_line: type,
    oracle_text: text,
    colors: [],
    keywords: [],
    ...(pt ? { power: pt[0], toughness: pt[1] } : {}),
  } as OracleCard);
}

const DEFS = [
  makeCard('Test Forest', 'Basic Land — Forest', '({T}: Add {G}.)'),
  makeCard('Test Relic', 'Artifact', '{T}: Add {C}.'),
  makeCard('Test Clue', 'Artifact — Clue', '{2}, Sacrifice this artifact: Draw a card.'),
  makeCard('Test Banner', 'Artifact', 'Creatures you control get +1/+1.'),
  makeCard('Test Bear', 'Creature — Bear', '', ['2', '2']),
];

describe('top-seat player-meta horizontal placement', () => {
  it('places .player-meta horizontally under .hand and to the left of .avatar-disc on wide tables, including acrossTop and shared seats', () => {
    expect(decl(BOARD, '.player-meta')['flex-direction']).toBe('row');
    expect(decl(BOARD, '.player-meta')['flex-wrap']).toBe('wrap');

    const topBar = decl(BOARD, '.side-top > .side-bar', WIDE);
    expect(topBar['grid-template-columns']).toBe('minmax(var(--hand-floor, 0px), 1fr) auto minmax(0, max-content)');
    expect(topBar['grid-template-rows']).toBe('auto auto');

    expect(decl(BOARD, '.side-top > .side-bar > .hand', WIDE)).toMatchObject({ 'grid-column': '1', 'grid-row': '1' });
    expect(decl(BOARD, '.side-top > .side-bar .player-meta', WIDE)).toMatchObject({
      'grid-column': '1',
      'grid-row': '2',
      'max-width': 'none',
      width: '100%',
    });
    expect(decl(BOARD, '.side-top > .side-bar .avatar-disc', WIDE)).toMatchObject({
      'grid-column': '2',
      'grid-row': '1 / span 2',
    });
    expect(decl(BOARD, '.side-top > .side-bar .piles', WIDE)).toMatchObject({
      'grid-column': '3',
      'grid-row': '1 / span 2',
    });

    const tableCss = cssOf('board/table/table.css');
    expect(tableCss).toContain(
      ".game-board[data-layout='acrossTop']:is([data-seats='3'], [data-seats='4']) .board-top .player-panel,\n  .table-plane .seat-far .player-panel {\n    display: contents;\n  }",
    );
    expect(decl(TABLE, '.table-plane .seat-far .player-meta', WIDE)['max-width']).toBe('none');
  });
});

describe('two-plane right-wing layout for artifacts and other permanents', () => {
  it('partitions piles of other permanents across two planes and keeps multi-card piles whole inside .bf-run', () => {
    const s = scenario([], {
      defs: DEFS,
      p1: {
        battlefield: [
          'Test Forest',
          'Test Forest',
          'Test Bear',
          'Test Relic',
          'Test Clue',
          'Test Clue',
          'Test Clue',
          'Test Banner',
          'Test Banner',
        ],
      },
      p2: { battlefield: [] },
    });
    const relicId = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Relic')!;
    s.objects[relicId]!.tapped = true;

    const v = viewFor(s, 'p1');
    const { others } = battlefieldRows(v, 'p1');
    // Runs: [1.4 (tapped Relic), 1.8 (x3 Clue), 1.4 (x2 Banner)] -> split after run 1 gives max(3.2, 1.4) = 3.2 vs max(1.4, 3.2) = 3.2 (down from 4.6 single-row)
    const wing = twoPlaneUnits(others);
    expect(wing.planes).toBe(2);
    expect(wing.units).toBeCloseTo(3.2);
    expect(wing.items).toBe(2);

    const { container } = render(<GameBoard view={v} />);
    const othersEl = container.querySelector<HTMLElement>('[aria-label="Alice\'s other permanents"]')!;
    expect(othersEl.style.getPropertyValue('--plane-u')).toBe('3.20');
    expect(othersEl.style.getPropertyValue('--plane-n')).toBe('2');
    expect(othersEl.style.getPropertyValue('--planes')).toBe('2');

    // Single Relic stays a direct .bf-slot; x3 Clue and x2 Banner are each wrapped in an unbreakable .bf-run
    const runs = othersEl.querySelectorAll(':scope > .bf-run');
    expect(runs).toHaveLength(2);
    expect(runs[0]!.querySelectorAll('.bf-slot')).toHaveLength(3);
    expect(runs[1]!.querySelectorAll('.bf-slot')).toHaveLength(2);
    expect(othersEl.querySelectorAll(':scope > .bf-slot')).toHaveLength(1);
  });

  it('places .bf-others in its own full-height right column spanning both rows while lands and creatures keep column 1', () => {
    expect(decl(BOARD, '.battlefield:has(> .bf-support > .bf-others:not(.is-empty))', WIDE)).toMatchObject({
      display: 'grid',
      'grid-template-columns': 'minmax(0, 1fr) auto',
    });
    expect(decl(BOARD, '.battlefield:has(> .bf-support > .bf-others:not(.is-empty)) .bf-others:not(.is-empty)', WIDE)).toMatchObject({
      'grid-column': '2',
      'grid-row': '1 / span 2',
      'flex-wrap': 'wrap',
    });
    expect(decl(BOARD, '.battlefield.bf-far:has(> .bf-support > .bf-others:not(.is-empty)) .bf-lands', WIDE)).toMatchObject({
      'grid-column': '1',
      'grid-row': '1',
    });
    expect(decl(BOARD, '.battlefield.bf-far:has(> .bf-support > .bf-others:not(.is-empty)) > .bf-creatures', WIDE)).toMatchObject({
      'grid-column': '1',
      'grid-row': '2',
    });
  });
});

describe('replay bar and larger battlefield card sizing on wide screens', () => {
  it('decouples .table-actions and .replay-bar from row 2 so tall replay controls never crush the viewer battlefield', () => {
    expect(decl(BOARD, '.side-bottom:not(.table-hud) .table-actions', WIDE)).toMatchObject({
      'grid-row': '1 / -1',
      'align-self': 'end',
    });
    expect(decl(BOARD, '.side-bottom:not(.table-hud) .table-actions:has(> .replay-bar)', WIDE)).toMatchObject({
      'grid-row': '1 / -1',
      'max-width': 'clamp(260px, 28cqw, 360px)',
    });
  });

  it('gives battlefield cards larger widths, tighter height margins, and single-row expansion on wide screens', () => {
    const stage = decl(BOARD, '.arena-stage');
    expect(stage['--cw-far']).toBe('clamp(44px, min(calc(18.5cqh - 16px), 12.2cqw), 184px)');
    expect(stage['--cw-near']).toBe('clamp(48px, min(calc(20.5cqh - 18px), 13.6cqw), 210px)');
    expect(decl(BOARD, '.board-bottom .side-bottom > .battlefield', WIDE)['--cw-fit']).toBe('calc((100cqh - 14px) / 2.58)');
    expect(decl(BOARD, '.board-bottom .side-bottom > .battlefield:has(> .bf-creatures.is-empty)', WIDE)['--cw-fit']).toBe('calc((100cqh - 14px) / 1.45)');
    expect(decl(BOARD, '.bf-row', WIDE)['--cw-min']).toBe('56px');
    expect(decl(BOARD, '.bf-support > .bf-row', WIDE)['--fit-k']).toBe('0.84');
  });
});
