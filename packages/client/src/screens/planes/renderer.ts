/**
 * WebGL 3D renderer for the five planar scenes (compatible with both WebGL2 and WebGL1 / Windows ANGLE D3D11).
 * Uses three GLSL ES 1.00 programs: an atmospheric 3D ray-projected sky dome, a material-aware 3D mesh shader (smooth organic terrain/foliage,
 * beveled architectural sculptures, Fresnel-reflective rippling water, and flowing molten magma with height mist and sun-scatter fog),
 * and an additive 3D camera-facing particle billboard pass.
 */
import { FLOATS_PER_PARTICLE_VERT } from './creatures';
import { FLOATS_PER_VERT } from './mesh';
import { mulMat4, perspective, type Vec3 } from './types';
import { type PlaneEnvironment } from './worlds';

type GL = WebGLRenderingContext | WebGL2RenderingContext;

const SKY_VS = `
attribute vec2 aPos;
varying vec2 vNdc;
void main() {
  vNdc = aPos;
  gl_Position = vec4(aPos, 0.999, 1.0);
}
`;

const SKY_FS = `
precision highp float;
varying vec2 vNdc;
uniform vec3 uCamFwd;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTanHalfFov;
uniform float uAspect;
uniform float uTime;
uniform float uStyle;
uniform float uTransition;
uniform vec3 uSunDir;
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uNadir;
uniform vec3 uSunColor;
uniform vec3 uFogColor;

void main() {
  vec3 ray = normalize(uCamFwd + uCamRight * (vNdc.x * uTanHalfFov * uAspect) + uCamUp * (vNdc.y * uTanHalfFov));
  float y = ray.y;

  vec3 col;
  if (y >= 0.0) {
    float k1 = smoothstep(0.0, 0.26, y);
    float k2 = smoothstep(0.2, 0.82, y);
    col = mix(uHorizon, uMid, k1);
    col = mix(col, uZenith, k2);
  } else {
    float kn = smoothstep(0.0, -0.35, y);
    col = mix(uHorizon, uNadir, kn);
  }

  vec3 sunD = normalize(uSunDir);
  float cosT = max(dot(ray, sunD), 0.0);

  if (uStyle < 0.5) {
    // White: luminous golden-hour sun halo + diagonal sunlit shafts
    float halo = pow(cosT, 18.0) * 0.28 + pow(cosT, 130.0) * 0.44;
    float ring = exp(-pow((cosT - 0.99) * 130.0, 2.0)) * 0.18;
    float rays = pow(max(0.0, sin((ray.x - sunD.x) * 18.0 - (ray.y - sunD.y) * 9.0 + uTime * 0.1)), 4.0)
      * pow(cosT, 4.0) * smoothstep(-0.04, 0.48, y) * 0.12;
    col += uSunColor * (halo + ring + rays);
  } else if (uStyle < 1.5) {
    // Blue: twin pale moons + shimmering aurora curtains
    float moon1 = smoothstep(0.9974, 0.9986, cosT);
    vec3 moon2Dir = normalize(vec3(-sunD.x * 0.55 + 0.14, sunD.y * 0.56, sunD.z));
    float moon2 = smoothstep(0.9988, 0.9994, max(dot(ray, moon2Dir), 0.0));
    float glow = pow(cosT, 20.0) * 0.22;
    float auroraBand = smoothstep(0.08, 0.5, y) * (1.0 - smoothstep(0.55, 0.9, y));
    float wave = sin(ray.x * 6.5 + uTime * 0.32 + sin(ray.z * 4.0 + uTime * 0.2)) * 0.5 + 0.5;
    float curtain = pow(wave, 2.2) * auroraBand * 0.34;
    col += uSunColor * (glow + moon1 * 0.88 + moon2 * 0.62) + vec3(0.18, 0.84, 0.96) * curtain;
  } else if (uStyle < 2.5) {
    // Black: total solar eclipse with violet-silver corona
    float corona = pow(cosT, 26.0) * 0.28 + pow(cosT, 165.0) * 0.88;
    float flare = exp(-pow((cosT - 0.996) * 280.0, 2.0)) * 1.1;
    col += uSunColor * (corona + flare);
    float disc = smoothstep(0.9958, 0.9968, cosT);
    col = mix(col, vec3(0.015, 0.008, 0.03), disc);
  } else if (uStyle < 3.5) {
    // Red: smoldering caldera glow + drifting volcanic ash bands lit from below
    float glow = pow(cosT, 9.0) * 0.36;
    float cloud = sin(ray.x * 4.8 + uTime * 0.16) * cos(ray.y * 10.5 - uTime * 0.12);
    float band = smoothstep(0.02, 0.55, y) * smoothstep(-0.2, 0.8, cloud);
    col += uSunColor * (glow + band * 0.2);
  } else {
    // Green: warm forest canopy sunlight + diagonal emerald sunbeams
    float glow = pow(cosT, 12.0) * 0.34 + pow(cosT, 95.0) * 0.45;
    float shaftAngle = ray.x * 13.0 + ray.y * 6.5;
    float shafts = pow(max(0.0, sin(shaftAngle + uTime * 0.1)), 5.0) * smoothstep(-0.08, 0.55, y) * pow(cosT, 2.5) * 0.22;
    col += uSunColor * (glow + shafts);
  }

  vec2 cDist = vNdc * vec2(1.1, 0.9);
  float vignette = 1.0 - 0.16 * exp(-dot(cDist, cDist) * 2.2);
  col *= vignette;
  col = mix(col, uFogColor * 0.72, clamp(uTransition, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}
`;

