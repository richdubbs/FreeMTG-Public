/**
 * edh-e-132 (Commander group E): the folds of its templates (parser/templates/zz-cloud/edh-e-132.json), called from render/fold.ts#foldAt. Each applies only when every part is exactly
 * what the idiom says. A new fold file never imports a value from render/fold.ts (an import cycle).
 *
 * `chooseTypeRevealHandTokens` (CR 608.2d, 607.2d, 205.2a, 701.20a, 402.3, 111.1, 608.2h; Fertile Imagination, eff.edhe132.chooseCardType.reveal.createTokensPerChosen): "Choose a card type.
 * Target opponent reveals their hand. Create two 1/1 green Saproling creature tokens for each card of the chosen type revealed this way.": you choose a card type, the target player reveals
 * their hand, and you create N tokens for each card of that type among the revealed cards. Only those three steps.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const onlyKeys = (s: object, keys: string[]): boolean => Object.keys(s).every((k) => keys.includes(k) || (s as Record<string, unknown>)[k] === undefined);
const BOUND_HAND = { ref: 'bound', name: 'revealedHand' };
const handOf = (who: unknown): unknown => ({ ref: 'each', filter: { zone: 'hand', owner: who } });

function chooseTypeRevealHandTokens(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, r, t] = [list[i], list[i + 1], list[i + 2]];
  if (c?.op !== 'chooseValue' || r?.op !== 'reveal' || t?.op !== 'createToken') return null;
  if (c.guard !== undefined || !same(c.who, { ref: 'you' }) || c.what !== 'cardType' || c.as !== 'chosenCardType' || c.link !== 'cardType' || !onlyKeys(c, ['op', 'who', 'what', 'as', 'link'])) return null;
  if (r.guard !== undefined || r.who.ref !== 'target' || r.as !== 'revealedHand' || !same(r.what, handOf(r.who)) || !onlyKeys(r, ['op', 'who', 'what', 'as'])) return null;
  if (t.guard !== undefined || !same(t.who, { ref: 'you' }) || !onlyKeys(t, ['op', 'who', 'count', 'token'])) return null;
  const amount = t.count as { q?: string; op?: string; args?: unknown[] };
  if (amount.q !== 'math' || amount.op !== '*' || amount.args?.length !== 2 || typeof amount.args[0] !== 'number' || amount.args[0] < 1) return null;
  if (!same(amount.args[1], { q: 'count', of: { ref: 'each', filter: { is: BOUND_HAND, zone: 'hand', chosen: { link: 'cardType', quality: 'cardType' } } } })) return null;
  if (list.slice(i + 3).some((x) => JSON.stringify(x).includes('"revealedHand"') || JSON.stringify(x).includes('"chosenCardType"'))) return null;
  const reveal = K.clause(r, st);
  const tokens = K.steps([{ ...t, count: amount.args[0] } as EffectStep], st);
  return { clauses: [plain('choose a card type', { standalone: true }), reveal, plain(`${tokens} for each card of the chosen type revealed this way`, { standalone: true })], consumed: 3 };
}

export function foldEdhE132(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooseTypeRevealHandTokens(list, i, st);
}
