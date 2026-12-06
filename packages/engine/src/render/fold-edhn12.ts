/**
 * edh-n-12 (round edh-n-12): the folds of its templates (parser/templates/zz-cloud/edh-n-12.json), called from render/fold.ts#foldAtPlain. Every fold compares the whole step
 * JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `revealChooseUpToExileThenSameName` (CR 701.20a, 402.3, 608.2d, 406.1, 701.23a, 201.2; eff.edhn12.youChooseUpToQ.fromHand.andExile and
 * eff.edhn12.forEachExiledThisWay.searchSameName.exile; Reap Intellect): the target player reveals their hand, you choose up to X cards of a description from it and exile them, and for each
 * card exiled this way you search that player's graveyard, hand and library for any number of cards with its name and exile them. Said in Oracle's three sentences.
 */
function revealChooseUpToExileThenSameName(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const withSearch = list[i + 3]?.op === 'forEach'; // the third sentence is optional (eff.edhn12.youChooseUpToQ.fromHand.andExile alone)
  const steps = list.slice(i, i + (withSearch ? 4 : 3));
  const [r, c, , f] = steps;
  if (steps.length !== (withSearch ? 4 : 3) || r?.op !== 'reveal' || r.as !== 'them' || c?.op !== 'chooseObjects' || c.as !== 'chosen' || (withSearch && f?.op !== 'forEach')) return null;
  const t = r.who as { ref?: string; id?: string };
  const from = c.from as { filter?: { anyOf?: unknown[] } };
  if (t.ref !== 'target' || typeof t.id !== 'string' || !Array.isArray(from.filter?.anyOf) || from.filter.anyOf.length !== 1) return null;
  const spec = st.specs.get(t.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1) return null;
  const kind = from.filter.anyOf[0] as Record<string, unknown>;
  if (kind['isCard'] !== true) return null;
  if (!same(steps, [
    { op: 'reveal', who: t, what: { ref: 'each', filter: { zone: 'hand', owner: t } }, as: 'them' },
    { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { anyOf: [kind], is: { ref: 'bound', name: 'them' }, zone: 'any' } }, min: 0, max: c.max, as: 'chosen' },
    { op: 'move', what: { ref: 'bound', name: 'chosen' }, to: { zone: 'exile' } },
    ...(withSearch ? [{ op: 'forEach', over: { ref: 'bound', name: 'chosen' }, as: 'each', do: [
      { op: 'search', who: { ref: 'you' }, owner: t, zone: 'graveyard', alsoZones: ['hand', 'library'], allZones: true, filter: { sharesWith: { with: { ref: 'bound', name: 'each' }, quality: 'name', asNow: true } }, min: 0, max: 'any', as: 'sameName' },
      { op: 'move', what: { ref: 'bound', name: 'sameName' }, to: { zone: 'exile' } },
    ] }] : []),
  ])) return null;
  const max = c.max as { q?: string } | number;
  // the template reads a plural ("up to X / two / three ... cards"): a numeric count below 2 is another template's program ("you may exile a card from it"), said by the plain renderer.
  // Checked before anything is rendered: rendering the player marks it as mentioned in `st`, and a fold that then declines would leave "that player" for the plain renderer
  const count = typeof max === 'number' ? (max >= 2 ? String(max) : null) : max.q === 'X' ? 'X' : null;
  if (count === null) return null;
  const who = K.player(t as never, st, 'subject').text;
  const { isCard: _isCard, ...rest } = kind;
  const cards = K.np(rest as never, st, { det: 'none', plural: true, head: 'card' });
  return { clauses: [plain(`${who} reveals their hand. You choose up to ${count} ${cards} from it and exile them${withSearch ? ". For each card exiled this way, search that player's graveyard, hand, and library for any number of cards with the same name as that card and exile them" : ''}`, { standalone: true })], consumed: steps.length };
}

/**
 * `destroyAtEndOfCombatThenCounter` (CR 603.7, 603.4, 608.2c, 122.1; Infinite Authority, eff.edhn12.destroyAtEndOfCombat.ifDestroyedCounterOnFirstNextEnd): at end of combat the creature is
 * destroyed, and if it was, a counter is put on the first creature at the beginning of the next end step. Said in Oracle's two sentences.
 */
function destroyAtEndOfCombatThenCounter(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const d = list[i];
  if (d?.op !== 'delay' || d.do.length !== 2) return null;
  const x = d.do[0]!;
  const f = d.do[1]!;
  if (x.op !== 'destroy' || x.as !== 'destroyedThisWay' || f.op !== 'if') return null;
  const inner = f.then[0];
  if (inner?.op !== 'delay' || inner.do.length !== 1) return null;
  const put = inner.do[0]!;
  if (put.op !== 'putCounters' || typeof put.kind !== 'string' || !/^[+-]\d+\/[+-]\d+$/.test(put.kind) || put.count !== 1) return null;
  if (!same(d, { op: 'delay', when: { at: 'endOfCombat' }, do: [
    { op: 'destroy', what: x.what, as: 'destroyedThisWay' },
    { op: 'if', cond: { cond: 'did', step: 'destroyedThisWay' }, then: [
      { op: 'delay', when: { at: 'step', step: 'end', next: true }, do: [{ op: 'putCounters', on: { ref: 'event', role: 'subject' }, kind: put.kind, count: 1 }] },
    ] },
  ] })) return null;
  const what = K.obj(x.what as never, st, 'object').text;
  return { clauses: [plain(`destroy ${what} at end of combat. At the beginning of the next end step, if that creature was destroyed this way, put a ${put.kind} counter on the first creature`, { standalone: true })], consumed: 1 };
}

export function foldEdhN12(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return revealChooseUpToExileThenSameName(list, i, st) ?? destroyAtEndOfCombatThenCounter(list, i, st);
}
