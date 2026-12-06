/** CR 616.1, 702.52a: the "apply this effect?" question of an optional replacement (dredge) says what the effect is. */
import { describe, expect, it } from 'vitest';
import { answer } from '../m3/scenario';
import { advanceTo, scenario } from '../m5/helpers';

describe('dredge questions', () => {
  it('two Golgari Thugs: the yes/no question names dredge', () => {
    let s = scenario(['Golgari Thug'], { p1: { graveyard: ['Golgari Thug', 'Golgari Thug'] } });
    s = advanceTo(s, 3, 'draw');
    expect(s.pending?.kind).toBe('chooseReplacement');
    const options = (s.pending as { options: { id: string; label: string }[] }).options;
    s = answer(s, { kind: 'chooseReplacement', id: options[0]!.id });
    expect(s.pending?.kind).toBe('yesNo');
    expect((s.pending as { prompt: string }).prompt).toMatch(/^Golgari Thug: Dredge 4: If you would draw a card, you may mill 4 cards instead\. If you do, return Golgari Thug from your graveyard to your hand\. Do you\?$/);
  }, 60000);
});
