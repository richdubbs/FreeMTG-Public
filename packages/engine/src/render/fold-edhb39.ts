/**
 * Commander round edh-b-39: the folds of the steps its templates build (render/fold.ts#foldAt tries `foldEdhB39` after the other slices' own folds). A fold applies only when every
 * part is exactly what the idiom says. CR cites are from the Comprehensive Rules text of 2026-09-25.
 *
 * `youAndGroupProtectionChosenColor` (CR 702.16a, 702.16j, 608.2d, 611.2a, 611.2c; Faith's Shield, eff.edhb39.youAndGroup.gain.protectionChosenColor): "you and each permanent you control gain
 * protection from the color of your choice until end of turn": ONE choice of a color as the effect resolves (ruling 2011-01-22), the lasting effect that protects the player from sources of
 * that color (edh-d-5's three parts) and, for each color in the order W, U, B, R, G, the grant of protection from it to the group when it is the color chosen (trek-13's branches).
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { countParts } from './qty';
import { cloneState, type RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const COLORS = ['W', 'U', 'B', 'R', 'G'] as const;

function youAndGroupProtectionChosenColor(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'chooseValue' || b?.op !== 'effect') return null;
  if (a.guard !== undefined || a.what !== 'color' || a.options !== undefined || !same(a.who, { ref: 'you' }) || a.link !== 'protectionColor' || a.as !== 'protectionColor') return null;
  if (b.guard !== undefined || b.as !== undefined || b.effects.length !== 3 || Object.keys(b).some((k) => !['op', 'duration', 'effects'].includes(k))) return null;
  const other = { chosen: { link: 'protectionColor', quality: 'color' } };
  const ban = (action: string): unknown => ({ s: 'restrict', subject: { ref: 'you' }, mode: 'cant', action, other });
  if (!same(b.effects, [{ s: 'replace', replaces: { ev: 'damage', source: other, recipient: { player: 'you' } }, body: { b: 'prevent', amount: 'all' } }, ban('beTargeted'), ban('beEnchanted')])) return null;
  let affects: ObjRef | null = null;
  for (let k = 0; k < COLORS.length; k++) {
    const c = list[i + 2 + k];
    if (c?.op !== 'if' || c.else !== undefined || c.guard !== undefined || c.as !== undefined || c.then.length !== 1 || !same(c.cond, { cond: 'chosen', link: 'protectionColor', equals: COLORS[k] })) return null;
    const e = c.then[0]!;
    if (e.op !== 'effect' || e.guard !== undefined || e.as !== undefined || e.effects.length !== 1 || !same(e.duration, b.duration) || Object.keys(e).some((x) => !['op', 'duration', 'effects'].includes(x))) return null;
    const ce = e.effects[0]!;
    if (ce.s !== 'continuous' || Object.keys(ce).some((x) => !['s', 'affects', 'mods'].includes(x)) || ce.mods.length !== 1) return null;
    const m = ce.mods[0]!;
    if (m.layer !== 6 || Object.keys(m).some((x) => x !== 'layer' && x !== 'add') || m.add?.length !== 1) return null;
    const kw = m.add[0]!;
    if (kw.kind !== 'keyword' || kw.keyword !== 'protection' || kw.quality !== `color:${COLORS[k]}`) return null;
    if (ce.affects.ref !== 'each' || !('filter' in ce.affects)) return null;
    if (affects === null) affects = ce.affects as ObjRef;
    else if (!same(affects, ce.affects)) return null;
  }
  const dur = K.dur(b.duration, st);
  if (!dur || affects === null) return null;
  const group = K.obj(affects, st, 'subject', { prefer: 'each' });
  return { clauses: [plain(`you and ${group.text} gain protection from the color of your choice ${dur}`, { standalone: true })], consumed: 7 };
}

/**
 * `anotherOfThoseTokens` (CR 111.1, 608.2c, 608.2h; Wurmquake, rid.edhb39.token.forEach.anotherOfThoseTokens): "Create <one token>. Then for each <counted thing>, you create another one of
 * those tokens.": one token, then a number of tokens of the very same description (the first is created before the others, ruling 2023-02-04), the number a count said "for each".
 */
function anotherOfThoseTokens(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'createToken' || b?.op !== 'createToken' || a.count !== 1 || typeof b.count === 'number') return null;
  if (a.guard !== undefined || b.guard !== undefined || a.as !== undefined || b.as !== undefined || !same(a.who, { ref: 'you' }) || !same(b.who, { ref: 'you' }) || !same(a.token, b.token)) return null;
  if (Object.keys(b).some((k) => !['op', 'who', 'count', 'token'].includes(k)) || Object.keys(a).some((k) => !['op', 'who', 'count', 'token'].includes(k))) return null;
  const per = countParts(b.count, st);
  if (per === null) return null;
  const first = K.steps([a], st);
  return { clauses: [plain(`${first}. then for each ${per.singular}, you create another one of those tokens`, { standalone: true })], consumed: 2 };
}

/**
 * `playerMayPutOrRemove` (CR 122.1, 608.2d; Lavabrink Floodgates, eff.edhb39.player.may.counters.putOrRemoveNamedKind): "that player may put a doom counter on ~ or remove a doom counter from
 * it": a player other than "you" may do it and takes the choice between the two (edh-e-13's choice `counterMode` and its two branches, said by that fold with the choice read as the actor's).
 */
function playerMayPutOrRemove(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i];
  if (m?.op !== 'may' || m.guard !== undefined || m.as !== undefined || m.who.ref === 'you' || Object.keys(m).some((k) => !['op', 'who', 'do'].includes(k)) || m.do.length !== 3) return null;
  const c = m.do[0]!;
  if (!same(c, { op: 'chooseValue', who: m.who, what: 'option', as: 'counterMode', link: 'counterMode', options: ['put', 'remove'] })) return null;
  if (m.do.slice(1).some((x) => x.op !== 'if' || x.else !== undefined || x.cond.cond !== 'chosen' || x.cond.link !== 'counterMode')) return null;
  const who = K.player(m.who, st, 'subject');
  if (who.plural) return null;
  // the two branches as edh-e-13's fold says them for "you" (the same steps with the choice read as the actor's)
  const inner = K.steps([{ ...c, who: { ref: 'you' } } as EffectStep, ...m.do.slice(1)], st, {});
  // the fold that says the two branches works on a copy of the state: say the object the counter is put on here too, so that a later sentence knows it was named ("Then if it has ...")
  const put = m.do[1]!.op === 'if' ? m.do[1]!.then[0] : undefined;
  if (put?.op === 'putCounters') K.obj(put.on as ObjRef, st, 'object');
  if (inner.includes('chosen') || inner.includes('choose') || !inner.includes(' or remove ')) return null; // (the text carries alternative readings: only that the choice was folded is checked)
  return { clauses: [plain(`${who.text} may ${inner}`)], consumed: 1 };
}

/** The folds of edh-b-39 (render/fold.ts#foldAt). */
export function foldEdhB39(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return youAndGroupProtectionChosenColor(list, i, st) ?? anotherOfThoseTokens(list, i, st) ?? playerMayPutOrRemove(list, i, st);
}
