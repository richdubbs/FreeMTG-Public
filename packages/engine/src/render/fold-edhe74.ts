/**
 * edh-e-74 render folds: shapes only this round's templates build (parser/templates/zz-cloud/edh-e-74.json). Each returns null for any other shape, so the general renderers
 * then say it or refuse. No value is imported from render/fold.ts (it imports this file).
 */
import type { EffectStep, ObjectFilter } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const READ = { q: 'chosenNumber', link: 'randomNumberX' };
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** `v` with every quantity that reads the random number replaced by the announced-style X (so the general renderers say "X"), and whether there was one. */
function withX(v: unknown): { out: unknown; hit: boolean } {
  if (Array.isArray(v)) {
    let hit = false;
    const out = v.map((x) => { const r = withX(x); hit = hit || r.hit; return r.out; });
    return { out, hit };
  }
  if (v !== null && typeof v === 'object') {
    if (same(v, READ)) return { out: { q: 'X' }, hit: true };
    let hit = false;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) { const r = withX(x); hit = hit || r.hit; out[k] = r.out; }
    return { out, hit };
  }
  return { out: v, hit: false };
}

/**
 * edh-e-74 (CR 107.3, 608.2h, 608.2d; Murgish Cemetery, Saji's Torrent, eff.edhe74.effects.whereX.randomNumber): "<Instruction with X>, where X is a number from A to B chosen at
 * random." The number is chosen once, by the game's random generator as the instruction resolves (a chooseValue step with `random`, kept under the link `randomNumberX`), and the
 * one instruction after it reads it wherever Oracle says X. Only that exact shape: a whole-number range written with literal bounds, the instruction directly after.
 */
function randomNumberWhereX(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [ch, next] = [list[i], list[i + 1]];
  if (ch?.op !== 'chooseValue' || next === undefined || ch.what !== 'number' || ch.random !== true || ch.link !== 'randomNumberX' || ch.as !== 'randomNumberX') return null;
  if (!same(ch.who, { ref: 'you' }) || typeof ch.min !== 'number' || typeof ch.max !== 'number' || !Number.isInteger(ch.min) || !Number.isInteger(ch.max) || ch.min > ch.max) return null;
  if (Object.keys(ch).some((k) => !['op', 'who', 'what', 'min', 'max', 'random', 'as', 'link'].includes(k))) return null;
  // "Tap X creatures, where X is ...": the creatures are chosen as the instruction resolves (any controller, no target), then tapped (CR 701.26a, 608.2d)
  const [pick, tap] = [list[i + 1], list[i + 2]];
  if (pick?.op === 'chooseObjects' && tap?.op === 'tap' && pick.from.ref === 'each' && same(pick.who, { ref: 'you' }) && pick.min !== undefined && same(pick.min, READ) && same(pick.max, READ) && pick.as !== undefined
    && same(tap, { op: 'tap', what: { ref: 'bound', name: pick.as } }) && Object.keys(pick).every((k) => ['op', 'who', 'from', 'min', 'max', 'as'].includes(k))) {
    const what = K.np({ ...(pick.from.filter ?? {}) } as ObjectFilter, st, { det: 'none', plural: true });
    return { clauses: [plain(`tap x ${what}, where x is a number from ${ch.min} to ${ch.max} chosen at random`, { standalone: true })], consumed: 3 };
  }
  const { out, hit } = withX(next);
  if (!hit) return null;
  const body = K.steps([out as EffectStep], st).replace(/\.$/, '');
  if (body === '' || /[.!?]\s/.test(body) || / where x is /.test(body)) return null;
  return { clauses: [plain(`${body}, where x is a number from ${ch.min} to ${ch.max} chosen at random`, { standalone: true })], consumed: 2 };
}

export function foldEdhE74(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return randomNumberWhereX(list, i, st);
}
