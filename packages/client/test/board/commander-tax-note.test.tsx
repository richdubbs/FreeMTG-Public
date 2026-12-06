/**
 * CR 903.8, 702.124d: the action menu of a commander in the command zone says what the commander tax adds, so the player sees the total before choosing
 * (the command zone's own Cast button shows "{cost} + {tax} tax"; the priority menu showed only "Cast X from the command zone").
 */
import { cleanup, screen } from '@testing-library/react';
import { applyAction, legalActions, type GameState } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { click, renderPrompt } from '../prompts/harness';
import { commanderId, commanderState } from '../m11/fixtures';

afterEach(cleanup);

/** Alice in her first main phase with eight untapped Forests and Test Titania cast `casts` times before. */
function ready(casts: number): GameState {
  let s = commanderState();
  for (let i = 0; i < 20 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) {
    const r = applyAction(s, { type: 'pass', player: s.pending!.player });
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  s = structuredClone(s);
  const forests = s.zones.library.p1!.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Forest').slice(0, 8);
  s.zones.library.p1 = s.zones.library.p1!.filter((id) => !forests.includes(id));
  for (const id of forests) s.objects[id] = { ...s.objects[id]!, zone: 'battlefield', tapped: false };
  s.zones.battlefield = [...s.zones.battlefield, ...forests];
  s.players.find((p) => p.id === 'p1')!.commanders![0]!.casts = casts;
  return s;
}

const castOf = (s: GameState) => legalActions(s, 'p1').find((a) => a.kind === 'cast' && a.object === commanderId(s, 'Test Titania'));

describe('commander tax in the action menu (CR 903.8)', () => {
  it('the engine notes the tax on the cast from the command zone once it is owed', () => {
    expect(castOf(ready(0))?.costNote).toBeUndefined();
    expect(castOf(ready(1))?.costNote).toBe('{2} commander tax: cast once before from the command zone');
    expect(castOf(ready(2))?.costNote).toBe('{4} commander tax: cast 2 times before from the command zone');
  });

  it('the menu shows the tax beside the label', async () => {
    renderPrompt(ready(1));
    await click(/^Test Titania/);
    expect(screen.getByRole('button', { name: 'Cast Test Titania from the command zone ({2} commander tax: cast once before from the command zone)' })).toBeTruthy();
  });
});
