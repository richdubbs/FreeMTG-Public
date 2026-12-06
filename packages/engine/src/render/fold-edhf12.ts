/**
 * edh-f-12 (group F): the folds of its templates (parser/templates/zz-cloud/edh-f-12.json), called from render/fold.ts#foldAtPlain. Each applies only when every part is exactly
 * what the idiom says. A new fold file never imports a value from render/fold.ts (an import cycle).
 */
import type { EffectStep, ObjRef, PlayerRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
export type { ObjRef, PlayerRef };

/**
 * `eachRevealsTopIfAllCreatures` (CR 701.20a, 608.2c, 110.2a; Game Preserve, eff.edhf12.eachRevealsTop.ifAllCreatures.putOntoBattlefield): "each player reveals the top card of their
 * library. If all cards revealed this way are creature cards, put those cards onto the battlefield under their owners' control.": the revealed cards are bound; when none of them is a
 * noncreature card they all enter under their owners' control.
 */
function eachRevealsTopIfAllCreatures(list: EffectStep[], i: number): Folded | null {
  const everyone = { ref: 'each', who: 'player' };
  const seen = { ref: 'bound', name: 'preserved' };
  const shape = [
    { op: 'reveal', who: everyone, what: { ref: 'topCards', player: everyone, count: 1 }, as: 'preserved' },
    { op: 'if', cond: { cond: 'not', of: { cond: 'exists', of: { ref: 'each', filter: { is: seen, notTypes: ['Creature'], zone: 'library' } } } }, then: [{ op: 'move', what: seen, to: { zone: 'battlefield', controller: 'owner' } }] },
  ];
  if (!same(list.slice(i, i + 2), shape)) return null;
  return { clauses: [plain('each player reveals the top card of their library', { standalone: true }), plain("if all cards revealed this way are creature cards, put those cards onto the battlefield under their owners' control", { standalone: true })], consumed: 2 };
}

/**
 * `choosePermanentPreventIfSharesColor` (CR 608.2c-d, 105.1, 615.1; Guard Dogs, eff.edhf12.choosePermanent.preventCombatIfSharesColor): "Choose a permanent you control. Prevent all
 * combat damage target creature would deal this turn if it shares a color with that permanent.": the choice is made on resolution; if the object then shares a color with the chosen
 * permanent, a prevention effect until end of turn covers the combat damage the object would deal.
 */
function choosePermanentPreventIfSharesColor(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const b = list[i + 1];
  if (list[i]?.op !== 'chooseObjects' || b?.op !== 'if') return null;
  const o = (b.cond as { object?: ObjRef }).object;
  if (o === undefined) return null;
  const chosen = { ref: 'bound', name: 'guardColor' };
  const shape = [
    { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { controller: 'you' } }, min: 1, max: 1, as: 'guardColor' },
    { op: 'if', cond: { cond: 'matches', object: o, filter: { sharesWith: { with: chosen, quality: 'color' } } },
      then: [{ op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'replace', replaces: { ev: 'damage', source: { is: o }, combat: true }, body: { b: 'prevent', amount: 'all' } }] }] },
  ];
  if (!same(list.slice(i, i + 2), shape)) return null;
  return { clauses: [plain('choose a permanent you control', { standalone: true }), plain(`prevent all combat damage ${K.obj(o, st, 'subject').text} would deal this turn if it shares a color with that permanent`, { standalone: true })], consumed: 2 };
}

/** The six steps of `revealDiscardOfTheirChoice` for the player `p` (shared with the template's build, parser/templates/zz-cloud/edh-f-12.json). */
const handOf = (who: unknown): unknown => ({ ref: 'each', filter: { zone: 'hand', owner: who } });
const pickFrom = (who: unknown, seen: string, as: string): unknown => ({ op: 'chooseObjects', who, from: { ref: 'each', filter: { is: { ref: 'bound', name: seen }, zone: 'hand' } }, min: 1, max: 1, as });
const discardPicked = (who: unknown, name: string): unknown => ({ op: 'discard', who, count: 1, filter: { is: { ref: 'bound', name } } });

