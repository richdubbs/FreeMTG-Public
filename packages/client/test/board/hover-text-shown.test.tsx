/**
 * The app shows no hover text (src/app/noHoverText.ts takes every `title` off the page), so the explanations that matter most are on screen as text:
 * no hover text on the phase bar's stop lights, the rule note under each status line of the card zoom, and whose card a borrowed permanent is.
 * Each check runs with the hover-text remover installed, as in the app.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { GameView, ObjectId } from '@openmtg/engine';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installNoHoverText } from '../../src/app/noHoverText';
import { GameBoard } from '../../src/board';
import { stopCaption } from '../../src/board/PhaseBar';
import { ALICE, BOB, editable, playGame } from './fixtures';

let stop: (() => void) | undefined;
beforeEach(() => {
  stop = installNoHoverText(document);
});
afterEach(() => {
  stop?.();
  stop = undefined;
});
const flush = (): Promise<void> => act(() => Promise.resolve());

const game = playGame(6);
function view(): GameView {
  const c = game.captured.find((x) => x.turn === 5 && x.step === 'main1' && x.view.viewer === ALICE);
  if (!c) throw new Error('no capture at 5:main1');
  return editable(c.view);
}
const bearDefId = (v: GameView) => Object.keys(v.defs).find((k) => v.defs[k]!.name === 'Test Bear')!;
function alicesBear(v: GameView): ObjectId {
  const id = v.zones.battlefield.find((x) => v.objects[x]!.controller === ALICE && v.objects[x]!.defId === bearDefId(v));
  if (!id) throw new Error('fixture: Alice has no Test Bear on the battlefield');
  return id;
}
function slot(container: HTMLElement, id: ObjectId): HTMLElement {
  const el = container.querySelector<HTMLElement>(`.board-main .board-card[data-object-id="${id}"]`);
  if (!el) throw new Error(`no card slot for ${id}`);
  return el;
}

describe('explanations reach the player without hover text', () => {
  it('the phase bar keeps to one row: no hover text and no caption under the stop lights, with or without Full control', async () => {
    const v = view();
    const me = v.players.find((p) => p.id === ALICE)!;
    me.stops = { ownTurn: ['main1'], opponentTurn: ['end'], fullControl: false };
    const { container, rerender } = render(<GameBoard view={v} />);
    await flush();
    expect(container.querySelector('[title]')).toBeNull();
    expect(screen.queryByText(stopCaption(false))).toBeNull();
    expect(stopCaption(false)).toMatch(/stops for you/);
    const full = editable(v);
    full.players.find((p) => p.id === ALICE)!.stops = { ...me.stops, fullControl: true };
    rerender(<GameBoard view={full} />);
    await flush();
    expect(container.querySelector('[title]')).toBeNull();
    expect(screen.queryByText(stopCaption(true))).toBeNull();
  });

  it('the zoom of a borrowed permanent says who controls it and where it goes when it leaves', async () => {
    const v = view();
    const bear = alicesBear(v);
    v.objects[bear] = { ...v.objects[bear]!, owner: BOB };
    const { container } = render(<GameBoard view={v} />);
    await flush();
    fireEvent.mouseEnter(slot(container, bear));
    const zoom = screen.getByLabelText('Card zoom');
    expect(within(zoom).getByText(/Controlled by Alice; when it leaves the battlefield it goes to its owner's zone/)).toBeTruthy();
  });

  it('the zoom shows the rule note of a status line as text', async () => {
    const v = view();
    const bear = alicesBear(v);
    const d = bearDefId(v);
    const def = v.defs[d]!;
    v.defs[d] = { ...def, layout: 'transform', faces: [{ ...def.faces[0]!, name: 'Day Bear' }, { ...def.faces[0]!, name: 'Night Bear' }] };
    const { container } = render(<GameBoard view={v} />);
    await flush();
    fireEvent.mouseEnter(slot(container, bear));
    const zoom = screen.getByLabelText('Card zoom');
    const line = within(zoom).getByText(/front face's characteristics apply/);
    expect(line.className).toBe('zoom-status-rule');
    expect(line.closest('li')!.textContent).toMatch(/^Front face up \(back: Night Bear\)/);
  });
});
