/**
 * The zoom of an Aura that gained a quoted "enchant" ability (Animate Dead: "gains 'enchant creature put onto the battlefield with this Aura'", CR 613.1f)
 * names the Aura, not the rules-text placeholder "~".
 */
import { viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { charsOf, defOf } from '../../src/board/model';
import { currentCharsLines } from '../../src/cards/objectStatus';
import { cast, find, lands, resolveTop, scenario, target } from '../fix-qa-copy-rules/support';

describe('Animate Dead on the battlefield', () => {
  it('its zoom says "Has Enchant creature put onto the battlefield with Animate Dead", with no "~"', () => {
    let s: GameState = scenario(['Animate Dead', 'Grizzly Bears', 'Swamp'], { p1: { hand: ['Animate Dead'], graveyard: ['Grizzly Bears'], battlefield: lands('Swamp', 2) } });
    s = resolveTop(cast(s, 'Animate Dead', [target(find(s, 'Grizzly Bears', 'graveyard'))]));
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = resolveTop(s);
    expect(s.zones.stack.length).toBe(0);
    const aura = find(s, 'Animate Dead', 'battlefield');
    const view = viewFor(s, 'p1');
    const o = view.objects[aura]!;
    const gained = currentCharsLines(o, defOf(view, o), charsOf(view, o)).find((l) => l.key === 'gained')?.text;
    expect(gained).toBe('Has Enchant creature put onto the battlefield with Animate Dead');
  });
});
