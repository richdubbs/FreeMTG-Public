/**
 * edh-f-6 (group F, round edh-f-6): the folds of the shapes its cards build, called from render/fold.ts#foldAt.
 *
 * `revealsHandDiscardsAllOfChosenNumber` (CR 701.20a, 701.9a, 402.3, 202.3, 608.2d; Void, through eff.edhv51.player.revealHand.discardAll.filter with the edh-f-6 reading of
 * `CardsOfTemplateZone`): "Target player reveals their hand and discards all nonland cards with mana value equal to the number.": one player reveals their hand, then discards every
 * card in it of a description whose mana value is the number an earlier "Choose a number" of the ability chose. Only that shape.
 */
import type { EffectStep, ObjectFilter } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { alt, numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function revealsHandDiscardsAllOfChosenNumber(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const r = list[i];
  const d = list[i + 1];
  if (r?.op !== 'reveal' || d?.op !== 'discard' || r.guard !== undefined || d.guard !== undefined || r.as !== undefined || d.as !== undefined) return null;
  if (!same(r.what, { ref: 'each', filter: { zone: 'hand', owner: r.who } }) || !same(d.who, r.who) || d.count !== 'hand' || d.mode !== undefined || d.cantAs !== undefined) return null;
  if (Object.keys(r).filter((k) => !['op', 'who', 'what'].includes(k) && (r as unknown as Record<string, unknown>)[k] !== undefined).length > 0) return null;
  const f = d.filter as (ObjectFilter & { manaValue?: { op?: string; value?: unknown } }) | undefined;
  const mv = f?.manaValue;
  if (f === undefined || mv === undefined || mv.op !== '==' || typeof mv.value !== 'object' || mv.value === null || !['chosenNumber', 'X'].includes(String((mv.value as { q?: string }).q))) return null; // (`X`: the renderer's "..., where X is ..." trial says a computed number as the variable)
  const { manaValue: _mv, isCard: _card, ...rest } = f as Record<string, unknown>;
  if (!(same(rest, {}) || same(rest, { notTypes: ['Land'] }))) return null;
  const who = K.player(r.who, st, 'subject');
  const pl = who.person === 'pl';
  const cards = same(rest, {}) ? 'cards' : 'nonland cards';
  return { clauses: [plain(`${who.text} ${pl ? 'reveal' : 'reveals'} their hand and ${pl ? 'discard' : 'discards'} all ${cards} with mana value equal to ${K.qty(mv.value as never, st)}`, { standalone: true })], consumed: 2 };
}

/**
 * `tapThatPlayersCreatureDamagePreventCombat` (CR 102.1, 115.1, 120.3, 615.1, 608.2c; Delirium, eff.edhf6.tap.thatPlayersCreature.damagePower.preventCombat): "Tap target creature that
 * player controls. That creature deals damage equal to its power to the player. Prevent all combat damage that would be dealt to and dealt by the creature this turn.": one target
 * creature the player whose turn it is controls, tapped; it deals damage equal to its power to that player; all combat damage to and by it is prevented this turn. Only that shape.
 */
function tapThatPlayersCreatureDamagePreventCombat(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [t, d, e] = [list[i], list[i + 1], list[i + 2]];
  if (t?.op !== 'tap' || d?.op !== 'damage' || e?.op !== 'effect' || t.what.ref !== 'target') return null;
  const target = { ref: 'target', id: t.what.id };
  const spec = st.specs.get(t.what.id);
  if (spec === undefined || !same(spec.filter, { types: ['Creature'], controller: { ref: 'active' } }) || spec.kind !== 'object' || spec.min !== 1 || spec.max !== 1) return null;
  if (!same(t, { op: 'tap', what: target })) return null;
  if (!same(d, { op: 'damage', source: target, to: { ref: 'active' }, amount: { q: 'stat', stat: 'power', of: target } })) return null;
  if (!same(e, { op: 'effect', duration: { d: 'endOfTurn' }, effects: [
    { s: 'replace', replaces: { ev: 'damage', combat: true, recipient: { object: { is: target } } }, body: { b: 'prevent', amount: 'all' } },
    { s: 'replace', replaces: { ev: 'damage', combat: true, source: { is: target } }, body: { b: 'prevent', amount: 'all' } },
  ] })) return null;
  st.used.add(t.what.id);
  st.mentioned.add(`t:${t.what.id}`);
  // (family that-players-creature-the-creature: the target said again is "the creature", as the card prints it, or "that creature")
  return { clauses: [plain(`tap target creature that player controls. That creature deals damage equal to its power to the player. Prevent all combat damage that would be dealt to and dealt by ${alt('the creature', 'that creature')} this turn`, { standalone: true })], consumed: 3 };
}

/**
 * `putOfSeenOnBottom` (CR 608.2c, 701.20e, 401.4; Preferred Selection, eff.edhf6.dig.putBottom.only): "put one of those cards on the bottom of your library" after a look at the top
 * cards of your library: you choose exactly N of exactly those cards (still in your library) and put them on the bottom; the others stay where they are. Only that shape.
 */
function putOfSeenOnBottom(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'chooseObjects' || b?.op !== 'move' || a.guard !== undefined || b.guard !== undefined || a.who.ref !== 'you' || a.random === true || typeof a.min !== 'number' || a.min < 1 || a.max !== a.min || a.as === undefined) return null;
  if (a.groupLimit !== undefined || a.from.ref !== 'each') return null;
  const f = a.from.filter;
  if (Object.keys(f).filter((k) => (f as Record<string, unknown>)[k] !== undefined).sort().join(',') !== 'is,zone' || f.zone !== 'library' || f.is?.ref !== 'bound') return null;
  if (!same(b, { op: 'move', what: { ref: 'bound', name: a.as }, to: { zone: 'library', position: 'bottom' } })) return null;
  const info = st.info.get(`b:${f.is.name}`);
  if (info === undefined || info.plural !== true || info.zone !== 'library') return null;
  const group = K.obj(f.is, st, 'object').text;
  return { clauses: [plain(`put ${numWord(a.min)} of ${group} on the bottom of your library`)], consumed: 2 };
}

export function foldEdhF6(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return revealsHandDiscardsAllOfChosenNumber(list, i, st) ?? tapThatPlayersCreatureDamagePreventCombat(list, i, st) ?? putOfSeenOnBottom(list, i, st);
}
