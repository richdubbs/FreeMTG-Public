/**
 * The compiled-card cache folder is keyed on the engine build (packages/net's fingerprint of the engine source, the one a bundled app is built with), so a
 * change to any compiler code (parser, lowering, render gate, card faces) gives a new folder and no cached definition of an older compiler is read.
 */
import { describe, expect, it } from 'vitest';
import { engineFingerprint, fingerprintOf } from '../src/compiled';
import { engineBuild } from '../src/engineBuild';

describe('the compiled-card cache key follows the compiler code', () => {
  it('two engine builds give two cache folders', () => {
    expect(fingerprintOf('a'.repeat(64))).not.toBe(fingerprintOf('b'.repeat(64)));
    expect(fingerprintOf('a'.repeat(64))).toBe(fingerprintOf('a'.repeat(64)));
    expect(fingerprintOf('a'.repeat(64))).toMatch(/^[0-9a-f]{12}$/);
  });

  it('this server keys its cache on its own engine build', () => {
    expect(engineBuild()).toMatch(/^[0-9a-f]{64}$/);
    expect(engineFingerprint()).toBe(fingerprintOf(engineBuild()));
  });

  it('a server that knows no engine build never shares a cache folder with another start', () => {
    expect(fingerprintOf(null)).not.toBe(fingerprintOf(null));
  });
});
