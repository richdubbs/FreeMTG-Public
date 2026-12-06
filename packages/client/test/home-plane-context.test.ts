import { describe, expect, it } from 'vitest';
import { isSoftwareRenderer, openPlaneContext } from '../src/screens/planes/renderer';

const UNMASKED_RENDERER_WEBGL = 0x9246;
function fakeGl(renderer: string | null) {
  let lost = false;
  const gl = {
    getExtension(name: string) {
      if (name === 'WEBGL_debug_renderer_info') return renderer === null ? null : { UNMASKED_RENDERER_WEBGL };
      if (name === 'WEBGL_lose_context') return { loseContext: () => { lost = true; } };
      return null;
    },
    getParameter: (p: number) => (p === UNMASKED_RENDERER_WEBGL ? renderer : null),
  };
  return { gl: gl as unknown as WebGL2RenderingContext, lost: () => lost };
}
const canvasWith = (getContext: (kind: string, attrs?: WebGLContextAttributes) => unknown) =>
  ({ getContext }) as unknown as Pick<HTMLCanvasElement, 'getContext'>;

describe('home plane scene graphics context', () => {
  it('asks for a hardware context and gives up when only software drawing is offered', () => {
    const asked: Array<[string, WebGLContextAttributes | undefined]> = [];
    const canvas = canvasWith((kind, attrs) => {
      asked.push([kind, attrs]);
      return attrs?.failIfMajorPerformanceCaveat ? null : fakeGl('GPU').gl;
    });
    expect(openPlaneContext(canvas)).toBeNull();
    expect(asked.map(([k]) => k)).toEqual(['webgl2', 'webgl']);
    expect(asked.every(([, a]) => a?.failIfMajorPerformanceCaveat === true)).toBe(true);
  });

  it('drops a context granted on a software rasterizer (SwiftShader, llvmpipe, Microsoft Basic Render Driver)', () => {
    for (const name of [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
      'llvmpipe (LLVM 15.0.7, 256 bits)',
      'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)',
    ]) {
      const f = fakeGl(name);
      expect(isSoftwareRenderer(f.gl)).toBe(true);
      expect(openPlaneContext(canvasWith(() => f.gl))).toBeNull();
      expect(f.lost()).toBe(true);
    }
  });

  it('uses the context on graphics hardware, or when the driver name is hidden', () => {
    for (const name of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Apple M2', null]) {
      const f = fakeGl(name);
      expect(openPlaneContext(canvasWith(() => f.gl))).toBe(f.gl);
      expect(f.lost()).toBe(false);
    }
  });
});