/**
 * `revealDiscardOfTheirChoice` (CR 701.20a, 701.9a, 608.2c-d; Rakdos Augermage, eff.edhf12.revealDiscardOfTheirChoice.thenTheyOfYours): "Reveal your hand and discard a card of target
 * opponent's choice. Then that player reveals their hand and discards a card of your choice.": you reveal your hand, the opponent chooses one of those cards and you discard it; then
 * that player reveals their hand, you choose one of those cards and they discard it.
 */
function revealDiscardOfTheirChoice(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const first = list[i + 1];
  if (list[i]?.op !== 'reveal' || first?.op !== 'chooseObjects') return null;
  const p = first.who;
  const you = { ref: 'you' };
  const shape = [
    { op: 'reveal', who: you, what: handOf(you), as: 'augerMine' }, pickFrom(p, 'augerMine', 'augerTheirPick'), discardPicked(you, 'augerTheirPick'),
    { op: 'reveal', who: p, what: handOf(p), as: 'augerTheirs' }, pickFrom(you, 'augerTheirs', 'augerMyPick'), discardPicked(p, 'augerMyPick'),
  ];
  if (!same(list.slice(i, i + 6), shape)) return null;
  const whose = K.player(p as PlayerRef, st, 'possessive').text;
  return { clauses: [plain(`reveal your hand and discard a card of ${whose} choice`, { standalone: true }), plain('then that player reveals their hand and discards a card of your choice', { standalone: true })], consumed: 6 };
}

/**
 * `revealSearchSameNameHellbent` (CR 608.2c, 701.23a, 201.2, 207.2c; Infernal Tutor, eff.edhf12.revealSearchSameName.hellbentAnyCard): "Reveal a card from your hand. Search your library
 * for a card with the same name as that card, reveal it, put it into your hand, then shuffle. / Hellbent — If you have no cards in hand, instead search your library for a card, put it
 * into your hand, then shuffle.": with an empty hand as the spell resolves, a search for any card (not revealed); else the reveal and the search for a card of that name.
 */
function revealSearchSameNameHellbent(list: EffectStep[], i: number): Folded | null {
  const you = { ref: 'you' };
  const toHand = (name: string): unknown[] => [{ op: 'move', what: { ref: 'bound', name }, to: { zone: 'hand' } }, { op: 'shuffle', who: you }];
  const shape = { op: 'if', cond: { cond: 'compare', left: { q: 'zoneSize', zone: 'hand', of: you }, op: '==', right: 0 },
    then: [{ op: 'search', who: you, zone: 'library', filter: {}, max: 1, as: 'tutored' }, ...toHand('tutored')],
    else: [
      { op: 'chooseObjects', who: you, from: { ref: 'each', filter: { zone: 'hand', owner: 'you' } }, min: 1, max: 1, as: 'tutorShown' },
      { op: 'reveal', who: you, what: { ref: 'bound', name: 'tutorShown' } },
      { op: 'search', who: you, zone: 'library', filter: { sharesWith: { with: { ref: 'bound', name: 'tutorShown' }, quality: 'name' } }, max: 1, reveal: true, as: 'tutorFound' },
      ...toHand('tutorFound'),
    ] };
  if (!same(list[i], shape)) return null;
  return { clauses: [
    plain('reveal a card from your hand', { standalone: true }),
    plain('search your library for a card with the same name as that card, reveal it, put it into your hand, then shuffle', { standalone: true }),
    plain('if you have no cards in hand, instead search your library for a card, put it into your hand, then shuffle', { standalone: true }),
  ], consumed: 1 };
}

const FOLDS: readonly ((list: EffectStep[], i: number, st: RenderState) => Folded | null)[] = [
  (list, i) => revealSearchSameNameHellbent(list, i),
  revealDiscardOfTheirChoice,
  choosePermanentPreventIfSharesColor,
  (list, i) => eachRevealsTopIfAllCreatures(list, i),
];

export function foldEdhF12(list: EffectStep[], i: number, st: RenderState): Folded | null {
  void plain; void K; void same;
  for (const f of FOLDS) { const r = f(list, i, st); if (r !== null) return r; }
  return null;
}
