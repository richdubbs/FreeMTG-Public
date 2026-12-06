/**
 * The page title while the player on screen has a decision and is looking elsewhere (another tab, another window): "Your move - FreeMTG by DigiDice",
 * so the browser tab and the desktop app's taskbar button show that the game waits for them. Back to the usual title as soon as the page has the focus
 * again or the decision is gone.
 */
import { useEffect } from 'react';

export const YOUR_MOVE_PREFIX = 'Your move - ';

/** The title to show: the usual one, or it with the "your move" mark while a decision of the player waits and the page is not in front of them. */
export function yourMoveTitle(base: string, mine: boolean, away: boolean): string {
  const plain = base.startsWith(YOUR_MOVE_PREFIX) ? base.slice(YOUR_MOVE_PREFIX.length) : base;
  return mine && away ? YOUR_MOVE_PREFIX + plain : plain;
}

function pageAway(): boolean {
  try {
    return document.hidden || !document.hasFocus();
  } catch {
    return false;
  }
}

/** Keep the page title in step with `mine` (a decision of the player on screen is open) and with whether the page is in front of the player. */
export function useYourMoveTitle(mine: boolean): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const update = () => {
      const next = yourMoveTitle(document.title, mine, pageAway());
      if (next !== document.title) document.title = next;
    };
    update();
    window.addEventListener('focus', update);
    window.addEventListener('blur', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.removeEventListener('focus', update);
      window.removeEventListener('blur', update);
      document.removeEventListener('visibilitychange', update);
      document.title = yourMoveTitle(document.title, false, false);
    };
  }, [mine]);
}