const MESH_VS = `
attribute vec3 aPos;
attribute vec3 aNorm;
attribute vec3 aColor;
attribute float aEmissive;
attribute vec3 aBary;
attribute float aMat;

uniform mat4 uViewProj;

varying vec3 vWorldPos;
varying vec3 vNorm;
varying vec3 vColor;
varying float vEmissive;
varying vec3 vBary;
varying float vMat;

void main() {
  vWorldPos = aPos;
  vNorm = aNorm;
  vColor = aColor;
  vEmissive = aEmissive;
  vBary = aBary;
  vMat = aMat;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

const MESH_FS = `
precision highp float;
varying vec3 vWorldPos;
varying vec3 vNorm;
varying vec3 vColor;
varying float vEmissive;
varying vec3 vBary;
varying float vMat;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyAmbient;
uniform vec3 uGroundBounce;
uniform vec3 uUnderBounce;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uValleyMist;
uniform vec3 uEdgeTint;
uniform float uTime;
uniform float uTransition;

void main() {
  vec3 N = normalize(vNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  if (dot(N, V) < 0.0) N = -N;
  vec3 L = normalize(uSunDir);
  float dist = length(uCamPos - vWorldPos);

  vec3 lit;
  if (vMat >= 1.5 && vMat < 2.5) {
    // Reflective animated water with organic cross-wave ripples and Fresnel sky glint
    float wx = sin(vWorldPos.x * 0.85 + sin(vWorldPos.z * 0.42 - uTime * 0.75) * 1.25) * 0.032
      + cos(vWorldPos.z * 1.25 - vWorldPos.x * 0.55 + uTime * 0.95) * 0.022;
    float wz = cos(vWorldPos.z * 0.78 - cos(vWorldPos.x * 0.48 + uTime * 0.68) * 1.25) * 0.032
      + sin(vWorldPos.x * 1.05 + vWorldPos.z * 0.62 - uTime * 0.88) * 0.022;
    vec3 Nw = normalize(vec3(N.x + wx, N.y, N.z + wz));
    vec3 R = reflect(-V, Nw);
    float fresnel = pow(1.0 - max(dot(Nw, V), 0.0), 3.2);
    vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, clamp(R.y * 1.8, 0.0, 1.0));
    float sunSpec = pow(max(dot(R, L), 0.0), 64.0) * 0.85;
    float sparkle = pow(max(0.0, sin(wx * 28.0) * cos(wz * 28.0)), 4.0) * 0.1;
    float em = vEmissive * (0.88 + 0.12 * sin(uTime * 1.6 + vWorldPos.z * 0.22));
    lit = mix(vColor * (uSkyAmbient + uSunColor * 0.28 + em), skyRefl, clamp(0.16 + fresnel * 0.68, 0.0, 0.84))
      + uSunColor * (sunSpec + sparkle);
  } else if (vMat >= 2.5) {
    // Flowing molten magma with domain-warped volcanic fissures separating irregular dark basalt crust plates
    float w1 = vWorldPos.x * 0.52 + sin(vWorldPos.z * 0.21 - uTime * 0.34) * 2.1;
    float w2 = vWorldPos.z * 0.3 - uTime * 0.4 + sin(vWorldPos.x * 0.42) * 1.3;
    float vein1 = 1.0 - abs(sin(w1 + cos(w2) * 1.15));
    float vein2 = 1.0 - abs(sin(vWorldPos.x * 1.12 - vWorldPos.z * 0.46 + uTime * 0.48 + sin(w1) * 0.85));
    float crack = smoothstep(0.58, 0.96, max(pow(vein1, 2.7), pow(vein2, 3.1) * 0.85));
    float glowBed = smoothstep(-0.35, 0.9, sin(w1 * 0.65 + w2 * 0.75)) * 0.25;
    float centerCalm = mix(0.72, 1.0, smoothstep(2.0, 10.5, abs(vWorldPos.x)));
    vec3 crust = vec3(0.15, 0.038, 0.025) + vColor * glowBed * 0.45;
    vec3 magma = vColor * vEmissive * (0.88 + 0.18 * sin(uTime * 2.0 + vWorldPos.z * 0.25)) * centerCalm;
    lit = mix(crust, magma, crack);
  } else {
    float diff = max(dot(N, L), 0.0);
    vec3 H = normalize(L + V);
    float specPow = vMat > 0.5 ? 28.0 : 12.0;
    float specAmt = vMat > 0.5 ? 0.24 : 0.08;
    float spec = pow(max(dot(N, H), 0.0), specPow) * specAmt;
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * (vMat > 0.5 ? 0.32 : 0.22);

    float hemi = N.y * 0.5 + 0.5;
    vec3 amb = mix(uGroundBounce, uSkyAmbient, hemi);
    float under = max(-N.y, 0.0);

    float edge = 0.0;
    if (vMat > 0.5) {
      float edgeDist = min(vBary.x, min(vBary.y, vBary.z));
      float nearFade = clamp(1.0 - dist / 82.0, 0.0, 1.0);
      edge = (1.0 - smoothstep(0.0, 0.028, edgeDist)) * 0.11 * nearFade;
    }

    float pulse = 1.0 + 0.12 * sin(uTime * 2.2 + vWorldPos.x * 0.22 + vWorldPos.z * 0.16);
    lit = vColor * (amb + uSunColor * diff + uUnderBounce * under * 0.52)
      + uSunColor * spec
      + uEdgeTint * (rim * 0.35 + edge)
      + vColor * (vEmissive * pulse);
  }

  float distFog = 1.0 - exp(-pow(max(dist - 10.0, 0.0) * uFogDensity, 1.32));
  float mistLayer = clamp((-2.2 - vWorldPos.y) * 0.08, 0.0, 0.52) * uValleyMist * (1.0 - exp(-dist * 0.025));
  float sunScatter = pow(max(dot(normalize(vWorldPos - uCamPos), L), 0.0), 4.0);
  vec3 fogCol = mix(uFogColor, uSunColor * 0.68 + uFogColor * 0.32, sunScatter * 0.45);
  float fogAmt = clamp(distFog + mistLayer, 0.0, 0.95);

  vec3 col = mix(lit, fogCol, fogAmt);
  col = mix(col, uFogColor * 0.72, clamp(uTransition, 0.0, 1.0));
  col = col / (vec3(1.0) + col * 0.2);
  gl_FragColor = vec4(col, 1.0);
}
`;

const PARTICLE_VS = `
attribute vec3 aPos;
attribute vec2 aUv;
attribute vec3 aColor;
attribute float aAlpha;

