import { describe, expect, it } from 'vitest';
import { collapseTokenRuns, TOKEN_STACK_THRESHOLD, type PermanentInfo } from '../../src/board/model';
import type { ObjectId } from '@openmtg/engine';

function tokenInfo(id: string, opts: { name?: string; tapped?: boolean; damage?: number; counters?: Record<string, number>; combat?: PermanentInfo['combat'] } = {}): PermanentInfo {
  const name = opts.name ?? 'Scute Swarm';
  return {
    id: id as ObjectId,
    name,
    obj: {
      id: id as ObjectId,
      kind: 'token',
      defId: `tok:${name}`,
      owner: 'p1',
      controller: 'p1',
      zone: 'battlefield',
      tapped: opts.tapped ?? false,
      damage: opts.damage ?? 0,
      counters: opts.counters ?? {},
    } as PermanentInfo['obj'],
    chars: {
      name,
      types: ['Creature'],
      subtypes: ['Insect'],
      supertypes: [],
      colors: ['G'],
      power: '1',
      toughness: '1',
      keywords: [],
    } as unknown as PermanentInfo['chars'],
    hidden: false,
    isCreature: true,
    isLand: false,
    summoningSick: false,
    attachments: [],
    combat: opts.combat ?? null,
  };
}

describe('token stacking after 5 identical tokens', () => {
  it('keeps 1 to 5 identical tokens individual', () => {
    const five = Array.from({ length: TOKEN_STACK_THRESHOLD }, (_, i) => tokenInfo(`t${i + 1}`));
    const result = collapseTokenRuns(five);
    expect(result).toHaveLength(5);
    expect(result.every((r) => r.stackCount === 1)).toBe(true);
  });

  it('stacks 6 or more identical tokens into 1 slot with the total count', () => {
    const twenty = Array.from({ length: 20 }, (_, i) => tokenInfo(`t${i + 1}`));
    const result = collapseTokenRuns(twenty);
    expect(result).toHaveLength(1);
    expect(result[0]!.stackCount).toBe(20);
    expect(result[0]!.ids).toHaveLength(20);
  });

  it('peels a selected token off a stack cleanly and keeps the rest stacked', () => {
    const twenty = Array.from({ length: 20 }, (_, i) => tokenInfo(`t${i + 1}`));
    const result = collapseTokenRuns(twenty, { selected: new Set(['t1']) });
    expect(result).toHaveLength(2);
    expect(result[0]!.stackCount).toBe(1);
    expect(result[0]!.card.id).toBe('t1');
    expect(result[1]!.stackCount).toBe(19);
  });

  it('merges all 20 selected tokens back into one selected stack', () => {
    const twenty = Array.from({ length: 20 }, (_, i) => tokenInfo(`t${i + 1}`));
    const allSelected = new Set(twenty.map((t) => t.id));
    const result = collapseTokenRuns(twenty, { selected: allSelected });
    expect(result).toHaveLength(1);
    expect(result[0]!.stackCount).toBe(20);
  });

  it('keeps a targeted token individual so target arrows point to it accurately', () => {
    const ten = Array.from({ length: 10 }, (_, i) => tokenInfo(`t${i + 1}`));
    const result = collapseTokenRuns(ten, { targeted: new Map([['t1', ['s1' as ObjectId]]]) });
    expect(result).toHaveLength(2);
    expect(result[0]!.stackCount).toBe(1);
    expect(result[0]!.card.id).toBe('t1');
    expect(result[1]!.stackCount).toBe(9);
  });
});
