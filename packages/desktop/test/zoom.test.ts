import { describe, expect, it } from 'vitest';
import { zoomFor } from '../src/zoom';

const key = (key: string, extra: Partial<{ code: string; control: boolean; meta: boolean; alt: boolean; type: string }> = {}) => ({ type: 'keyDown', key, control: true, meta: false, ...extra });

describe('zoom keys in the app window (it has no menu, so no built-in zoom shortcuts)', () => {
  it('Ctrl and + or = zoom in a step, as a browser does', () => {
    expect(zoomFor(key('='), 1)).toBe(1.1);
    expect(zoomFor(key('+'), 1.1)).toBe(1.25);
    expect(zoomFor(key('+', { code: 'NumpadAdd' }), 1.25)).toBe(1.5);
  });
  it('Ctrl and - zoom out, Ctrl and 0 go back to 100%', () => {
    expect(zoomFor(key('-'), 1.5)).toBe(1.25);
    expect(zoomFor(key('-', { code: 'NumpadSubtract' }), 1)).toBe(0.9);
    expect(zoomFor(key('0'), 2)).toBe(1);
  });
  it('stops at the ends; Cmd works on a Mac', () => {
    expect(zoomFor(key('='), 3)).toBe(3);
    expect(zoomFor(key('-'), 0.5)).toBe(0.5);
    expect(zoomFor(key('=', { control: false, meta: true }), 1)).toBe(1.1);
  });
  it('other keys, keys without Ctrl, key releases and Ctrl+Alt are left alone', () => {
    expect(zoomFor(key('a'), 1)).toBeNull();
    expect(zoomFor(key('=', { control: false }), 1)).toBeNull();
    expect(zoomFor(key('=', { type: 'keyUp' }), 1)).toBeNull();
    expect(zoomFor(key('=', { alt: true }), 1)).toBeNull();
  });
});
