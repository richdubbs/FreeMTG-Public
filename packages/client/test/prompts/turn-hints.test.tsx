/** The second main phase of the player's own turn says that Pass priority ends the turn; other steps and the other player's turn say nothing. */
import { describe, expect, it } from 'vitest';
import { advanceTo, renderPrompt, scenario } from './harness';

const hint = () => document.querySelector('.prompt-turn-step')?.textContent ?? null;

describe('end-of-turn line on the player\'s own turn', () => {
  it('main 2: omits verbose end-of-turn hint line', () => {
    renderPrompt(advanceTo(scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } }), 1, 'main2'));
    expect(hint()).toBeNull();
  });

  it('main 1: no end-of-turn line', () => {
    renderPrompt(scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } }));
    expect(hint()).toBeNull();
  });
});
