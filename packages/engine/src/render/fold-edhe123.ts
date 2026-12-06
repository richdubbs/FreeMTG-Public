/**
 * edh-e-123 (Commander group E): the folds of its templates (parser/templates/zz-cloud/edh-e-123.json), called from render/fold.ts#foldAt.
 *
 * `mayExileSelfThenTargetTimeCounters` (CR 122.1, 608.2c, 702.62a-b, 611.2c; Sinister Concierge): "you may exile it and put three time counters on it. If you do, exile up to one target
 * creature and put three time counters on it. Each card exiled this way that doesn't have suspend gains suspend." A `may` of the move of the trigger's subject to exile (named), time
 * counters on it and the permanent grant of suspend when it lacks the keyword; then, on "if you do", the same three steps for the target. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { bind } from './steps-util';

/** The `if` step of the grant of suspend to the card named `name` when it does not have the keyword (the one the templates build). */
export function gainSuspendStep(name: string): EffectStep {
  const exiled = { ref: 'bound', name };
  const gain = { op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: exiled, mods: [{ layer: 6, add: [{ kind: 'keyword', keyword: 'suspend', text: 'suspend' }] }] }] };
  return { op: 'if', cond: { cond: 'not', of: { cond: 'matches', object: exiled, filter: { keyword: 'suspend' } } }, then: [gain] } as unknown as EffectStep;
}

const plainMove = (s: EffectStep | undefined): s is Extract<EffectStep, { op: 'move' }> =>
  s?.op === 'move' && s.as !== undefined && s.guard === undefined && s.until === undefined && s.link === undefined && s.remember === undefined && JSON.stringify(s.to) === JSON.stringify({ zone: 'exile' });

/** [move to exile as N, putCounters time n on N, the grant on N]: the number of counters, or null. */
function exileCountersGrant(steps: readonly EffectStep[]): { name: string; n: number; what: Extract<EffectStep, { op: 'move' }>['what'] } | null {
  const [m, p, g] = steps;
  if (steps.length !== 3 || !plainMove(m) || p?.op !== 'putCounters' || p.kind !== 'time' || typeof p.count !== 'number' || p.count < 1 || p.guard !== undefined) return null;
  if (JSON.stringify(p.on) !== JSON.stringify({ ref: 'bound', name: m.as }) || Object.keys(p).some((k) => !['op', 'on', 'kind', 'count'].includes(k))) return null;
  if (JSON.stringify(g) !== JSON.stringify(gainSuspendStep(m.as!))) return null;
  return { name: m.as!, n: p.count, what: m.what };
}

const timeCounters = (n: number, st: RenderState): string => `${K.qty(n, st)} time counter${n === 1 ? '' : 's'}`;

function mayExileSelfThenTargetTimeCounters(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'may' || a.as !== 'did' || a.guard !== undefined || JSON.stringify(a.who) !== JSON.stringify({ ref: 'you' }) || a.otherwise !== undefined) return null;
  if (b?.op !== 'if' || JSON.stringify(b.cond) !== JSON.stringify({ cond: 'did', step: 'did' }) || b.else !== undefined) return null;
  const x = exileCountersGrant(a.do);
  const y = exileCountersGrant(b.then);
  if (x === null || y === null || JSON.stringify(x.what) !== JSON.stringify({ ref: 'event', role: 'subject' }) || y.what.ref !== 'target') return null;
  if (JSON.stringify(list.slice(i + 2)).includes(`"name":"${x.name}"`) || JSON.stringify(list.slice(i + 2)).includes(`"name":"${y.name}"`)) return null;
  const self = K.obj(x.what, st, 'object').text;
  const other = K.obj(y.what, st, 'object').text;
  bind(st, y.name, { nouns: ['card'], plural: false, zone: 'exile' });
  return { clauses: [plain(`you may exile ${self} and put ${timeCounters(x.n, st)} on it. if you do, exile ${other} and put ${timeCounters(y.n, st)} on it. each card exiled this way that doesn't have suspend gains suspend`, { standalone: true })], consumed: 2 };
}

