/**
 * The four looks in a game: Reality Fracture's button and chip labels are full capitals inside the game screen (small capitals drew them about two
 * thirds the height of the other looks' labels), the menus keep their small capitals; LCARS draws the player's name under the life total whole for a
 * name like "Computer". Laid out in Chromium with the app's own stylesheets; skipped where Playwright is not installed.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

type Browser = { newPage(o: object): Promise<Page>; close(): Promise<void> };
type Page = { setContent(html: string): Promise<void>; evaluate<T, A>(f: (a: A) => T, a: A): Promise<T> };

function chromium(): { launch(): Promise<Browser> } | null {
  for (const from of [__filename, `${process.env['NODE_PATH'] ?? '/'}/`, '/opt/node-tools/']) {
    try {
      return (createRequire(from)('playwright') as { chromium: { launch(): Promise<Browser> } }).chromium;
    } catch {
      // try the next place
    }
  }
  return null;
}

const browserType = chromium();
const css = ['theme/styles.css', 'board/board.css', 'prompts/prompts.css', 'game/game.css', 'theme/neon-grid.css', 'theme/lcars.css', 'theme/fracture.css', 'theme/sanctum.css']
  .map((f) => readFileSync(path.resolve(__dirname, '..', '..', 'src', f), 'utf8'))
  .join('\n');

const LOOKS = ['sanctum', 'grid', 'lcars', 'fracture'];

const page = (ui: string, body: string) => `<!doctype html><html data-ui="${ui}" data-motion="off"><head><style>${css}</style></head><body>${body}</body></html>`;

const disc = (px: number) =>
  `<div class="game-screen"><div class="game-board"><section class="player-panel" style="--disc:${px}px"><div class="avatar-disc" style="position:relative;width:${px}px;height:${px}px"><span class="stat stat-life">20</span><div class="player-id"><span class="player-name">Computer</span></div></div></section></div></div>`;

const gameScreen = `<div class="game-screen"><div class="prompt"><div class="prompt-actions"><button type="button" class="pay-no">Don't pay</button><button type="button" class="button-primary">Pay</button></div><button type="button" class="prompt-chip">Island (in hand)</button></div></div>`;

describe.skipIf(!browserType)('the four looks in a game (9-32)', () => {
  it('Reality Fracture: game buttons and chips are full capitals; the menus keep small capitals', async () => {
    const browser = await browserType!.launch();
    try {
      const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
      const read = () =>
        p.evaluate(() => {
          const s = (sel: string) => getComputedStyle(document.querySelector(sel)!);
          return {
            game: ['.pay-no', '.button-primary', '.prompt-chip'].map((sel) => ({ caps: s(sel).fontVariantCaps, transform: s(sel).textTransform })),
            menu: s('.menu-button').fontVariantCaps,
          };
        }, undefined);
      const shown: Record<string, Awaited<ReturnType<typeof read>>> = {};
      for (const ui of LOOKS) {
        await p.setContent(page(ui, `${gameScreen}<nav><button type="button" class="menu-button">Settings</button></nav>`));
        shown[ui] = await read();
      }
      for (const b of shown['fracture']!.game) {
        expect(b.caps).toBe('normal');
        expect(b.transform).toBe('uppercase');
      }
      expect(shown['fracture']!.menu).toBe('all-small-caps');
    } finally {
      await browser.close();
    }
  }, 30000);

  it('LCARS: "Computer" under the life total is not cut, on a laptop and a phone sized disc; every look fits it', async () => {
    const browser = await browserType!.launch();
    try {
      const p = await browser.newPage({ viewport: { width: 600, height: 400 } });
      for (const ui of LOOKS) {
        for (const px of [80, 56, 50]) {
          await p.setContent(page(ui, disc(px)));
          const fit = await p.evaluate(() => {
            const n = document.querySelector('.player-name') as HTMLElement;
            const r = document.createRange();
            r.selectNodeContents(n);
            return { text: r.getBoundingClientRect().width, client: (n.parentElement as HTMLElement).clientWidth, spacing: getComputedStyle(n).letterSpacing };
          }, undefined);
          // LCARS's capitals in its own face are wide: the extra spacing pushed "COMPUTER" past the disc (62 px of text in 60)
          if (ui === 'lcars') expect(['0px', 'normal']).toContain(fit.spacing);
          // a pixel to spare: the live app rounds the box down and showed "COMPUT..." at an exact fit
          if (ui === 'lcars') expect(fit.text + 1, `${ui} at ${px}px`).toBeLessThanOrEqual(fit.client);
          else expect(fit.text, `${ui} at ${px}px`).toBeLessThanOrEqual(fit.client + 1);
        }
      }
    } finally {
      await browser.close();
    }
  }, 30000);
});
