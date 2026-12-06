/**
 * edh-j-732: the fold of its templates eff.edhj732.ifObjDealsDamage.cantRegen and eff.edhj732.ifDealtDamageByObj.wouldDie.exileThat (parser/templates/zz-cloud/edh-j-732.json),
 * called from render/fold.ts#foldAt. No value is imported from render/fold.ts (it imports this file).
 *
 * `damagedByObjCantRegen` (CR 701.19c, 120.1, 400.7; Runesword): "If the creature deals damage to a creature this turn, the creature dealt damage can't be regenerated this turn":
 * until end of turn, the creatures the one target dealt damage to this turn can't be regenerated.
 * `damagedByObjExiledInstead` (CR 614.1a, 614.6, 700.4; Runesword): "If a creature dealt damage by the targeted creature would die this turn, exile that creature instead."
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const END_OF_TURN = { d: 'endOfTurn' };

function targetRef(x: unknown): { ref: 'target'; id: string } | null {
  if (typeof x !== 'object' || x === null) return null;
  const r = x as Record<string, unknown>;
  return r['ref'] === 'target' && typeof r['id'] === 'string' && Object.keys(r).length === 2 ? { ref: 'target', id: r['id'] } : null;
}

function damagedByObjCantRegen(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i] as unknown as Record<string, unknown> | undefined;
  if (s?.['op'] !== 'effect' || !same(s['duration'], END_OF_TURN) || Object.keys(s).filter((k) => s[k] !== undefined).length !== 3) return null;
  const effects = s['effects'] as Record<string, unknown>[] | undefined;
  if (effects?.length !== 1) return null;
  const e = effects[0]!;
  const subj = e['subject'] as { ref?: string; filter?: Record<string, unknown> } | undefined;
  const by = targetRef(subj?.filter?.['dealtDamageByThisTurn']);
  if (by === null || e['s'] !== 'restrict' || e['mode'] !== 'cant' || e['action'] !== 'beRegenerated' || Object.keys(e).length !== 4 || subj?.ref !== 'each') return null;
  if (!same(subj.filter, { types: ['Creature'], dealtDamageByThisTurn: by })) return null;
  K.obj(by, st, 'object'); // the target is mentioned here (Oracle words it "the creature")
  return { clauses: [plain(`if the creature deals damage to a creature this turn, the creature dealt damage can't be regenerated this turn`)], consumed: 1 };
}

function damagedByObjExiledInstead(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i] as unknown as Record<string, unknown> | undefined;
  if (s?.['op'] !== 'effect' || !same(s['duration'], END_OF_TURN) || Object.keys(s).filter((k) => s[k] !== undefined).length !== 3) return null;
  const effects = s['effects'] as Record<string, unknown>[] | undefined;
  if (effects?.length !== 1) return null;
  const e = effects[0]!;
  const rep = e['replaces'] as { ev?: string; subject?: { anyOf?: Record<string, unknown>[]; dealtDamageByThisTurn?: unknown }; from?: string; to?: string } | undefined;
  const by = targetRef(rep?.subject?.dealtDamageByThisTurn);
  if (by === null || e['s'] !== 'replace' || Object.keys(e).length !== 3 || !same(e['body'], { b: 'modify', destination: { zone: 'exile' } })) return null;
  if (!same(rep, { ev: 'zoneChange', subject: { anyOf: [{ types: ['Creature'] }], dealtDamageByThisTurn: by }, from: 'battlefield', to: 'graveyard' })) return null;
  K.obj(by, st, 'object'); // the target is mentioned here (Oracle words it "the targeted creature")
  return { clauses: [plain(`if a creature dealt damage by the targeted creature would die this turn, exile that creature instead`)], consumed: 1 };
}

const EACH_PLAYER = { ref: 'each', who: 'player' };
const PLAINS_ON_BATTLEFIELD = { subtypes: ['Plains'], zone: 'battlefield' };

/**
 * `eachPlayerTapsThenChoosesPlains` (CR 101.4, 608.2d, 701.26a, 701.8; Raiding Party): "Each player may tap any number of untapped white creatures they control. For each creature tapped this
 * way, that player chooses up to two Plains. Then destroy all Plains that weren't chosen this way by any player." Only that exact program of four steps.
 */
function eachPlayerTapsThenChoosesPlains(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 4);
  if (steps.length !== 4 || !same(steps, [
    { op: 'chooseObjects', who: EACH_PLAYER, startingWith: { ref: 'active' }, from: { ref: 'each', filter: { colors: ['W'], types: ['Creature'], controller: { ref: 'iterating' }, tapped: false } }, min: 0, max: 'any', as: 'tapCandidates' },
    { op: 'tap', what: { ref: 'bound', name: 'tapCandidates' }, as: 'tappedThisWay' },
    { op: 'chooseObjects', who: EACH_PLAYER, startingWith: { ref: 'active' }, from: { ref: 'each', filter: PLAINS_ON_BATTLEFIELD }, min: 0, max: { q: 'math', op: '*', args: [2, { q: 'count', of: { ref: 'each', filter: { is: { ref: 'bound', name: 'tappedThisWay' }, controller: { ref: 'iterating' } } } }] }, as: 'plainsChosen' },
    { op: 'destroy', what: { ref: 'each', filter: { subtypes: ['Plains'], not: { is: { ref: 'bound', name: 'plainsChosen' } } } } },
  ])) return null;
  return { clauses: [
    plain('each player may tap any number of untapped white creatures they control', { standalone: true }),
    plain('for each creature tapped this way, that player chooses up to two Plains', { standalone: true }),
    plain("then destroy all Plains that weren't chosen this way by any player", { standalone: true }),
  ], consumed: 4 };
}

/** The steps of `list` at `i` that one of this round's templates built, rendered as clauses; called by fold.ts#foldAt. */
export function foldEdhJ732(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return damagedByObjCantRegen(list, i, st) ?? damagedByObjExiledInstead(list, i, st) ?? eachPlayerTapsThenChoosesPlains(list, i);
}
