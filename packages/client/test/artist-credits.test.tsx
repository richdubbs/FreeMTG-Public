/**
 * Artist credits: only a Scryfall picture named its artist, and Scryfall pictures are never shown, so nothing is credited: not our own frames, not uploaded
 * images, whatever the old setting says. The shared credit text and the fx layer's reading of it stay as they are.
 * The Scryfall URLs and artist names here are made-up test strings (fixtures never contain image URLs or artists).
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { GameView, ObjectId } from '@openmtg/engine';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GameBoard } from '../src/board';
import { pictureArtist } from '../src/board/fx/dom';
import { Card } from '../src/cards/Card';
import { creditElement, creditedName, creditText } from '../src/cards/ArtistCredit';
import { cardModelOf } from '../src/cards/fromView';
import { modelFromSummary, slotOfFace } from '../src/cards/model';
import { renderBoardCard, useBoardArtist } from '../src/game/boardCards';
import { CardImagesProvider, type CardImages } from '../src/images/context';
import type { FaceUris } from '../src/images/scryfall';
import { setShowScryfallImages } from '../src/images/settings';
import { ALICE, editable, playGame } from './board/fixtures';
import { imageFile, summary, testImages } from './card-fixtures';

const BEAR_ART = 'Bear Painter';
const DAY_ART = 'Day Artist';
const NIGHT_ART = 'Night Artist';
const DFC = 'Day Bear // Night Bear';

/** Scryfall's answers by card name (made-up URLs); Forest has none, so it keeps our own frame. */
const lookup = async (name: string): Promise<FaceUris | null> => {
  if (name === 'Test Bear') return [{ normal: 'https://fake.scryfall.io/normal/bear.jpg', artist: BEAR_ART }];
  if (name === DFC) return [{ normal: 'https://fake.scryfall.io/normal/day.jpg', artist: DAY_ART }, { normal: 'https://fake.scryfall.io/normal/night.jpg', artist: NIGHT_ART }];
  return null;
};

const game = playGame(6);

function baseView(): GameView {
  const c = game.captured.find((x) => x.turn === 5 && x.step === 'main1' && x.view.viewer === ALICE);
  if (!c) throw new Error('no capture at 5:main1');
  return editable(c.view);
}

const bearDefId = (v: GameView) => Object.keys(v.defs).find((k) => v.defs[k]!.name === 'Test Bear')!;
const alicesBears = (v: GameView): ObjectId[] =>
  v.zones.battlefield.filter((id) => v.objects[id]!.controller === ALICE && v.objects[id]!.defId === bearDefId(v));

/** Alice's view with a Test Bear on her battlefield and one in her hand. */
function scene() {
  const v = baseView();
  const [bear] = alicesBears(v);
  if (!bear) throw new Error('fixture: Alice has no Test Bear on the battlefield');
  const hand = v.zones.hand[ALICE]![0]!;
  v.objects[hand] = { ...v.objects[hand]!, defId: bearDefId(v) };
  return { v, bear, hand };
}

function showBoard(v: GameView, images: CardImages, prompt?: ReactNode) {
  return render(
    <CardImagesProvider images={images}>
      <GameBoard view={v} renderCard={renderBoardCard} useArtist={useBoardArtist} {...(prompt !== undefined ? { prompt } : {})} />
    </CardImagesProvider>,
  );
}

function slot(container: HTMLElement, id: ObjectId): HTMLElement {
  const el = container.querySelector<HTMLElement>(`.board-main .board-card[data-object-id="${id}"]`);
  if (!el) throw new Error(`no card slot for ${id}`);
  return el;
}

const zoomOf = (container: HTMLElement) => container.querySelector<HTMLElement>('.zoom:not(.zoom-empty)');

beforeEach(() => localStorage.clear());
afterEach(() => {
  setShowScryfallImages(false);
  localStorage.clear();
});

