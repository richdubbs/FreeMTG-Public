/**
 * A creature's zoom names where its static power/toughness change comes from (CR 613.4c, 611.3a): tokens under two Glorious Anthems and a lord read
 * "+2/+2 from 2 × Glorious Anthem, +1/+1 from Test Marshal"; an opponent's static shrink names its controller; a creature with no such change has no line.
 */
import { fireEvent, render } from '@testing-library/react';
import { compileCard, viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { castAuto, passBoth, scenario } from '../prompts/harness';

const MARSHAL = compileCard({ name: 'Test Marshal', layout: 'normal', mana_cost: '{W}{W}{W}', type_line: 'Creature — Human Knight', oracle_text: 'Other creatures you control get +1/+1.', colors: ['W'], keywords: [], power: '3', toughness: '3' });
const SHRINK = compileCard({ name: 'Test Shrinker', layout: 'normal', mana_cost: '{2}', type_line: 'Enchantment', oracle_text: 'Creatures your opponents control get -1/-0.', colors: [], keywords: [] });
const ALARM = compileCard({ name: 'Test Alarm', layout: 'normal', mana_cost: '{0}', type_line: 'Instant', oracle_text: 'Create two 1/1 white Soldier creature tokens.', colors: ['W'], keywords: [] });

function zoomLines(s: GameState, id: string, viewer: string): string[] {
  const { container, unmount } = render(<GameBoard view={viewFor(s, viewer)} />);
  fireEvent.mouseEnter(container.querySelector(`.board-card[data-object-id="${id}"]`)!);
  const lines = [...container.querySelectorAll('.zoom .zoom-status li')].map((l) => l.textContent ?? '');
  unmount();
  return lines;
}

describe('anthem and lord bonuses are traced to their source in the zoom', () => {
  it('tokens under two Glorious Anthems, a lord and an opponent\'s shrink', () => {
    let s = scenario(['Glorious Anthem', 'Grizzly Bears', 'Plains'], {
      defs: [MARSHAL, SHRINK, ALARM],
      p1: { hand: ['Test Alarm'], battlefield: ['Glorious Anthem', 'Glorious Anthem', 'Test Marshal'] },
      p2: { battlefield: ['Grizzly Bears', 'Test Shrinker'] },
    });
    s = passBoth(castAuto(s, 'Test Alarm'));
    const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
    const line = '+2/+2 from 2 × Glorious Anthem, +1/+1 from Test Marshal, -1/+0 from Test Shrinker (Bob\'s)';
    expect(zoomLines(s, token, 'p1').some((l) => l.startsWith(line))).toBe(true); // the rule note follows the line as text
    // the opponent sees the same sources; "Alice's" is not added for the token's own controller's permanents
    expect(zoomLines(s, token, 'p2').some((l) => l.startsWith('+2/+2 from 2 × Glorious Anthem, +1/+1 from Test Marshal, -1/+0 from Test Shrinker (yours)'))).toBe(true);
    // the lord itself gets only the anthems and the shrink; the opponent's Bears get nothing from the anthems
    const marshal = s.zones.battlefield.find((id) => s.objects[id]!.defId === MARSHAL.id)!;
    expect(zoomLines(s, marshal, 'p1').some((l) => l.startsWith('+2/+2 from 2 × Glorious Anthem, -1/+0 from Test Shrinker (Bob\'s)'))).toBe(true);
    const bears = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Grizzly Bears')!;
    expect(zoomLines(s, bears, 'p1').some((l) => / from /.test(l))).toBe(false);
  });
});
