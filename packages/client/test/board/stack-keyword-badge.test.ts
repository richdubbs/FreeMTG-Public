/** The automation badge of a printed keyword's triggered ability on the stack (prowess), which the engine always carries inline. */
import type { CardDef, GameObject, GameView } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { stackAutomationMarkers } from '../../src/board/Markers';

const def = { faces: [{}], automation: { level: 'partial', faces: [{ abilities: [{ level: 'full', manual: [] }, { level: 'partial', manual: [] }] }] } } as unknown as CardDef;
const view = { defs: { swiftspear: def } } as unknown as GameView;
const trigger = (source: 'printed' | 'keyword' | 'granted', inline: boolean): GameObject => ({
  id: 's1', kind: 'ability', defId: 'swiftspear',
  stack: { kind: 'triggered', abilityRef: { source, face: 0, index: 1 }, ...(inline ? { inline: { kind: 'triggered' } } : {}) },
} as unknown as GameObject);

describe('stack badge of a keyword trigger', () => {
  it('a printed keyword carried inline shows its level when not full', () => {
    expect(stackAutomationMarkers(view, trigger('keyword', true)).map((m) => m.text)).toEqual(['Partial: may not function']);
  });
  it('negative: an inline printed or a granted ability still shows no badge', () => {
    expect(stackAutomationMarkers(view, trigger('printed', true))).toEqual([]);
    expect(stackAutomationMarkers(view, trigger('granted', true))).toEqual([]);
    expect(stackAutomationMarkers(view, trigger('printed', false)).map((m) => m.text)).toEqual(['Partial: may not function']);
  });
});
