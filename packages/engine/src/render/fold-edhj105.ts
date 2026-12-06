/**
 * edh-j-105 (Commander round): the fold of its template eff.edhj105.createThreeTokens.auraEach (parser/templates/zz-cloud/edh-j-105.json), called from render/fold.ts#foldAt.
 *
 * (CR 111.1, 608.2c, 303.4f; Liberated Livestock): "Create <token>, <token>, and <token>. For each of those tokens, you may put an Aura card from your hand and/or graveyard onto the
 * battlefield attached to it." (three token steps, each kept under a name, then for each of them one optional choice of an Aura card and its move onto the battlefield attached to
 * that token). Only that exact shape; no value is imported from render/fold.ts (it imports this file).
 */
import type { EffectStep } from '../types/ability';
import type { Folded } from './fold';
import { plain } from './clause';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const NAMES = ['tokA', 'tokB', 'tokC'] as const;
const AURA_LOOP = (name: string): unknown => ({
  op: 'forEach',
  over: { ref: 'bound', name },
  as: `it${name}`,
  do: [
    { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { subtypes: ['Aura'], zone: ['hand', 'graveyard'], owner: 'you', isCard: true } }, min: 0, max: 1, as: 'put' },
    { op: 'move', what: { ref: 'bound', name: 'put' }, to: { zone: 'battlefield', controller: { ref: 'you' }, attachedTo: { ref: 'bound', name: `it${name}` } } },
  ],
});

function threeTokensAura(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 6);
  if (steps.length < 6 || steps.some((s) => s.guard !== undefined)) return null;
  const creates: EffectStep[] = [];
  for (let k = 0; k < 3; k++) {
    const s = steps[k]!;
    if (s.op !== 'createToken' || s.as !== NAMES[k] || !same(s.who, { ref: 'you' })) return null;
    if (Object.keys(s).some((key) => !['op', 'who', 'token', 'count', 'as'].includes(key))) return null;
    const { as: _as, ...create } = s;
    creates.push(create as EffectStep);
  }
  for (let k = 0; k < 3; k++) {
    if (!same(steps[3 + k], AURA_LOOP(NAMES[k]!))) return null;
  }
  const [a, b, c] = creates.map((s) => K.clause(s, st).imp) as [string, string, string];
  if (!b.startsWith('create ') || !c.startsWith('create ')) return null;
  const text = `${a}, ${b.slice(7)}, and ${c.slice(7)}. for each of those tokens, you may put 1 aura card from your hand and/or graveyard onto the battlefield attached to it`;
  return { clauses: [plain(text, { standalone: true })], consumed: 6 };
}

/** The fold of edh-j-105 (render/fold.ts#foldAt). */
export function foldEdhJ105(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return threeTokensAura(list, i, st);
}