describe('the shared credit', () => {
  it('one text everywhere: the visible line and the name with its credit', () => {
    expect(creditText('Christopher Moeller')).toBe('Illustrated by Christopher Moeller');
    expect(creditedName('Lightning Bolt', 'Christopher Moeller')).toBe('Lightning Bolt, illustrated by Christopher Moeller');
    expect(creditedName('Lightning Bolt', null)).toBe('Lightning Bolt');
    const el = creditElement('Christopher Moeller', 'fx-ghost-credit');
    expect(el.textContent).toBe('Illustrated by Christopher Moeller');
    expect(el.className).toBe('artist-credit fx-ghost-credit');
  });

  it('the own-draw reveal reads the artist from the Scryfall picture it copies, never from an upload', () => {
    const box = document.createElement('div');
    box.innerHTML = '<img data-source="scryfall" data-artist="Bear Painter" alt="">';
    expect(pictureArtist(box)).toBe(BEAR_ART);
    box.innerHTML = '<img data-source="upload" alt="">';
    expect(pictureArtist(box)).toBeNull();
    box.innerHTML = '<div class="card-frame"></div>';
    expect(pictureArtist(box)).toBeNull();
  });
});

describe('the board (C4 with C2 pictures)', () => {
  it('nothing is credited (our own frames), even with the old Scryfall setting on', async () => {
    setShowScryfallImages(true);
    const { v, bear, hand } = scene();
    const { container } = showBoard(v, testImages(lookup).images);
    expect(slot(container, bear).getAttribute('aria-label')).toBe('Test Bear (Alice)');
    expect(slot(container, hand).getAttribute('aria-label')).toBe('Test Bear');
    expect(container.querySelector('img[title]')).toBeNull();
    fireEvent.mouseEnter(slot(container, bear));
    expect(zoomOf(container)!.querySelector('.artist-credit')).toBeNull();
  });

  it('an uploaded image is never credited, even with the old Scryfall setting on', async () => {
    setShowScryfallImages(true);
    const { v, bear } = scene();
    const { images } = testImages(lookup);
    const key = slotOfFace(cardModelOf(v.defs[bearDefId(v)]!), 0)!.key;
    await act(() => images.store.put({ key, card: 'Test Bear', label: key, fileName: 'mine.jpg', type: 'image/jpeg', size: 3, blob: imageFile('mine.jpg'), addedAt: 0 }));
    const { container } = showBoard(v, images);
    await waitFor(() => expect(slot(container, bear).querySelector<HTMLImageElement>('img.card-image')?.dataset.source).toBe('upload'));
    expect(slot(container, bear).getAttribute('aria-label')).toBe('Test Bear (Alice)');
    expect(slot(container, bear).querySelector('img.card-image')!.hasAttribute('title')).toBe(false);
    fireEvent.mouseEnter(slot(container, bear));
    expect(zoomOf(container)!.querySelector('.artist-credit')).toBeNull();
  });
});

describe('the card component and its zoom', () => {
  const delver = () => {
    const s = summary('Delver of Secrets // Insectile Aberration');
    s.faces[0]!.imageUris = { normal: 'https://fake.scryfall.io/normal/front/test-delver.jpg', artist: 'Front Artist' };
    s.faces[1]!.imageUris = { normal: 'https://fake.scryfall.io/normal/back/test-delver.jpg', artist: 'Back Artist' };
    return modelFromSummary(s);
  };
  const show = (images: CardImages, ui: ReactNode) => render(<CardImagesProvider images={images}>{ui}</CardImagesProvider>);

  it('no credit for either side, even with the old setting on', async () => {
    setShowScryfallImages(true);
    const { container } = show(testImages().images, <Card card={delver()} credit zoomDelayMs={0} />);
    expect(screen.getByRole('group', { name: 'Delver of Secrets' })).toBeTruthy();
    fireEvent.mouseEnter(container.querySelector('figure')!);
    await screen.findByRole('dialog', { name: /zoomed/ });
    expect(document.querySelector('.artist-credit')).toBeNull();
  });
});
