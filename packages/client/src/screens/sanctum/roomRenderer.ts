/**
 * Draws the Sanctum's round room with WebGL 2: first its reflection in the polished floor, then the room, the portals and the camera-facing lights
 * into a high-range picture, which is bloomed and folded down to the screen. Returns null where WebGL 2 or high-range pictures are missing (the still
 * picture behind the canvas then stays).
 */
import type { SanctumCycleState } from '../planes/convergenceRenderer';
import { cameraAt, type CameraFrame } from './roomCamera';
import type { RoomData } from './roomData';
import { COMPOSE_FS, DOWN_FS, PORTAL_SHADERS, PORTAL_VS, ROOM_FS, ROOM_VS, SCREEN_VS, SPRITE_FS, SPRITE_VS, UP_FS, VOLUME_FS } from './roomShaders';
import { buildSprites, seeded, SPRITE_FLOATS } from './roomSprites';

const BLOOM_LEVELS = 5;
const EXPOSURE = 0.95;
/** The light in the air is soft, so it is drawn a quarter as wide and as high as the picture. */
const AIR_SHRINK = 4;
/** The side of the square of random values the room's noise is read from. */
const NOISE_SIZE = 256;

export interface RoomFrame {
  width: number;
  height: number;
  time: number;
  /** Radians the camera has travelled round the room. */
  turn: number;
  cycle: SanctumCycleState;
  /** How strongly each color of magic is favoured (the chosen plane). */
  focus: readonly number[];
}

export interface RoomRenderer {
  render(frame: RoomFrame): void;
  dispose(): void;
}

interface Target {
  frame: WebGLFramebuffer;
  texture: WebGLTexture;
  width: number;
  height: number;
}

interface Program {
  program: WebGLProgram;
  at: (name: string) => WebGLUniformLocation | null;
}

/**
 * Builds the room's renderer. The graphics driver may take some seconds over the room's shaders: they are compiled while the page keeps running
 * (KHR_parallel_shader_compile), and `wanted` is asked now and then whether the room is still needed.
 */
