// CR 601.2c-d: dividing damage comes after the targets are chosen; the targets picked at the step before stay marked on the table while the division is chosen.
import { act as reactAct, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { act, click, find, pendingKind, scenario, StateConnection } from './harness';

async function type(label: string, value: string): Promise<void> {
  await reactAct(async () => {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  });
}

function renderWithStore(s: ReturnType<typeof scenario>) {
  const conn = new StateConnection(s);
  const store = new SelectionStore();
  render(
    <PromptSelectionProvider store={store}>
      <PromptBar connection={conn} armDelayMs={0} />
    </PromptSelectionProvider>,
  );
  return { conn, store };
}

describe('dividing damage keeps the chosen targets marked (CR 601.2d)', () => {
  it('Fire // Ice at two Grizzly Bears of one player: both stay selected on the table, each marked with its row name and share', async () => {
    let s = scenario(['Fire // Ice', 'Grizzly Bears', 'Mountain'], { p1: { hand: ['Fire // Ice'], battlefield: ['Mountain', 'Mountain'] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fire // Ice', 'hand') });
    const [b1, , b3] = s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Grizzly Bears');
    const { conn, store } = renderWithStore(s);
    await click(/^Grizzly Bears \(Bob's\) #1/);
    await click(/^Grizzly Bears \(Bob's\) #3/);
    await click('Choose targets');
    expect(pendingKind(conn)).toBe('chooseDivision');
    expect([...store.snapshot().selected]).toEqual([b1, b3]);
    expect(store.snapshot().selectable.size).toBe(0); // nothing to click on the table at this step
    expect(store.snapshot().marks).toEqual({ [b1!]: "Grizzly Bears (Bob's) #1: 1 damage", [b3!]: "Grizzly Bears (Bob's) #2: 1 damage" });
    await type("Amount for Grizzly Bears (Bob's) #1", '2');
    expect(store.snapshot().marks[b1!]).toBe("Grizzly Bears (Bob's) #1: 2 damage");
  });
});
