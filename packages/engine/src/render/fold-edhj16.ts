/**
 * edh-j-16 (worker J16, round edh-j-16): the folds of its templates (parser/templates/zz-cloud/edh-j-16.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const b = (name: string): object => ({ ref: 'bound', name });
const YOU = { ref: 'you' };

/**
 * `chooseCreatureAndOpponentFlipLose` (CR 608.2d, 705.2, 611.2a, 613.1b; Risky Move, eff.edhj16.chooseCreatureAndOpponent.flipLose.opponentGainsControl): you choose a creature you
 * control and an opponent; you flip a coin; if you lose the flip, that opponent gains control of that creature (no end: the control lasts, CR 611.2a).
 */
function chooseCreatureAndOpponentFlipLose(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 3);
  if (steps.length !== 3) return null;
  if (!same(steps, [
    { op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { types: ['Creature'], controller: 'you' } }, min: 1, max: 1, as: 'chosen' },
    { op: 'chooseValue', who: YOU, what: 'opponent', as: 'chosenPlayer' },
    { op: 'flipCoin', who: YOU, onLose: [{ op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: b('chosen'), mods: [{ layer: 2, controller: b('chosenPlayer') }] }] }] },
  ])) return null;
  return { clauses: [plain('choose a creature you control and an opponent. Flip a coin. If you lose the flip, that opponent gains control of that creature', { standalone: true })], consumed: 3 };
}


/**
 * `awakeningCountersBecomeCreatures` (CR 608.2c, 611.2b, 122.1, 613.1d, 613.4b; Liege of the Tangle, eff.edhj16.chooseLands.awakeningCounters.becomeCreaturesWhileCounter): any number of
 * target lands you control get an awakening counter, and each of them is an 8/8 green Elemental creature in addition to its other types for as long as it has an awakening counter on it.
 */
function awakeningCountersBecomeCreatures(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 2);
  const on = (steps[0] as { on?: { ref?: string; id?: string } } | undefined)?.on;
  if (steps.length !== 2 || on?.ref !== 'target' || typeof on.id !== 'string') return null;
  const spec = st.specs.get(on.id);
  if (spec === undefined || spec.kind !== 'object' || spec.min !== 0 || spec.max !== 'any' || !same(spec.filter, { types: ['Land'], controller: 'you' })) return null;
  if (!same(steps, [
    { op: 'putCounters', on, kind: 'awakening', count: 1 },
    { op: 'forEach', over: on, as: 'awakened', do: [{ op: 'effect', duration: { d: 'whileObject', object: b('awakened'), as: 'counter', counter: 'awakening' }, effects: [{ s: 'continuous', affects: b('awakened'), mods: [{ layer: 4, types: { add: ['Creature'] }, subtypes: { add: ['Elemental'] } }, { layer: 5, colors: { set: ['G'] } }, { layer: '7b', power: 8, toughness: 8 }] }] }] },
  ])) return null;
  st.used.add(on.id);
  st.mentioned.add(`t:${on.id}`);
  return { clauses: [plain("you may choose any number of target lands you control and put an awakening counter on each of them. Each of those lands is an 8/8 green Elemental creature for as long as it has an awakening counter on it. They're still lands", { standalone: true })], consumed: 2 };
}

export function foldEdhJ16(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooseCreatureAndOpponentFlipLose(list, i) ?? awakeningCountersBecomeCreatures(list, i, st);
}
