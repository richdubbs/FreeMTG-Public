/**
 * Rendering a sound: what the render worker (render.worker.ts) runs and what the page keys its stored copies by. This
 * file and everything it imports (catalog.ts, the recipes, palette.ts, dsp.ts, analysis.ts) stay pure: no DOM, no Web Audio, no storage. That is what
 * lets the same code run in the worker, in Node (tests, scripts/sound/render.ts) and, as a last resort, on the page.
 * These files live in @openmtg/play (the client re-exports them at their old paths, packages/client/src/audio).
 *
 * A rendered sound is kept in the browser (pcmStore.ts) under `soundCacheKey`: its id, its variant and `recipeHash`, a hash of everything the render
 * depends on that the page can see: the catalog entry (its metadata and its recipe's code), the palette and DSP building blocks' code and constants,
 * the render rate, and `AUDIO_RENDER_VERSION`. A recipe or palette edit changes the hash by itself; a change the hash cannot see (a helper private to
 * dsp.ts or to a recipe file, analysis.ts's loudness) needs `AUDIO_RENDER_VERSION` bumped, or players keep hearing the old sound.
 */
import * as actionShared from './action/shared';
import { recipesFor, renderSound, SOUND_META, type SoundId, type SoundPack } from './catalog';
import * as dsp from './dsp';
import { hashString, type Stereo } from './dsp';
import * as palette from './palette';
import * as sanctumShared from './sanctum/shared';

/** The rate every sound is rendered at; the browser resamples to the device's rate on playback. */
export const RENDER_RATE = 48000;

/** Bump when dsp.ts (or anything else a rendered sound depends on that `recipeHash` cannot see) changes: every stored sound is then rendered again. */
export const AUDIO_RENDER_VERSION = 2;

/** What the page asks the render worker for. */
export interface RenderRequest {
  /** The page's number for this job (its answer carries it back). */
  job: number;
  id: SoundId;
  variant: number;
  pack?: SoundPack;
}

/** The worker's answer: the two channels (transferred, not copied), or why it could not. */
export type RenderReply = { job: number; ok: true; l: Float32Array; r: Float32Array } | { job: number; ok: false; message: string };

/** A sound rendered at RENDER_RATE, its two channels in buffers of their own (so both can be transferred). */
export function renderStereo(id: SoundId, variant: number, pack: SoundPack = 'original'): Stereo {
  const st = renderSound(id, RENDER_RATE, variant, pack);
  return { l: st.l, r: st.r.buffer === st.l.buffer ? st.r.slice() : st.r };
}

/** The worker's whole job, as a function (the worker calls it; tests call it without a worker). */
export function answerRender(req: RenderRequest): { reply: RenderReply; transfer: ArrayBuffer[] } {
  try {
    const st = renderStereo(req.id, req.variant, req.pack ?? 'original');
    return { reply: { job: req.job, ok: true, l: st.l, r: st.r }, transfer: [st.l.buffer as ArrayBuffer, st.r.buffer as ArrayBuffer] };
  } catch (e) {
    return { reply: { job: req.job, ok: false, message: e instanceof Error ? e.message : String(e) }, transfer: [] };
  }
}

/** A module's exports as text: functions and classes by their code, everything else as JSON, in name order. */
function moduleText(mod: Record<string, unknown>): string {
  return Object.keys(mod)
    .sort()
    .map((k) => {
      const v = mod[k];
      return `${k}=${typeof v === 'function' ? v.toString() : JSON.stringify(v)}`;
    })
    .join('\n');
}

let shared: string | null = null;
const sharedByPack = new Map<SoundPack, string>();
const hashes = new Map<string, string>();

/** The part of every recipe hash shared by all sounds: the render version and rate, and the palette and DSP building blocks. */
function sharedPart(pack: SoundPack): string {
  shared ??= `v${AUDIO_RENDER_VERSION}@${RENDER_RATE}|${hashString(moduleText(palette as unknown as Record<string, unknown>)).toString(36)}|${hashString(moduleText(dsp as unknown as Record<string, unknown>)).toString(36)}`;
  if (pack === 'original') return shared;
  let own = sharedByPack.get(pack);
  if (own === undefined) {
    const blocks = (pack === 'sanctum' ? sanctumShared : actionShared) as unknown as Record<string, unknown>;
    own = `${shared}|${hashString(moduleText(blocks)).toString(36)}|${pack}`;
    sharedByPack.set(pack, own);
  }
  return own;
}

/**
 * A stable hash of what a sound's render depends on (see the file comment): the same in every session of the same build. In a minified build the code
 * text changes with most releases, so a new release renders its sounds again once (in the worker).
 */
export function recipeHash(id: SoundId, pack: SoundPack = 'original'): string {
  const mapKey = pack === 'original' ? id : `${pack}:${id}`;
  let h = hashes.get(mapKey);
  if (h === undefined) {
    const recipe = recipesFor(pack)[id];
    const entry = `${mapKey}|${JSON.stringify(SOUND_META[id])}|${recipe ? recipe.toString() : 'placeholder'}`;
    h = `${hashString(sharedPart(pack)).toString(36)}-${hashString(entry).toString(36)}`;
    hashes.set(mapKey, h);
  }
  return h;
}

/** Where a rendered sound is kept: `${id}#${variant}#${recipeHash}` for original, or prefixed with `${pack}:` for alternate packs. */
export function soundCacheKey(id: SoundId, variant: number, pack: SoundPack = 'original'): string {
  const base = `${id}#${variant}#${recipeHash(id, pack)}`;
  return pack === 'original' ? base : `${pack}:${base}`;
}

/** Tests only: forget the hashes worked out so far (after changing a recipe or a catalog entry). */
export function forgetRecipeHashesForTests(): void {
  shared = null;
  sharedByPack.clear();
  hashes.clear();
}