export async function createRoomRenderer(canvas: HTMLCanvasElement, room: RoomData, wanted: () => boolean = () => true): Promise<RoomRenderer | null> {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  const { head } = room;
  const shaders: WebGLShader[] = [];
  const programs: WebGLProgram[] = [];

  const compile = (type: number, source: string): WebGLShader => {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('no shader');
    shaders.push(shader);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };

  const link = (vs: string, fs: string): Program => {
    const program = gl.createProgram();
    if (!program) throw new Error('no program');
    programs.push(program);
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(program);
    const found = new Map<string, WebGLUniformLocation | null>();
    return {
      program,
      at: (name) => {
        let where = found.get(name);
        if (where === undefined) {
          where = gl.getUniformLocation(program, name);
          found.set(name, where);
        }
        return where;
      },
    };
  };

  let roomProgram: Program;
  let portalPrograms: Program[];
  let spriteProgram: Program;
  let volumeProgram: Program;
  let downProgram: Program;
  let upProgram: Program;
  let composeProgram: Program;
  try {
    roomProgram = link(ROOM_VS, ROOM_FS);
    portalPrograms = PORTAL_SHADERS.map((fs) => link(PORTAL_VS, fs));
    spriteProgram = link(SPRITE_VS, SPRITE_FS);
    volumeProgram = link(SCREEN_VS, VOLUME_FS);
    downProgram = link(SCREEN_VS, DOWN_FS);
    upProgram = link(SCREEN_VS, UP_FS);
    composeProgram = link(SCREEN_VS, COMPOSE_FS);
  } catch (e) {
    console.warn('[sanctum] the room could not be drawn', e);
    return null;
  }

  const parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
  while (parallel && !gl.isContextLost() && !programs.every((p) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    if (!wanted()) break;
  }
  const failed = programs.find((p) => wanted() && !gl.getProgramParameter(p, gl.LINK_STATUS));
  if (failed || !wanted() || gl.isContextLost()) {
    if (failed) console.warn('[sanctum] the room could not be drawn', gl.getProgramInfoLog(failed), shaders.map((s) => gl.getShaderInfoLog(s)).join(''));
    for (const shader of shaders) gl.deleteShader(shader);
    for (const program of programs) gl.deleteProgram(program);
    return null;
  }

  // ---- the room's triangles
  const roomArrays = gl.createVertexArray();
  const vertexBuffer = gl.createBuffer();
  const indexBuffer = gl.createBuffer();
  gl.bindVertexArray(roomArrays);
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, room.vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, room.indices, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.SHORT, false, 16, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_SHORT, 16, 6);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.BYTE, true, 16, 8);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 16, 12);
  // The spare byte beside the normal: how a piece moves, and its place in a row of pieces.
  gl.enableVertexAttribArray(4);
  gl.vertexAttribIPointer(4, 1, gl.UNSIGNED_BYTE, 16, 11);

  // ---- the camera-facing lights
  const sprites = buildSprites(head);
  const spriteCount = sprites.length / SPRITE_FLOATS;
  const spriteArrays = gl.createVertexArray();
  const spriteBuffer = gl.createBuffer();
  gl.bindVertexArray(spriteArrays);
  gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, sprites, gl.STATIC_DRAW);
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, SPRITE_FLOATS * 4, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  const emptyArrays = gl.createVertexArray();
  gl.bindVertexArray(null);

  // ---- the materials, three texels each
  const table = new Float32Array(head.materials.length * 12);
  head.materials.forEach((m, i) => {
    table.set([...m.color, m.kind, ...m.emit, m.rough, m.metal, m.sector, 0, 0], i * 12);
  });
  const materials = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, materials);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 3, head.materials.length, 0, gl.RGBA, gl.FLOAT, table);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  const random = seeded(52);
  const noise = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, noise);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, NOISE_SIZE, NOISE_SIZE, 0, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from({ length: NOISE_SIZE * NOISE_SIZE }, () => random() * 256));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const lamps = new Float32Array(40);
  [...head.braziers.map(([x, y, z]) => [x, y, z + 0.6, 1]), ...head.lanterns.map(([x, y, z]) => [x, y, z, 0.45])].slice(0, 10).forEach((l, i) => lamps.set(l, i * 4));

  // ---- the pictures drawn into on the way
  const target = (width: number, height: number, mips: boolean): Target => {
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const levels = mips ? Math.floor(Math.log2(Math.max(width, height))) + 1 : 1;
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA16F, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const frame = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { frame, texture, width, height };
  };

  let size = '';
  let sceneTarget: Target | null = null;
  let mirrorTarget: Target | null = null;
  let airTarget: Target | null = null;
  let bloom: Target[] = [];
  let smooth: { frame: WebGLFramebuffer; color: WebGLRenderbuffer; depth: WebGLRenderbuffer } | null = null;
  let mirrorDepth: WebGLRenderbuffer | null = null;
  let sceneDepth: WebGLTexture | null = null;

  const dropTargets = () => {
    for (const t of [sceneTarget, mirrorTarget, airTarget, ...bloom]) {
      if (!t) continue;
      gl.deleteFramebuffer(t.frame);
      gl.deleteTexture(t.texture);
    }
    if (smooth) {
      gl.deleteFramebuffer(smooth.frame);
      gl.deleteRenderbuffer(smooth.color);
      gl.deleteRenderbuffer(smooth.depth);
    }
    if (mirrorDepth) gl.deleteRenderbuffer(mirrorDepth);
    if (sceneDepth) gl.deleteTexture(sceneDepth);
    sceneTarget = mirrorTarget = airTarget = smooth = mirrorDepth = sceneDepth = null;
    bloom = [];
  };

  const fitTargets = (width: number, height: number) => {
    if (size === `${width}x${height}`) return;
    size = `${width}x${height}`;
    dropTargets();
    sceneTarget = target(width, height, false);
    // The picture keeps its depths too, so that the light in the air stops at whatever stands in its way.
    sceneDepth = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, sceneDepth);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sceneDepth, 0);
    airTarget = target(Math.max(1, Math.round(width / AIR_SHRINK)), Math.max(1, Math.round(height / AIR_SHRINK)), false);
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    const frame = gl.createFramebuffer()!;
    const color = gl.createRenderbuffer()!;
    const depth = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, width, height);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, width, height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    smooth = { frame, color, depth };
    const mw = Math.max(1, width >> 1);
    const mh = Math.max(1, height >> 1);
    mirrorTarget = target(mw, mh, true);
    mirrorDepth = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, mirrorDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, mw, mh);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirrorDepth);
    for (let i = 1; i <= BLOOM_LEVELS; i++) bloom.push(target(Math.max(1, width >> i), Math.max(1, height >> i), false));
  };

  const shared = (p: Program, camera: CameraFrame, f: RoomFrame, mirror: number) => {
    gl.useProgram(p.program);
    gl.uniform3fv(p.at('uEye'), camera.eye);
    gl.uniform3fv(p.at('uRight'), camera.right);
    gl.uniform3fv(p.at('uForward'), camera.forward);
    gl.uniform2fv(p.at('uTan'), camera.tan);
    gl.uniform1f(p.at('uShift'), camera.shift);
    gl.uniform1f(p.at('uMirror'), mirror);
    gl.uniform1f(p.at('uTime'), f.time);
    const sides = f.cycle.sides;
    gl.uniform1fv(p.at('uEnergy[0]'), sides.map((s) => s.energy));
    gl.uniform1fv(p.at('uSurge[0]'), sides.map((s) => s.surge));
    gl.uniform1fv(p.at('uPortal[0]'), sides.map((s) => s.portal));
    gl.uniform1fv(p.at('uReach[0]'), sides.map((s) => s.reach));
    gl.uniform1fv(p.at('uFocus[0]'), [0, 1, 2, 3, 4].map((i) => f.focus[i] ?? 1));
  };

  const drawWorld = (camera: CameraFrame, f: RoomFrame, mirror: number, viewport: [number, number]) => {
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    shared(roomProgram, camera, f, mirror);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, materials);
    gl.uniform1i(roomProgram.at('uMaterials'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, mirror > 0 ? mirrorTarget!.texture : null);
    gl.uniform1i(roomProgram.at('uReflection'), 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, noise);
    gl.uniform1i(roomProgram.at('uNoise'), 2);
    gl.uniform2f(roomProgram.at('uViewport'), viewport[0], viewport[1]);
    gl.uniform1f(roomProgram.at('uUnit'), head.unit);
    gl.uniform1f(roomProgram.at('uGate'), head.portal.radius);
    gl.uniform4fv(roomProgram.at('uLamps[0]'), lamps);
    gl.bindVertexArray(roomArrays);
    gl.drawElements(gl.TRIANGLES, room.indices.length, gl.UNSIGNED_INT, 0);

    // The portals and the lights glow over the room, hidden wherever a pillar stands in front of them.
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const gate = [head.portal.radius, head.portal.half, head.portal.base, head.portal.apex] as const;
    portalPrograms.forEach((program, k) => {
      const side = f.cycle.sides[k]!;
      if (side.portal < 0.008 && side.surge < 0.01) return;
      shared(program, camera, f, mirror);
      gl.uniform4f(program.at('uGateShape'), ...gate);
      gl.uniform1f(program.at('uSpring'), head.portal.spring);
      gl.uniform1i(program.at('uBay'), k);
      gl.bindVertexArray(emptyArrays);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
    gl.blendFunc(gl.ONE, gl.ONE);
    shared(spriteProgram, camera, f, mirror);
    gl.uniform4f(spriteProgram.at('uGateShape'), ...gate);
    gl.bindVertexArray(spriteArrays);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, spriteCount);
    gl.depthMask(true);
  };

  const pass = (p: Program, source: WebGLTexture, to: Target | null, width: number, height: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.frame : null);
    gl.viewport(0, 0, width, height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, source);
    gl.useProgram(p.program);
    gl.bindVertexArray(emptyArrays);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    render(f) {
      const width = Math.max(1, f.width);
      const height = Math.max(1, f.height);
      fitTargets(width, height);
      const camera = cameraAt(head.camera, f.turn, width, height);
      const mirror = mirrorTarget!;

      gl.bindFramebuffer(gl.FRAMEBUFFER, mirror.frame);
      gl.viewport(0, 0, mirror.width, mirror.height);
      gl.clearColor(0, 0, 0, 1);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawWorld(camera, f, -1, [mirror.width, mirror.height]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, mirror.texture);
      gl.generateMipmap(gl.TEXTURE_2D);

      gl.bindFramebuffer(gl.FRAMEBUFFER, smooth!.frame);
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawWorld(camera, f, 1, [width, height]);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, smooth!.frame);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sceneTarget!.frame);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);

      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);

      const air = airTarget!;
      shared(volumeProgram, camera, f, 1);
      gl.uniform1i(volumeProgram.at('uDepth'), 0);
      gl.uniform1f(volumeProgram.at('uGate'), head.portal.radius);
      gl.uniform4fv(volumeProgram.at('uLamps[0]'), lamps);
      pass(volumeProgram, sceneDepth!, air, air.width, air.height);

      let source = sceneTarget!;
      bloom.forEach((level, i) => {
        gl.useProgram(downProgram.program);
        gl.uniform1i(downProgram.at('uSource'), 0);
        gl.uniform2f(downProgram.at('uTexel'), 1 / source.width, 1 / source.height);
        gl.uniform1f(downProgram.at('uThreshold'), i === 0 ? 0.85 : 0);
        pass(downProgram, source.texture, level, level.width, level.height);
        source = level;
      });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = bloom.length - 1; i > 0; i--) {
        const from = bloom[i]!;
        const to = bloom[i - 1]!;
        gl.useProgram(upProgram.program);
        gl.uniform1i(upProgram.at('uSource'), 0);
        gl.uniform2f(upProgram.at('uTexel'), 1 / from.width, 1 / from.height);
        pass(upProgram, from.texture, to, to.width, to.height);
      }
      gl.disable(gl.BLEND);

      gl.useProgram(composeProgram.program);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, bloom[0]!.texture);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, air.texture);
      gl.uniform1i(composeProgram.at('uScene'), 0);
      gl.uniform1i(composeProgram.at('uBloom'), 1);
      gl.uniform1i(composeProgram.at('uAir'), 2);
      gl.uniform2f(composeProgram.at('uAirTexel'), 1 / air.width, 1 / air.height);
      gl.uniform1f(composeProgram.at('uExposure'), EXPOSURE);
      pass(composeProgram, sceneTarget!.texture, null, width, height);
    },
    dispose() {
      dropTargets();
      gl.deleteTexture(materials);
      gl.deleteTexture(noise);
      for (const buffer of [vertexBuffer, indexBuffer, spriteBuffer]) gl.deleteBuffer(buffer);
      for (const arrays of [roomArrays, spriteArrays, emptyArrays]) gl.deleteVertexArray(arrays);
      for (const shader of shaders) gl.deleteShader(shader);
      for (const program of programs) gl.deleteProgram(program);
    },
  };
}
