/**
 * edh-j-14 (Commander round edh-j-14): the folds of its templates (parser/templates/zz-cloud/edh-j-14.json), called from render/fold.ts#foldAtPlain. Every fold compares the
 * whole step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const YOU = { ref: 'you' };
const SELF = { ref: 'self' };
const OPP = { ref: 'anOpponent' };
const said = (st: RenderState, id: string): void => { st.used.add(id); st.mentioned.add(`t:${id}`); };

/**
 * `mayGiveAway` (CR 108.4, 613.1b, 701.15a, 611.2a; Vislor Turlough, eff.edhj14.mayHave.player.gainControl.ifYouDo.goadedWhileTheyControl): you may have an opponent gain control of the
 * object itself, with no end; if you do, it is goaded until control of it leaves that opponent.
 */
function mayGiveAway(list: EffectStep[], i: number): Folded | null {
  const s = list[i];
  if (s === undefined || s.op !== 'may') return null;
  if (!same(s, {
    op: 'may', who: YOU, do: [
      { op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: SELF, mods: [{ layer: 2, controller: OPP }] }] },
      { op: 'effect', duration: { d: 'until', event: { ev: 'controlChange', object: { is: SELF }, from: OPP } }, effects: [{ s: 'restrict', subject: SELF, mode: 'mustIfAble', action: 'attack', goad: true }] },
    ],
  })) return null;
  return { clauses: [plain("you may have an opponent gain control of it. If you do, it's goaded for as long as they control it", { standalone: true })], consumed: 1 };
}

/**
 * `exileThenDistribute` (CR 610.3, 608.2d, 603.12, 601.2d, 122.1, 608.2h; Yannik, Scavenging Sentinel, eff.edhj14.exileAnother.chosen.untilSelfLeaves + rf.whenYouDo): you choose another
 * creature you control and exile it until the source leaves the battlefield; when you do, its power (as it last existed, CR 608.2h) in +1/+1 counters is divided among any number of
 * target creatures.
 */
function exileThenDistribute(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 3);
  if (steps.length !== 3) return null;
  const power = { q: 'stat', stat: 'power', of: { ref: 'bound', name: 'exiled' } };
  if (!same(steps, [
    { op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { anyOf: [{ types: ['Creature'], controller: 'you' }], other: true } }, min: 1, max: 1, as: 'exiled' },
    { op: 'move', what: { ref: 'bound', name: 'exiled' }, to: { zone: 'exile' }, until: { d: 'until', event: { ev: 'zoneChange', subject: { self: true }, from: 'battlefield' } }, as: 'did' },
    { op: 'reflexive', when: { did: 'did' }, targets: [{ id: 't0', kind: 'object', min: 0, max: 'any', text: 'any number of target creatures', filter: { types: ['Creature'] }, divide: { what: 'counters', total: power } }],
      do: [{ op: 'putCounters', on: { ref: 'target', id: 't0' }, kind: '+1/+1', count: power }] },
  ])) return null;
  said(st, 't0');
  return { clauses: [plain("exile another creature you control until ~ leaves the battlefield. When you do, distribute X +1/+1 counters among any number of target creatures, where X is the exiled creature's power", { standalone: true })], consumed: 3 };
}

/**
 * `sacrificeThenTapDraw` (CR 701.21a, 603.12, 608.2h, 115.1; Nyssa of Traken): you sacrifice any number of artifacts; when you sacrifice one or more this way, you tap up to that many
 * target creatures and draw that many cards (the count of the artifacts sacrificed, read as the reflexive trigger is created).
 */
function sacrificeThenTapDraw(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 3);
  if (steps.length !== 3) return null;
  const which = { types: ['Artifact'], controller: 'you' };
  const n = { q: 'resultCount', step: 'sacrifice', which };
  if (!same(steps, [
    { op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { controller: 'you', anyOf: [{ types: ['Artifact'] }] } }, min: 0, max: 'any', as: 'toSacrifice' },
    { op: 'sacrifice', what: { ref: 'bound', name: 'toSacrifice' }, as: 'sacrifice' },
    { op: 'reflexive', when: { did: 'sacrifice', if: { cond: 'did', step: 'sacrifice', which } }, targets: [{ id: 't0', kind: 'object', min: 0, max: n, text: 'up to that many target creatures', filter: { types: ['Creature'] } }],
      do: [{ op: 'tap', what: { ref: 'target', id: 't0' } }, { op: 'draw', who: YOU, count: n }] },
  ])) return null;
  said(st, 't0');
  return { clauses: [plain('sacrifice any number of artifacts. When you sacrifice one or more artifacts this way, tap up to that many target creatures and draw that many cards', { standalone: true })], consumed: 3 };
}

