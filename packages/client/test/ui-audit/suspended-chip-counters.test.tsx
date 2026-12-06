/**
 * Two suspended cards of one name in exile (CR 702.62a): the playable-card chips and every list that names them say how many time counters each has
 * (counters are public, CR 122.1), so the player can tell which Greater Gargadon is closer to coming in before sacrificing to it.
 */
import { render } from '@testing-library/react';
import { viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { Chips } from '../../src/prompts/Chips';
import { distinctLabels, objectLabel } from '../../src/prompts/names';
import { findAll, scenario } from '../../../engine/test/m3/scenario';

describe('suspended cards in exile name their time counters', () => {
  it('labels two Greater Gargadons apart by their time counters', () => {
    const s = scenario(['Greater Gargadon', 'Mountain'], {
      p1: { battlefield: ['Mountain'], exile: [{ name: 'Greater Gargadon', counters: { time: 4 } }, { name: 'Greater Gargadon', counters: { time: 7 } }] },
    });
    const [a, b] = findAll(s, 'Greater Gargadon', 'exile', 'p1');
    const view = viewFor(s, 'p1');
    const four = s.objects[a!]!.counters['time'] === 4 ? a! : b!;
    const seven = four === a ? b! : a!;
    expect(objectLabel(view, four)).toBe('Greater Gargadon (in exile, 4 time counters)');
    expect(objectLabel(view, seven)).toBe('Greater Gargadon (in exile, 7 time counters)');
    const labels = distinctLabels(view, [four, seven]);
    expect(labels[four]).not.toBe(labels[seven]);
    const { container } = render(<Chips view={view} ids={[four, seven]} onClick={() => {}} label="Playable cards" />);
    const texts = [...container.querySelectorAll('.prompt-chip')].map((e) => e.textContent);
    expect(texts.some((t) => t?.includes('4 time counters'))).toBe(true);
    expect(texts.some((t) => t?.includes('7 time counters'))).toBe(true);
  });

  it('a card in hand reads as before', () => {
    const s = scenario(['Greater Gargadon', 'Mountain'], { p1: { hand: ['Greater Gargadon'] } });
    const [g] = findAll(s, 'Greater Gargadon', 'hand', 'p1');
    expect(objectLabel(viewFor(s, 'p1'), g!)).toBe('Greater Gargadon (in hand)');
  });
});