uniform mat4 uViewProj;

varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vUv = aUv;
  vColor = aColor;
  vAlpha = aAlpha;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

const PARTICLE_FS = `
precision highp float;
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
uniform float uTransition;

void main() {
  float d = length(vUv);
  if (d > 1.0) discard;
  float glow = exp(-d * d * 4.0);
  float a = vAlpha * glow * (1.0 - clamp(uTransition, 0.0, 1.0));
  gl_FragColor = vec4(vColor, a);
}
`;

function compileShader(gl: GL, type: number, src: string): WebGLShader {
  const s = gl.createShader(type);
  if (!s) throw new Error('Unable to create shader');
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s) ?? 'shader compile error';
    gl.deleteShader(s);
    throw new Error(info);
  }
  return s;
}

function linkProgram(gl: GL, vsSrc: string, fsSrc: string): { program: WebGLProgram; shaders: [WebGLShader, WebGLShader] } {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    throw new Error('Unable to create program');
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program) ?? 'program link error';
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    throw new Error(info);
  }
  return { program, shaders: [vs, fs] };
}

export interface PlaneFrameParams {
  width: number;
  height: number;
  fovYRad: number;
  eye: Vec3;
  view: Float32Array;
  camFwd: Vec3;
  camRight: Vec3;
  camUp: Vec3;
  env: PlaneEnvironment;
  time: number;
  transition: number;
  dynamicMeshData: Float32Array;
  dynamicVertexCount: number;
  particleData: Float32Array;
  particleVertexCount: number;
}