/**
 * `tapThenShuffleAway` (CR 701.21, 603.12, 608.2h, 701.24, 115.1; Teferi Akosa of Zhalfir): you tap any number of untapped creatures you control; when you do, you shuffle a target nonland
 * permanent an opponent controls, with mana value at most the number of creatures tapped this way, into its owner's library.
 */
function tapThenShuffleAway(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 3);
  if (steps.length !== 3) return null;
  const owner = { ref: 'ownerOf', object: { ref: 'target', id: 't0' } };
  if (!same(steps, [
    { op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { types: ['Creature'], controller: 'you', tapped: false } }, min: 0, max: 'any', as: 'tapCandidates' },
    { op: 'tap', what: { ref: 'bound', name: 'tapCandidates' }, as: 'tappedThisWay' },
    { op: 'reflexive', when: { did: 'tappedThisWay' }, targets: [{ id: 't0', kind: 'object', min: 1, max: 1, text: 'target nonland permanent an opponent controls with mana value X or less', filter: { notTypes: ['Land'], controller: 'opponent', manaValue: { op: '<=', value: { q: 'resultCount', step: 'tapCandidates' } } } }],
      do: [{ op: 'move', what: { ref: 'target', id: 't0' }, to: { zone: 'library', owner }, }, { op: 'shuffle', who: owner }] },
  ])) return null;
  said(st, 't0');
  return { clauses: [plain('tap any number of untapped creatures you control. When you do, shuffle target nonland permanent an opponent controls with mana value X or less into its owner\'s library, where X is the number of creatures tapped this way', { standalone: true })], consumed: 3 };
}

/** The id of a `target` reference to one target player (any player or an opponent), or null. */
function targetPlayer(ref: unknown, st: RenderState): string | null {
  const r = ref as { ref?: string; id?: string } | undefined;
  if (r?.ref !== 'target' || typeof r.id !== 'string') return null;
  const spec = st.specs.get(r.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1 || spec.filter !== undefined || spec.chooser !== undefined || spec.random === true || spec.distinctFrom !== undefined) return null;
  return r.id;
}

/**
 * `lookHandTopFaceDown` (CR 701.20, 401.5, 708.3, 115.1; Spy Network, eff.edhj14.look.hand.topCard.faceDownCreatures): you look at the target player's hand, the top card of that
 * player's library, and the face-down creatures that player controls.
 */
function lookHandTopFaceDown(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 3);
  if (steps.length !== 3) return null;
  const id = targetPlayer((steps[0] as { at?: { filter?: { owner?: unknown } } }).at?.filter?.owner, st);
  if (id === null) return null;
  const p = { ref: 'target', id };
  if (!same(steps, [
    { op: 'look', who: YOU, at: { ref: 'each', filter: { zone: 'hand', owner: p } } },
    { op: 'look', who: YOU, at: { ref: 'topCards', player: p, count: 1 } },
    { op: 'look', who: YOU, at: { ref: 'each', filter: { zone: 'battlefield', types: ['Creature'], faceDown: true, controller: p } } },
  ])) return null;
  said(st, id);
  const spec = st.specs.get(id)!;
  const who = spec.players !== undefined && JSON.stringify(spec.players) === '{"who":"opponent"}' ? 'target opponent' : 'target player';
  return { clauses: [plain(`look at ${who}'s hand, the top card of that player's library, and any face-down creatures they control`, { standalone: true })], consumed: 3 };
}

export function foldEdhJ14(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return mayGiveAway(list, i) ?? exileThenDistribute(list, i, st) ?? sacrificeThenTapDraw(list, i, st) ?? tapThenShuffleAway(list, i, st) ?? lookHandTopFaceDown(list, i, st);
}
