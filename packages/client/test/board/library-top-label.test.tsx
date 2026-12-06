/** The library pile's label when the viewer sees its top card (CR 401.5): "you may look at" for the viewer's own library, "seen" for another player's. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { ALICE, BOB, editable, playGame } from './fixtures';

const game = playGame(3);

describe('library top card label', () => {
  it('CR 401.5, 701.20b: the viewer\'s own top card "you may look at"; another player\'s seen top card is "seen", never "you may look"', () => {
    const c = game.captured.find((x) => x.view.viewer === ALICE && x.step === 'main1')!;
    const v = editable(c.view);
    for (const p of [ALICE, BOB]) {
      const top = c.state.zones.library[p]![0]!;
      const real = c.state.objects[top]!;
      v.objects[top] = { ...structuredClone(real), revealedTo: [ALICE] };
      v.defs[real.defId] = c.state.defs[real.defId]!;
    }
    const name = (p: string) => c.state.defs[c.state.objects[c.state.zones.library[p]![0]!]!.defId]!.name;
    render(<GameBoard view={v} />);
    const own = screen.getAllByLabelText(/^Library: /).map((e) => e.getAttribute('aria-label')!);
    expect(own).toContain(`Library: ${c.state.zones.library[ALICE]!.length} cards; you may look at the top card: ${name(ALICE)}`);
    expect(own).toContain(`Library: ${c.state.zones.library[BOB]!.length} cards; top card seen: ${name(BOB)}`);
  });
});
