/**
 * Image selection (ARCHITECTURE.md "Card images"): player upload (IndexedDB, per printed side) > our own frame and art. Scryfall images are never shown,
 * whatever the old setting says and whatever URLs a card carries.
 * The Scryfall URLs here are made-up test strings, not real images (fixtures never contain image URLs).
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Card } from '../../src/cards/Card';
import { modelFromDef, modelFromSummary } from '../../src/cards/model';
import { sanctumSleeveUrl } from '../../src/profiles/sanctumSleeve';
import { chooseCardImage } from '../../src/cards/useCardImage';
import { CardImagesProvider, type CardImages } from '../../src/images/context';
import { pickScryfallUrl, safeScryfallUrl } from '../../src/images/scryfall';
import { setShowScryfallImages } from '../../src/images/settings';
import { def, imageFile, summary, testImages } from '../card-fixtures';

const FRONT = 'https://fake.scryfall.io/normal/front/test-delver.jpg';
const BACK = 'https://fake.scryfall.io/normal/back/test-delver.jpg';
const LARGE = 'https://fake.scryfall.io/large/front/test-delver.jpg';
const DELVER = 'Delver of Secrets // Insectile Aberration';

function delverSummary() {
  const s = summary(DELVER);
  s.faces[0]!.imageUris = { normal: FRONT, large: LARGE };
  s.faces[1]!.imageUris = { normal: BACK };
  return modelFromSummary(s);
}

const show = (images: CardImages, ui: ReactElement) => render(<CardImagesProvider images={images}>{ui}</CardImagesProvider>);
const store = (images: CardImages, key: string, card: string, name = `${key}.jpg`) =>
  act(() => images.store.put({ key, card, label: key, fileName: name, type: 'image/jpeg', size: 3, blob: imageFile(name), addedAt: 0 }));

beforeEach(() => localStorage.clear());
afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

/** The card's picture: the uploaded image (our frame draws its own art pictures, which are not the card's picture). */
const picture = (container: HTMLElement) => container.querySelector<HTMLImageElement>('img.card-image');

describe('the priority rule', () => {
  it('upload > our own frame; a Scryfall URL is never chosen, even with the old setting on', () => {
    expect(chooseCardImage('blob:u', 'https://x', true)).toEqual({ kind: 'upload', src: 'blob:u' });
    expect(chooseCardImage('blob:u', 'https://x', false)).toEqual({ kind: 'upload', src: 'blob:u' });
    expect(chooseCardImage(null, 'https://x', true)).toEqual({ kind: 'placeholder' });
    expect(chooseCardImage(null, 'https://x', false)).toEqual({ kind: 'placeholder' });
    expect(chooseCardImage(null, null, true)).toEqual({ kind: 'placeholder' });
  });

  it('no Scryfall link is ever used', () => {
    expect(safeScryfallUrl(FRONT)).toBeNull();
    expect(safeScryfallUrl('http://fake.scryfall.io/a.jpg')).toBeNull();
    expect(safeScryfallUrl('javascript:alert(1)')).toBeNull();
    expect(pickScryfallUrl({ normal: FRONT, large: LARGE }, 'large')).toBeNull();
    expect(pickScryfallUrl({ normal: FRONT }, 'normal')).toBeNull();
  });
});

describe('Scryfall images are never shown', () => {
  it('not even when the card has URLs and the old setting is turned on', () => {
    setShowScryfallImages(true);
    const { images } = testImages();
    const { container } = show(images, <Card card={delverSummary()} />);
    expect(container.querySelector('img[src^="http"]')).toBeNull();
    expect(picture(container)).toBeNull();
    expect(container.querySelector('.card-frame')).toBeTruthy();
  });

  it('a card from a game never asks the server for picture URLs', async () => {
    setShowScryfallImages(true);
    const lookup = vi.fn(async () => [{ normal: FRONT }, { normal: BACK }]);
    const { images } = testImages(lookup);
    const m = modelFromDef(def(DELVER));
    const { container } = show(images, <><Card card={m} /><Card card={m} face={1} /></>);
    await act(async () => new Promise((r) => setTimeout(r, 5)));
    expect(picture(container)).toBeNull();
    expect(lookup).not.toHaveBeenCalled();
  });
});

