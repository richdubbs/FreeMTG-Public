/**
 * A crowded battlefield: the lands and the other permanents are gathered by name (the names in the order they first arrived, untapped before tapped), and
 * identical neighbours are drawn as a pile with its size; the creatures keep battlefield order. Driven with the real engine.
 */
import { render } from '@testing-library/react';
import type { CardDef, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard, battlefieldRows } from '../../src/board';
import { pileRuns } from '../../src/board/model';
import { pileUnits } from '../../src/board/Battlefield';
import { scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Test Forest', 'Basic Land — Forest', '({T}: Add {G}.)'),
  card('Test Plains', 'Basic Land — Plains', '({T}: Add {W}.)'),
  card('Test Stone', 'Artifact', '{T}: Add {C}.'),
  card('Test Anthem', 'Enchantment', 'Creatures you control get +1/+1.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
  card('Test Ox', 'Creature — Ox', '', ['1', '1']),
];

/** Alice's lands and artifacts in play order: Forest, Plains, Forest, Plains, ... with some tapped, and creatures between them. */
function crowded(): GameState {
  const battlefield = [
    'Test Forest', 'Test Plains', 'Test Bear', 'Test Forest', 'Test Stone', 'Test Plains', 'Test Ox', 'Test Forest', 'Test Anthem', 'Test Plains',
    'Test Stone', 'Test Forest', 'Test Bear', 'Test Plains', 'Test Forest', 'Test Stone',
  ];
  const s = scenario([], { p1: { battlefield }, p2: { battlefield: ['Test Forest', 'Test Plains', 'Test Forest'] }, defs: DEFS });
  const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
  const name = (id: string) => s.defs[s.objects[id]!.defId]!.name;
  // the first Forest and the second Plains are tapped
  s.objects[mine.find((id) => name(id) === 'Test Forest')!]!.tapped = true;
  s.objects[mine.filter((id) => name(id) === 'Test Plains')[1]!]!.tapped = true;
  return s;
}

describe('a crowded battlefield is easy to read', () => {
  it('lands and other permanents are gathered by name, untapped first; creatures keep their order', () => {
    const v = viewFor(crowded(), 'p1');
    const rows = battlefieldRows(v, 'p1');
    const show = (ps: typeof rows.lands) => ps.map((p) => p.name.replace('Test ', '') + (p.obj.tapped ? '(T)' : ''));
    expect(show(rows.lands)).toEqual(['Forest', 'Forest', 'Forest', 'Forest', 'Forest(T)', 'Plains', 'Plains', 'Plains', 'Plains(T)']);
    expect(show(rows.others)).toEqual(['Stone', 'Stone', 'Stone', 'Anthem']);
    expect(show(rows.creatures)).toEqual(['Bear', 'Ox', 'Bear']);
    // the opponent's rows follow the same rule
    expect(show(battlefieldRows(v, 'p2').lands)).toEqual(['Forest', 'Forest', 'Plains']);
  });

  it('identical neighbours make a pile: all but the first are tucked, the last shows the count; a tapped land is a pile of its own', () => {
    const v = viewFor(crowded(), 'p1');
    const { lands } = battlefieldRows(v, 'p1');
    expect(pileRuns(lands)).toEqual([
      { tucked: false, count: 1 }, { tucked: true, count: 1 }, { tucked: true, count: 1 }, { tucked: true, count: 4 },
      { tucked: false, count: 1 },
      { tucked: false, count: 1 }, { tucked: true, count: 1 }, { tucked: true, count: 3 },
      { tucked: false, count: 1 },
    ]);
    // 4 full cards (a tapped one is 1.4 wide) and 5 strips of 0.4: the row needs far less room than nine cards
    expect(pileUnits(lands)).toBeCloseTo(1 + 1.4 + 1 + 1.4 + 5 * 0.4);
  });

  it('a land with a counter or something attached is never hidden in a pile', () => {
    const s = crowded();
    const forests = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.defs[s.objects[id]!.defId]!.name === 'Test Forest' && !s.objects[id]!.tapped);
    s.objects[forests[1]!]!.counters = { ...s.objects[forests[1]!]!.counters, time: 1 };
    const { lands } = battlefieldRows(viewFor(s, 'p1'), 'p1');
    expect(pileRuns(lands).slice(0, 4)).toEqual([
      { tucked: false, count: 1 }, { tucked: false, count: 1 }, { tucked: false, count: 1 }, { tucked: true, count: 2 },
    ]);
  });

  it('on the board: every card is still listed in its row, and the pile shows its size', () => {
    render(<GameBoard view={viewFor(crowded(), 'p1')} />);
    const lands = document.querySelector('[aria-label="Alice\'s lands"]') as HTMLElement;
    expect(lands.querySelectorAll(':scope > .bf-slot[role="listitem"]')).toHaveLength(9);
    expect([...lands.querySelectorAll('.bf-pile-count')].map((e) => e.textContent)).toEqual(['×4', '×3']);
    expect(lands.querySelectorAll('.bf-slot.is-piled')).toHaveLength(5);
    const others = document.querySelector('[aria-label="Alice\'s other permanents"]') as HTMLElement;
    expect([...others.querySelectorAll('.bf-pile-count')].map((e) => e.textContent)).toEqual(['×3']);
    const creatures = document.querySelector('[aria-label="Alice\'s creatures"]') as HTMLElement;
    expect(creatures.querySelectorAll('.is-piled, .bf-pile-count')).toHaveLength(0);
  });
});
