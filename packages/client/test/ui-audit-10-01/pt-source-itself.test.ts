/**
 * The close-up line that says where a creature's +N/+N comes from (CR 613.4c) names a permanent's own ability when that ability reaches the permanent
 * among others: Glorious Anthem made a creature by Opalescence gets its own +1/+1.
 */
import { viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { ptSourceLines } from '../../src/cards/objectStatus';
import { find, scenario } from '../fix-qa-copy-rules/support';

describe('the "from" line of the close-up for an animated anthem', () => {
  it('Opalescence and Glorious Anthem: "+1/+1 from Glorious Anthem (itself)"', () => {
    const s: GameState = scenario(['Opalescence', 'Glorious Anthem', 'Grizzly Bears'], { p1: { battlefield: ['Opalescence', 'Glorious Anthem', 'Grizzly Bears'] } });
    const view = viewFor(s, 'p1');
    const anthem = view.objects[find(s, 'Glorious Anthem', 'battlefield')]!;
    expect(ptSourceLines(view, anthem).map((l) => l.text)).toEqual(['+1/+1 from Glorious Anthem (itself)']);
    const bears = view.objects[find(s, 'Grizzly Bears', 'battlefield')]!;
    expect(ptSourceLines(view, bears).map((l) => l.text)).toEqual(['+1/+1 from Glorious Anthem']);
  });
});
