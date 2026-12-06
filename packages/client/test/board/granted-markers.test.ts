import type { GameObject, GameView } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { grantedMarkers } from '../../src/board/Markers';

const obj = { id: 'o1', zone: 'battlefield' } as unknown as GameObject;
const viewWith = (abilities: { key: string; text: string }[] | undefined): GameView =>
  ({ chars: abilities === undefined ? undefined : { o1: { abilities } } }) as unknown as GameView;

describe('granted abilities are shown on the permanent (CR 613.1f)', () => {
  it('a granted ability ("gains protection from red until end of turn") gets a marker; printed and keyword abilities do not', () => {
    const m = grantedMarkers(
      viewWith([
        { key: 'p:0:0', text: '{T}: Target creature you control gains protection from the color of your choice until end of turn.' },
        { key: 'g:fx12:0', text: 'Protection from red' },
        { key: 'k:0:1', text: 'Flying' },
      ]),
      obj,
    );
    expect(m.map((x) => x.text)).toEqual(['Has: Protection from red']);
    expect(m[0]!.kind).toBe('granted');
  });

  it("a granted keyword's expansion (Plate Armor's ward) is not a second marker", () => {
    const m = grantedMarkers(viewWith([{ key: 'g:live:o1:p:0:0', text: 'Ward {1}' }, { key: 'g:live:o1:p:0:0:0', text: 'Whenever this creature becomes the target ...' }]), obj);
    expect(m.map((x) => x.text)).toEqual(['Has: Ward {1}']);
  });

  it('the same reading granted twice is shown once; no summary gives no marker', () => {
    expect(grantedMarkers(viewWith([{ key: 'g:a:0', text: 'Flying' }, { key: 'g:b:0', text: 'Flying' }]), obj)).toHaveLength(1);
    expect(grantedMarkers(viewWith(undefined), obj)).toEqual([]);
  });
});
