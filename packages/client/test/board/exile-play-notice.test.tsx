/**
 * The notice of the cards in exile the viewer may play this turn (board/ExilePlayNotice.tsx, an impulse draw such as Tersa Lightshatter's, CR 611.2c): the card
 * is named; a click plays it when it can be played now, and otherwise opens the exile pile with a word on when it can be played.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { ExiledPermitTerms, GameView, LegalAction } from '@openmtg/engine';
import { describe, expect, it, vi } from 'vitest';
import { GameBoard, objectName } from '../../src/board';
import { ExilePlayNotice } from '../../src/board/ExilePlayNotice';
import { ALICE, editable, playGame } from './fixtures';

const permitted: { ids: string[]; terms: ExiledPermitTerms } = { ids: [], terms: { verb: 'play', until: 'turn', free: false } };
vi.mock('@openmtg/engine', async (orig) => ({
  ...(await orig<typeof import('@openmtg/engine')>()),
  exiledPermittedFor: () => permitted.ids,
  exiledPermitTerms: () => permitted.terms,
}));

const game = playGame(4);

function exiledView() {
  const c = game.captured.filter((x) => x.view.viewer === ALICE && x.view.pending?.kind === 'priority' && x.view.zones.hand[ALICE]!.length > 0).pop()!;
  const v = editable(c.view);
  const id = v.zones.hand[ALICE]![0]!;
  v.zones.hand[ALICE] = v.zones.hand[ALICE]!.filter((x) => x !== id);
  v.zones.exile = [...v.zones.exile, id];
  v.objects[id] = { ...v.objects[id]!, zone: 'exile' };
  permitted.ids = [id];
  permitted.terms = { verb: 'play', until: 'turn', free: false };
  return { v, id };
}

describe('the cards you may play from exile this turn', () => {
  it('names the card; a click plays it when it can be played now', () => {
    const { v, id } = exiledView();
    const onObjectClick = vi.fn();
    const play: LegalAction = { kind: 'cast', isMana: false, label: 'Cast', object: id, action: { type: 'pass', player: ALICE } };
    render(<GameBoard view={v} legalActions={[play]} interaction={{ onObjectClick }} prompt={<ExilePlayNotice />} />);
    const status = screen.getByRole('status', { name: 'Cards you may play from exile' });
    expect(status.textContent).toContain(`You may play ${objectName(v, id)} from exile this turn: click it to play it now.`);
    fireEvent.click(screen.getByRole('button', { name: objectName(v, id) }));
    expect(onObjectClick).toHaveBeenCalledWith(id);
  });
  it('a card that cannot be played now says when it can, and the click opens the exile pile', () => {
    const { v, id } = exiledView();
    const onObjectClick = vi.fn();
    render(<GameBoard view={v} legalActions={[]} interaction={{ onObjectClick }} prompt={<ExilePlayNotice />} />);
    expect(screen.getByRole('status', { name: 'Cards you may play from exile' }).textContent).toMatch(/in your main phase, with nothing on the stack\)\.$/);
    fireEvent.click(screen.getByRole('button', { name: objectName(v, id) }));
    expect(onObjectClick).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
  it('shows nothing when no exiled card may be played', () => {
    const { v } = exiledView();
    permitted.ids = [];
    render(<GameBoard view={v} prompt={<ExilePlayNotice />} />);
    expect(screen.queryByRole('status', { name: 'Cards you may play from exile' })).toBeNull();
  });
  it('says how long the permission lasts: until the end of your next turn, or while the card stays exiled (warp, CR 702.185a)', () => {
    const { v, id } = exiledView();
    permitted.terms = { verb: 'play', until: 'nextTurn', free: false };
    const { unmount } = render(<GameBoard view={v} legalActions={[]} prompt={<ExilePlayNotice />} />);
    expect(screen.getByRole('status', { name: 'Cards you may play from exile' }).textContent).toContain(`You may play ${objectName(v, id)} from exile until the end of your next turn`);
    unmount();
    permitted.terms = { verb: 'cast', until: 'exiled', free: false };
    render(<GameBoard view={v} legalActions={[]} prompt={<ExilePlayNotice />} />);
    const text = screen.getByRole('status', { name: 'Cards you may play from exile' }).textContent ?? '';
    expect(text).toContain(`You may cast ${objectName(v, id)} from exile for as long as it stays there`);
    expect(text).not.toContain('this turn');
  });
  it('says "without paying its mana cost", and the click casts it now', () => {
    const { v, id } = exiledView();
    permitted.terms = { verb: 'cast', until: 'turn', free: true };
    const play: LegalAction = { kind: 'cast', isMana: false, label: 'Cast', object: id, action: { type: 'pass', player: ALICE } };
    render(<GameBoard view={v} legalActions={[play]} interaction={{ onObjectClick: vi.fn() }} prompt={<ExilePlayNotice />} />);
    expect(screen.getByRole('status', { name: 'Cards you may play from exile' }).textContent).toContain(
      `You may cast ${objectName(v, id)} from exile without paying its mana cost this turn: click it to cast it now.`,
    );
  });
  it('a land that may only be cast (CR 305.1) is not offered', () => {
    const { v, id } = exiledView();
    v.chars = { ...(v.chars ?? {}), [id]: { ...(v.chars?.[id] ?? {}), types: ['Land'] } } as typeof v.chars;
    permitted.terms = { verb: 'cast', until: 'turn', free: false };
    render(<GameBoard view={v} legalActions={[]} prompt={<ExilePlayNotice />} />);
    expect(screen.queryByRole('status', { name: 'Cards you may play from exile' })).toBeNull();
  });
  it("a face-down card the viewer may look at is timed by its own type, not the face-down one's (Gonti)", () => {
    const { v, id } = exiledView();
    const def = v.defs[v.objects[id]!.defId]!;
    v.defs[v.objects[id]!.defId] = { ...def, faces: [{ ...def.faces[0]!, types: ['Instant'] }, ...def.faces.slice(1)] };
    v.objects[id] = { ...v.objects[id]!, faceDown: true };
    v.chars = { [id]: { types: [] } } as unknown as GameView['chars'];
    render(<GameBoard view={v} legalActions={[]} prompt={<ExilePlayNotice />} />);
    const text = screen.getByRole('status', { name: 'Cards you may play from exile' }).textContent!;
    expect(text).not.toContain('if it has no flash');
    expect(text).toMatch(/from exile this turn\.$/);
  });

  it('several cards under the same words share one line: the words are said once, each name is its own button', () => {
    const { v, id } = exiledView();
    const other = v.zones.hand[ALICE]![0]!;
    v.zones.hand[ALICE] = v.zones.hand[ALICE]!.filter((x) => x !== other);
    v.zones.exile = [...v.zones.exile, other];
    v.objects[other] = { ...v.objects[other]!, zone: 'exile' };
    v.chars = { ...(v.chars ?? {}), [id]: { ...(v.chars?.[id] ?? {}), types: ['Land'] }, [other]: { ...(v.chars?.[other] ?? {}), types: ['Land'] } } as typeof v.chars;
    permitted.ids = [id, other];
    render(<GameBoard view={v} legalActions={[]} prompt={<ExilePlayNotice />} />);
    const status = screen.getByRole('status', { name: 'Cards you may play from exile' });
    expect(status.querySelectorAll('.game-reveal-line')).toHaveLength(1);
    expect(status.textContent).toBe(`You may play ${objectName(v, id)} and ${objectName(v, other)} from exile this turn (a land: play it in your main phase, with nothing on the stack).`);
    expect(status.querySelectorAll('button')).toHaveLength(2);
  });
});