describe('an uploaded picture on its way', () => {
  it('a picture still loading is not a blank card: the text frame shows (named, marked pending) until the image has loaded, then the image alone', async () => {
    const { images } = testImages();
    await store(images, 'Llanowar Elves', 'Llanowar Elves');
    const { container } = show(images, <Card card={modelFromDef(def('Llanowar Elves'))} />);
    await waitFor(() => expect(picture(container)).not.toBeNull());
    const img = picture(container)!;
    expect(img.dataset.source).toBe('upload');
    expect(img.classList.contains('is-loading')).toBe(true);
    expect(img.getAttribute('aria-hidden')).toBe('true');
    // The fx layer waits for a pending frame before flying the card.
    const frame = container.querySelector('.card-frame[data-picture-pending]');
    expect(frame?.textContent).toContain('Llanowar Elves');
    fireEvent.load(img);
    expect(container.querySelector('.card-frame')).toBeNull();
    expect(container.querySelector('[data-picture-pending]')).toBeNull();
    expect(picture(container)).toBe(img); // the same image element, not drawn anew
    expect(img.classList.contains('is-loading')).toBe(false);
    expect(img.hasAttribute('aria-hidden')).toBe(false);
    expect(container.querySelector('.card-box')!.children).toHaveLength(1);
  });

  it('a card drawn anew (it changed zones) shows its picture in its first render, never the text frame (the art must not switch to the default while it flies)', async () => {
    const { images } = testImages();
    await store(images, 'Delver of Secrets', DELVER);
    const m = modelFromDef(def(DELVER));
    const first = show(images, <Card card={m} />);
    await waitFor(() => expect(picture(first.container)).not.toBeNull());
    const src = picture(first.container)!.getAttribute('src');
    fireEvent.load(picture(first.container)!);
    first.unmount();
    // The next component for the same card (a new object id in another zone) has the picture at once: no frame, no waiting.
    const again = show(images, <Card card={m} />);
    expect(picture(again.container)?.getAttribute('src')).toBe(src);
    expect(again.container.querySelector('.card-frame')).toBeNull();
  });

  it('a broken image falls back to our own frame', async () => {
    const { images } = testImages();
    await store(images, 'Island', 'Island');
    const { container } = show(images, <Card card={modelFromDef(def('Island'))} />);
    await waitFor(() => expect(picture(container)).not.toBeNull());
    fireEvent.error(picture(container)!);
    expect(picture(container)).toBeNull();
    expect(container.querySelector('.card-frame')).toBeTruthy();
  });
});

describe('player uploads (IndexedDB, per printed side)', () => {
  it('an uploaded image is bound to its side only', async () => {
    const { images, urls } = testImages();
    await store(images, 'Delver of Secrets', DELVER, 'my-delver.jpg');
    const { container } = show(images, <Card card={delverSummary()} />);
    const img = await screen.findByAltText('Delver of Secrets');
    await waitFor(() => expect(img.dataset.source).toBe('upload'));
    expect(urls.live.get(img.getAttribute('src')!)).toBeInstanceOf(Blob);
    // The back side has no upload: it shows our own frame.
    fireEvent.click(screen.getByRole('button', { name: /Show back/ }));
    await waitFor(() => expect(picture(container)).toBeNull());
    expect(container.querySelector('.card-frame')).toBeTruthy();
  });

  it('while the upload is still loading, no Scryfall image is chosen or looked up', async () => {
    setShowScryfallImages(true);
    const lookup = vi.fn(async () => [{ normal: FRONT }, { normal: BACK }]);
    const { images } = testImages(lookup);
    await store(images, 'Delver of Secrets', DELVER, 'mine.jpg');
    const seen: string[] = [];
    const { container } = show(images, <><Card card={delverSummary()} /><Card card={modelFromDef(def(DELVER))} /></>);
    const observer = new MutationObserver(() => {
      for (const img of container.querySelectorAll<HTMLImageElement>('img.card-image')) seen.push(img.dataset.source ?? '');
    });
    observer.observe(container, { subtree: true, childList: true, attributes: true });
    for (const img of container.querySelectorAll<HTMLImageElement>('img.card-image')) seen.push(img.dataset.source ?? '');
    await waitFor(() => expect(container.querySelectorAll('img[data-source="upload"]')).toHaveLength(2));
    observer.disconnect();
    expect(seen).not.toContain('scryfall');
    expect(lookup).not.toHaveBeenCalled();
  });

  it('with the setting off, an upload still shows and other cards keep their placeholder', async () => {
    const { images } = testImages();
    await store(images, 'Forest', 'Forest');
    const { container } = show(images, <><Card card={modelFromDef(def('Forest'))} /><Card card={modelFromDef(def('Island'))} /></>);
    const forest = await screen.findByAltText('Forest');
    expect(forest.dataset.source).toBe('upload');
    fireEvent.load(forest);
    expect(container.querySelectorAll('.card-frame')).toHaveLength(1);
  });

  it('cards update when an image is stored, replaced or deleted, and old object URLs are revoked', async () => {
    const { images, urls } = testImages();
    const { container } = show(images, <Card card={modelFromDef(def('Forest'))} />);
    await waitFor(() => expect(container.querySelector('.card-frame')).toBeTruthy());
    await store(images, 'Forest', 'Forest', 'a.jpg');
    const first = (await screen.findByAltText('Forest')).getAttribute('src')!;
    await store(images, 'Forest', 'Forest', 'b.jpg');
    await waitFor(() => expect(screen.getByAltText('Forest').getAttribute('src')).not.toBe(first));
    expect(urls.revoked).toContain(first);
    await act(() => images.store.delete('Forest'));
    await waitFor(() => expect(picture(container)).toBeNull());
    expect(container.querySelector('.card-frame')).toBeTruthy();
  });

  it('one-picture layouts use the one slot for every face', async () => {
    const { images } = testImages();
    await store(images, 'Commit // Memory', 'Commit // Memory');
    show(images, <Card card={modelFromDef(def('Commit // Memory'))} />);
    expect((await screen.findByAltText('Commit // Memory')).dataset.source).toBe('upload'); // CR 709.4: both names
  });

  it('a hidden card never shows an upload', async () => {
    const { images } = testImages();
    await store(images, 'Forest', 'Forest');
    show(images, <Card card={null} />);
    await act(async () => new Promise((r) => setTimeout(r, 5)));
    expect(screen.getByRole('img', { name: 'Hidden card' }).getAttribute('src')).toBe(sanctumSleeveUrl(null)); // the default look's card back
  });
});