export interface PlaneRenderer {
  uploadStatic(data: Float32Array, vertexCount: number): void;
  render(frame: PlaneFrameParams): void;
  dispose(): void;
}

/**
 * Opens the WebGL context for the plane scene. `failIfMajorPerformanceCaveat` refuses a software-only context (no usable graphics hardware,
 * e.g. remote desktop, a virtual machine or a blocked driver): drawing the full-screen animated scene in software takes every core and stalls
 * the whole page for tens of seconds, so the screen keeps its plain background instead.
 */
export function openPlaneContext(canvas: Pick<HTMLCanvasElement, 'getContext'>): GL | null {
  const attrs: WebGLContextAttributes = {
    alpha: false,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: true,
  };
  try {
    const gl = (canvas.getContext('webgl2', attrs) as GL | null) ?? (canvas.getContext('webgl', attrs) as GL | null);
    if (gl && isSoftwareRenderer(gl)) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return null;
    }
    return gl;
  } catch {
    return null;
  }
}

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render driver/i;

/** True when the context is drawn by a known software rasterizer (some browsers grant one despite `failIfMajorPerformanceCaveat`). */
export function isSoftwareRenderer(gl: Pick<WebGLRenderingContext, 'getExtension' | 'getParameter'>): boolean {
  try {
    const info = gl.getExtension('WEBGL_debug_renderer_info') as WEBGL_debug_renderer_info | null;
    const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null;
    return typeof name === 'string' && SOFTWARE_RENDERER.test(name);
  } catch {
    return false;
  }
}

