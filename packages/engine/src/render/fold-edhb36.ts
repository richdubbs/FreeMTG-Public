/**
 * edh-b-36 (Commander group B): the folds of its templates (parser/templates/zz-cloud/edh-b-36.json), called from render/fold.ts#foldAt. No value is imported from
 * render/fold.ts (it imports this file).
 *
 * `linkedReturnTwoRestBottom` (CR 607.2a, 110.2a, 401.4; Vault 13: Dweller's Journey): "return two cards exiled with ~ to the battlefield under their owners' control and put the
 * rest on the bottom of their owners' libraries.": you choose two of the cards the linked exile instruction exiled that are still in exile (all of them when fewer), they return
 * under their owners' control, and every other one goes to the bottom of its owner's library. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { alt } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const onlyKeys = (x: object, keys: readonly string[]): boolean => Object.entries(x).every(([k, v]) => v === undefined || keys.includes(k));
const LINKED = { is: { ref: 'linked', link: 'exiled' }, zone: 'exile', isCard: true };

function linkedReturnTwoRestBottom(list: EffectStep[], i: number): Folded | null {
  const [ch, back, rest] = [list[i], list[i + 1], list[i + 2]];
  if (ch?.op !== 'chooseObjects' || back?.op !== 'move' || rest?.op !== 'move' || ch.as === undefined) return null;
  if (!onlyKeys(ch, ['op', 'who', 'from', 'min', 'max', 'as']) || !same(ch.who, { ref: 'you' }) || ch.min !== 2 || ch.max !== 2 || !same(ch.from, { ref: 'each', filter: LINKED })) return null;
  if (!onlyKeys(back, ['op', 'what', 'to']) || !same(back.what, { ref: 'bound', name: ch.as }) || !same(back.to, { zone: 'battlefield', controller: 'owner' })) return null;
  if (!onlyKeys(rest, ['op', 'what', 'to']) || !same(rest.what, { ref: 'each', filter: { ...LINKED, not: { is: { ref: 'bound', name: ch.as } } } }) || !same(rest.to, { zone: 'library', position: 'bottom' })) return null;
  return { clauses: [plain(`return two cards exiled with ${alt('~', 'it')} to the battlefield under their owners' control and put the rest on the bottom of their owners' libraries`)], consumed: 3 };
}

/**
 * `chooseNameGoadChosen` (CR 607.2d, 608.2d, 701.15a; Day of the Moon): "choose a creature card name, then goad all creatures with a name chosen for ~.": the name is added to the
 * names this object's earlier choices made (`keepEarlier`), and every creature with one of those names is goaded. Only that exact shape.
 */
function chooseNameGoadChosen(list: EffectStep[], i: number): Folded | null {
  const [ch, goad] = [list[i], list[i + 1]];
  if (ch?.op !== 'chooseValue' || goad?.op !== 'action') return null;
  if (!same(ch, { op: 'chooseValue', who: { ref: 'you' }, what: 'cardName', as: ch.as, link: 'cardName', cardKind: 'creature', keepEarlier: true })) return null;
  if (!same(goad, { op: 'action', action: 'goad', who: { ref: 'you' }, subject: { ref: 'each', filter: { types: ['Creature'], chosen: { link: 'cardName', quality: 'cardName' } } } })) return null;
  return { clauses: [plain('choose a creature card name, then goad all creatures with a name chosen for ~')], consumed: 2 };
}

/** The steps of `list` at `i` that one of this round's templates built, rendered as one clause; called by fold.ts#foldAt. */
export function foldEdhB36(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  return linkedReturnTwoRestBottom(list, i) ?? chooseNameGoadChosen(list, i);
}