/** The `may` of one player: exile a nonland card of their hand with time counters equal to its mana value on it, the grant of suspend (what the template eff.edhe123.drawThenEachExileHandCard builds). */
function exilerOf(who: unknown, sfx: string): EffectStep {
  const w = who as never;
  return { op: 'may', who: w, do: [
    { op: 'chooseObjects', who: w, from: { ref: 'each', filter: { zone: 'hand', owner: w, notTypes: ['Land'] } }, min: 1, max: 1, as: `picked${sfx}` },
    { op: 'move', what: { ref: 'bound', name: `picked${sfx}` }, to: { zone: 'exile' }, as: `exiled${sfx}` },
    { op: 'putCounters', on: { ref: 'bound', name: `exiled${sfx}` }, kind: 'time', count: { q: 'stat', stat: 'manaValue', of: { ref: 'bound', name: `exiled${sfx}` } } },
    gainSuspendStep(`exiled${sfx}`),
  ] } as unknown as EffectStep;
}

/**
 * `drawThenEachExileHandCardMv` (CR 121.1, 122.1, 202.3, 608.2c-d, 702.62a-b; The Wedding of River Song): "Draw two cards, then you may exile a nonland card from your hand with a number of time
 * counters on it equal to its mana value. Then target opponent does the same. Cards exiled this way that don't have suspend gain suspend." A draw by you, then the same `may` for you and for
 * the one target opponent, who first draws as many cards (CR 608.2c: "does the same" repeats the whole instruction). Only that exact shape.
 */
function drawThenEachExileHandCardMv(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  const d = list[i + 2];
  const c = list[i + 3];
  if (a?.op !== 'draw' || a.guard !== undefined || JSON.stringify(a.who) !== JSON.stringify({ ref: 'you' }) || typeof a.count !== 'number' || Object.keys(a).some((k) => !['op', 'who', 'count'].includes(k))) return null;
  if (JSON.stringify(b) !== JSON.stringify(exilerOf({ ref: 'you' }, 'You')) || c?.op !== 'may' || c.who.ref !== 'target') return null;
  // "does the same" is the whole instruction: the opponent draws as many cards, then may exile one
  if (JSON.stringify(d) !== JSON.stringify({ op: 'draw', who: c.who, count: a.count })) return null;
  if (JSON.stringify(c) !== JSON.stringify(exilerOf(c.who, 'Opp'))) return null;
  if (JSON.stringify(list.slice(i + 4)).includes('"name":"exiledYou"') || JSON.stringify(list.slice(i + 4)).includes('"name":"exiledOpp"')) return null;
  const opp = K.player(c.who, st, 'subject').text;
  return { clauses: [plain(`draw ${K.qty(a.count, st)} ${a.count === 1 ? 'card' : 'cards'}, then you may exile a nonland card from your hand with a number of time counters on it equal to its mana value. then ${opp} does the same. cards exiled this way that don't have suspend gain suspend`, { standalone: true })], consumed: 4 };
}

/**
 * `castAnyNumberLinkedTotalMv` (CR 607.2a, 608.2d, 601.2, 202.3, 118.9; Rod of Absorption): "You may cast any number of spells from among cards exiled with ~ with total mana value X or less
 * without paying their mana costs." One `cast` of the nonland cards of the group the source's linked ability exiled, free and optional, the player choosing at once any number of them whose
 * mana values add up to at most the amount (`select.totalManaValue`, read once as the step starts). Only that exact shape.
 */
function castAnyNumberLinkedTotalMv(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'cast' || a.select?.totalManaValue === undefined) return null;
  const want = { op: 'cast', who: { ref: 'you' }, what: { ref: 'each', filter: { notTypes: ['Land'], is: { ref: 'linked', link: 'exiled' }, zone: 'exile' } }, free: true, optional: true, select: { totalManaValue: a.select.totalManaValue } };
  if (JSON.stringify(a) !== JSON.stringify(want)) return null;
  return { clauses: [plain(`you may cast any number of spells from among cards exiled with ~ with total mana value ${K.qty(a.select.totalManaValue, st)} or less without paying their mana costs`, { standalone: true })], consumed: 1 };
}

export function foldEdhE123(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return mayExileSelfThenTargetTimeCounters(list, i, st) ?? drawThenEachExileHandCardMv(list, i, st) ?? castAnyNumberLinkedTotalMv(list, i, st);
}