export function createPlaneRenderer(canvas: HTMLCanvasElement): PlaneRenderer | null {
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return null;
  const gl = openPlaneContext(canvas);
  if (!gl) return null;

  let skyLink: ReturnType<typeof linkProgram>;
  let meshLink: ReturnType<typeof linkProgram>;
  let partLink: ReturnType<typeof linkProgram>;
  try {
    skyLink = linkProgram(gl, SKY_VS, SKY_FS);
    meshLink = linkProgram(gl, MESH_VS, MESH_FS);
    partLink = linkProgram(gl, PARTICLE_VS, PARTICLE_FS);
  } catch {
    return null;
  }

  const skyVbo = gl.createBuffer();
  const staticVbo = gl.createBuffer();
  const dynamicVbo = gl.createBuffer();
  const partVbo = gl.createBuffer();
  if (!skyVbo || !staticVbo || !dynamicVbo || !partVbo) return null;

  gl.bindBuffer(gl.ARRAY_BUFFER, skyVbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);

  const skyLoc = {
    aPos: gl.getAttribLocation(skyLink.program, 'aPos'),
    uCamFwd: gl.getUniformLocation(skyLink.program, 'uCamFwd'),
    uCamRight: gl.getUniformLocation(skyLink.program, 'uCamRight'),
    uCamUp: gl.getUniformLocation(skyLink.program, 'uCamUp'),
    uTanHalfFov: gl.getUniformLocation(skyLink.program, 'uTanHalfFov'),
    uAspect: gl.getUniformLocation(skyLink.program, 'uAspect'),
    uTime: gl.getUniformLocation(skyLink.program, 'uTime'),
    uStyle: gl.getUniformLocation(skyLink.program, 'uStyle'),
    uTransition: gl.getUniformLocation(skyLink.program, 'uTransition'),
    uSunDir: gl.getUniformLocation(skyLink.program, 'uSunDir'),
    uZenith: gl.getUniformLocation(skyLink.program, 'uZenith'),
    uMid: gl.getUniformLocation(skyLink.program, 'uMid'),
    uHorizon: gl.getUniformLocation(skyLink.program, 'uHorizon'),
    uNadir: gl.getUniformLocation(skyLink.program, 'uNadir'),
    uSunColor: gl.getUniformLocation(skyLink.program, 'uSunColor'),
    uFogColor: gl.getUniformLocation(skyLink.program, 'uFogColor'),
  };

  const meshLoc = {
    aPos: gl.getAttribLocation(meshLink.program, 'aPos'),
    aNorm: gl.getAttribLocation(meshLink.program, 'aNorm'),
    aColor: gl.getAttribLocation(meshLink.program, 'aColor'),
    aEmissive: gl.getAttribLocation(meshLink.program, 'aEmissive'),
    aBary: gl.getAttribLocation(meshLink.program, 'aBary'),
    aMat: gl.getAttribLocation(meshLink.program, 'aMat'),
    uViewProj: gl.getUniformLocation(meshLink.program, 'uViewProj'),
    uCamPos: gl.getUniformLocation(meshLink.program, 'uCamPos'),
    uSunDir: gl.getUniformLocation(meshLink.program, 'uSunDir'),
    uSunColor: gl.getUniformLocation(meshLink.program, 'uSunColor'),
    uSkyAmbient: gl.getUniformLocation(meshLink.program, 'uSkyAmbient'),
    uGroundBounce: gl.getUniformLocation(meshLink.program, 'uGroundBounce'),
    uUnderBounce: gl.getUniformLocation(meshLink.program, 'uUnderBounce'),
    uSkyZenith: gl.getUniformLocation(meshLink.program, 'uSkyZenith'),
    uSkyHorizon: gl.getUniformLocation(meshLink.program, 'uSkyHorizon'),
    uFogColor: gl.getUniformLocation(meshLink.program, 'uFogColor'),
    uFogDensity: gl.getUniformLocation(meshLink.program, 'uFogDensity'),
    uValleyMist: gl.getUniformLocation(meshLink.program, 'uValleyMist'),
    uEdgeTint: gl.getUniformLocation(meshLink.program, 'uEdgeTint'),
    uTime: gl.getUniformLocation(meshLink.program, 'uTime'),
    uTransition: gl.getUniformLocation(meshLink.program, 'uTransition'),
  };

  const partLoc = {
    aPos: gl.getAttribLocation(partLink.program, 'aPos'),
    aUv: gl.getAttribLocation(partLink.program, 'aUv'),
    aColor: gl.getAttribLocation(partLink.program, 'aColor'),
    aAlpha: gl.getAttribLocation(partLink.program, 'aAlpha'),
    uViewProj: gl.getUniformLocation(partLink.program, 'uViewProj'),
    uTransition: gl.getUniformLocation(partLink.program, 'uTransition'),
  };

  let staticCount = 0;

  const bindMeshAttribs = (vbo: WebGLBuffer) => {
    const stride = FLOATS_PER_VERT * 4;
    gl!.bindBuffer(gl!.ARRAY_BUFFER, vbo);
    gl!.enableVertexAttribArray(meshLoc.aPos);
    gl!.vertexAttribPointer(meshLoc.aPos, 3, gl!.FLOAT, false, stride, 0);
    gl!.enableVertexAttribArray(meshLoc.aNorm);
    gl!.vertexAttribPointer(meshLoc.aNorm, 3, gl!.FLOAT, false, stride, 12);
    gl!.enableVertexAttribArray(meshLoc.aColor);
    gl!.vertexAttribPointer(meshLoc.aColor, 3, gl!.FLOAT, false, stride, 24);
    gl!.enableVertexAttribArray(meshLoc.aEmissive);
    gl!.vertexAttribPointer(meshLoc.aEmissive, 1, gl!.FLOAT, false, stride, 36);
    gl!.enableVertexAttribArray(meshLoc.aBary);
    gl!.vertexAttribPointer(meshLoc.aBary, 3, gl!.FLOAT, false, stride, 40);
    gl!.enableVertexAttribArray(meshLoc.aMat);
    gl!.vertexAttribPointer(meshLoc.aMat, 1, gl!.FLOAT, false, stride, 52);
  };

  const unbindMeshAttribs = () => {
    gl!.disableVertexAttribArray(meshLoc.aPos);
    gl!.disableVertexAttribArray(meshLoc.aNorm);
    gl!.disableVertexAttribArray(meshLoc.aColor);
    gl!.disableVertexAttribArray(meshLoc.aEmissive);
    gl!.disableVertexAttribArray(meshLoc.aBary);
    gl!.disableVertexAttribArray(meshLoc.aMat);
  };

  return {
    uploadStatic(data, vertexCount) {
      staticCount = vertexCount;
      gl!.bindBuffer(gl!.ARRAY_BUFFER, staticVbo);
      gl!.bufferData(gl!.ARRAY_BUFFER, data, gl!.STATIC_DRAW);
    },

    render(f) {
      const ctx = gl!;
      const aspect = Math.max(0.2, f.width / Math.max(1, f.height));
      const proj = perspective(f.fovYRad, aspect, 0.6, 260);
      const viewProj = mulMat4(proj, f.view);

      ctx.viewport(0, 0, f.width, f.height);
      ctx.disable(ctx.CULL_FACE);
      ctx.disable(ctx.BLEND);
      ctx.clearDepth(1.0);
      ctx.clear(ctx.DEPTH_BUFFER_BIT);

      // Pass 1: Atmospheric 3D ray-projected sky dome
      ctx.disable(ctx.DEPTH_TEST);
      ctx.depthMask(false);
      ctx.useProgram(skyLink.program);
      ctx.bindBuffer(ctx.ARRAY_BUFFER, skyVbo);
      ctx.enableVertexAttribArray(skyLoc.aPos);
      ctx.vertexAttribPointer(skyLoc.aPos, 2, ctx.FLOAT, false, 8, 0);
      ctx.uniform3fv(skyLoc.uCamFwd, f.camFwd);
      ctx.uniform3fv(skyLoc.uCamRight, f.camRight);
      ctx.uniform3fv(skyLoc.uCamUp, f.camUp);
      ctx.uniform1f(skyLoc.uTanHalfFov, Math.tan(f.fovYRad * 0.5));
      ctx.uniform1f(skyLoc.uAspect, aspect);
      ctx.uniform1f(skyLoc.uTime, f.time);
      ctx.uniform1f(skyLoc.uStyle, f.env.celestialStyle);
      ctx.uniform1f(skyLoc.uTransition, f.transition);
      ctx.uniform3fv(skyLoc.uSunDir, f.env.sunDir);
      ctx.uniform3fv(skyLoc.uZenith, f.env.skyZenith);
      ctx.uniform3fv(skyLoc.uMid, f.env.skyMid);
      ctx.uniform3fv(skyLoc.uHorizon, f.env.skyHorizon);
      ctx.uniform3fv(skyLoc.uNadir, f.env.skyNadir);
      ctx.uniform3fv(skyLoc.uSunColor, f.env.sunColor);
      ctx.uniform3fv(skyLoc.uFogColor, f.env.fogColor);
      ctx.drawArrays(ctx.TRIANGLES, 0, 6);
      ctx.disableVertexAttribArray(skyLoc.aPos);

      // Pass 2: Static terrain & monuments + dynamic objects & articulated 3D creatures
      ctx.enable(ctx.DEPTH_TEST);
      ctx.depthMask(true);
      ctx.useProgram(meshLink.program);
      ctx.uniformMatrix4fv(meshLoc.uViewProj, false, viewProj);
      ctx.uniform3fv(meshLoc.uCamPos, f.eye);
      ctx.uniform3fv(meshLoc.uSunDir, f.env.sunDir);
      ctx.uniform3fv(meshLoc.uSunColor, f.env.sunColor);
      ctx.uniform3fv(meshLoc.uSkyAmbient, f.env.skyAmbient);
      ctx.uniform3fv(meshLoc.uGroundBounce, f.env.groundBounce);
      ctx.uniform3fv(meshLoc.uUnderBounce, f.env.underBounce);
      ctx.uniform3fv(meshLoc.uSkyZenith, f.env.skyZenith);
      ctx.uniform3fv(meshLoc.uSkyHorizon, f.env.skyHorizon);
      ctx.uniform3fv(meshLoc.uFogColor, f.env.fogColor);
      ctx.uniform1f(meshLoc.uFogDensity, f.env.fogDensity);
      ctx.uniform1f(meshLoc.uValleyMist, f.env.valleyMist);
      ctx.uniform3fv(meshLoc.uEdgeTint, f.env.edgeTint);
      ctx.uniform1f(meshLoc.uTime, f.time);
      ctx.uniform1f(meshLoc.uTransition, f.transition);

      if (staticCount > 0) {
        bindMeshAttribs(staticVbo);
        ctx.drawArrays(ctx.TRIANGLES, 0, staticCount);
      }
      if (f.dynamicVertexCount > 0) {
        ctx.bindBuffer(ctx.ARRAY_BUFFER, dynamicVbo);
        ctx.bufferData(ctx.ARRAY_BUFFER, f.dynamicMeshData, ctx.DYNAMIC_DRAW);
        bindMeshAttribs(dynamicVbo);
        ctx.drawArrays(ctx.TRIANGLES, 0, f.dynamicVertexCount);
      }
      unbindMeshAttribs();

      // Pass 3: Additive 3D particle billboards
      if (f.particleVertexCount > 0) {
        const pStride = FLOATS_PER_PARTICLE_VERT * 4;
        ctx.depthMask(false);
        ctx.enable(ctx.BLEND);
        ctx.blendFunc(ctx.SRC_ALPHA, ctx.ONE);
        ctx.useProgram(partLink.program);
        ctx.uniformMatrix4fv(partLoc.uViewProj, false, viewProj);
        ctx.uniform1f(partLoc.uTransition, f.transition);
        ctx.bindBuffer(ctx.ARRAY_BUFFER, partVbo);
        ctx.bufferData(ctx.ARRAY_BUFFER, f.particleData, ctx.DYNAMIC_DRAW);
        ctx.enableVertexAttribArray(partLoc.aPos);
        ctx.vertexAttribPointer(partLoc.aPos, 3, ctx.FLOAT, false, pStride, 0);
        ctx.enableVertexAttribArray(partLoc.aUv);
        ctx.vertexAttribPointer(partLoc.aUv, 2, ctx.FLOAT, false, pStride, 12);
        ctx.enableVertexAttribArray(partLoc.aColor);
        ctx.vertexAttribPointer(partLoc.aColor, 3, ctx.FLOAT, false, pStride, 20);
        ctx.enableVertexAttribArray(partLoc.aAlpha);
        ctx.vertexAttribPointer(partLoc.aAlpha, 1, ctx.FLOAT, false, pStride, 32);
        ctx.drawArrays(ctx.TRIANGLES, 0, f.particleVertexCount);
        ctx.disableVertexAttribArray(partLoc.aPos);
        ctx.disableVertexAttribArray(partLoc.aUv);
        ctx.disableVertexAttribArray(partLoc.aColor);
        ctx.disableVertexAttribArray(partLoc.aAlpha);
        ctx.disable(ctx.BLEND);
        ctx.depthMask(true);
      }
    },

    dispose() {
      const ctx = gl!;
      ctx.deleteBuffer(skyVbo);
      ctx.deleteBuffer(staticVbo);
      ctx.deleteBuffer(dynamicVbo);
      ctx.deleteBuffer(partVbo);
      for (const link of [skyLink, meshLink, partLink]) {
        ctx.deleteProgram(link.program);
        ctx.deleteShader(link.shaders[0]);
        ctx.deleteShader(link.shaders[1]);
      }
    },
  };
}
