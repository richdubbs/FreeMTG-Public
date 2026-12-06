/**
 * Which app this page runs in: the desktop app (its window is an Electron browser, whose user agent names Electron) or a plain browser.
 */
export type AppPlatform = 'desktop' | 'browser';

export function appPlatform(userAgent: string = typeof navigator !== 'undefined' ? navigator.userAgent ?? '' : ''): AppPlatform {
  return /\bElectron\//.test(userAgent) ? 'desktop' : 'browser';
}

export const PLATFORM_LABEL: Record<AppPlatform, string> = { desktop: 'desktop app', browser: 'browser' };
