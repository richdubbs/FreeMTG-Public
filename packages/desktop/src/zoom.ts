/**
 * Page zoom keys for the app window. The window has no menu (Menu.setApplicationMenu(null)), and the zoom shortcuts of a browser come from the default
 * menu's zoom roles in Electron, so without this Ctrl and plus or minus do nothing. Ctrl (Cmd on a Mac) with + or = zooms in, with - zooms out, with 0
 * goes back to 100%, on the main keys and on the number pad, through the same steps as a browser.
 */
export const ZOOM_STEPS: readonly number[] = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];

export interface KeyInput {
  type: string;
  key: string;
  code?: string;
  control: boolean;
  meta: boolean;
  alt?: boolean;
}

/** The zoom factor a key press asks for, from the current one; null when the key is not a zoom key. */
export function zoomFor(input: KeyInput, current: number): number | null {
  if (input.type !== 'keyDown' || !(input.control || input.meta) || input.alt) return null;
  const code = input.code ?? '';
  if (input.key === '0' || code === 'Digit0' || code === 'Numpad0') return 1;
  const dir = ['+', '='].includes(input.key) || code === 'NumpadAdd' ? 1 : ['-', '_'].includes(input.key) || code === 'NumpadSubtract' ? -1 : 0;
  if (!dir) return null;
  if (dir > 0) return ZOOM_STEPS.find((s) => s > current + 0.001) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1]!;
  return [...ZOOM_STEPS].reverse().find((s) => s < current - 0.001) ?? ZOOM_STEPS[0]!;
}
