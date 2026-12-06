/**
 * edh-f-36 (group F, round edh-f-36): the folds of its templates (parser/templates/zz-cloud/edh-f-36.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const b = (name: string): object => ({ ref: 'bound', name });
const YOU = { ref: 'you' };
const IT = { ref: 'iterating' };
const PERMANENT = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Land', 'Planeswalker'];
const named = (s: EffectStep | undefined): string | null => (typeof (s as { as?: unknown } | undefined)?.as === 'string' ? (s as { as: string }).as : null);
const said = (st: RenderState, id: string): void => { st.used.add(id); st.mentioned.add(`t:${id}`); };
/** The id of a `target` reference whose spec is exactly `shape` (compared without its id), or null. */
function targetId(ref: unknown, st: RenderState, shape: object): string | null {
  const r = ref as { ref?: string; id?: string } | undefined;
  if (r?.ref !== 'target' || typeof r.id !== 'string') return null;
  const spec = st.specs.get(r.id);
  if (spec === undefined) return null;
  const { id: _id, ...rest } = spec as unknown as Record<string, unknown>;
  const keys = (o: object): string => JSON.stringify(Object.entries(o).sort(([x], [y]) => (x < y ? -1 : 1))); // the spec's own keys in any order
  return keys(rest) === keys(shape) ? r.id : null;
}

/**
 * `revealPutArtifactsByTotal` (CR 701.20a, 202.3, 608.2d, 608.2h; Smelting Vat, eff.edhf36.revealTop.upToTwoNoncreatureArtifacts.totalManaValueOfSacrificed.restBottom): you reveal the
 * top N cards and put up to two noncreature artifact cards of them, whose mana values together are at most the mana value of the artifact sacrificed for the cost, onto the
 * battlefield; the other revealed cards go to the bottom in a random order.
 */
function revealPutArtifactsByTotal(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 4);
  const [r, c] = steps;
  const rn = named(r);
  const cn = named(c);
  if (steps.length !== 4 || r?.op !== 'reveal' || rn === null || cn === null || r.what.ref !== 'topCards') return null;
  const count = r.what.count;
  if (typeof count !== 'number' || count < 2) return null;
  if (!same(steps, [
    { op: 'reveal', who: YOU, what: { ref: 'topCards', player: YOU, count }, as: rn },
    { op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { types: ['Artifact'], notTypes: ['Creature'], is: b(rn), zone: 'library' } }, min: 0, max: 2, as: cn, groupLimit: { stat: 'manaValue', cmp: { op: '<=', value: { q: 'stat', stat: 'manaValue', of: { ref: 'costSacrificed' } } } } },
    { op: 'move', what: b(cn), to: { zone: 'battlefield', controller: YOU } },
    { op: 'move', what: { ref: 'each', filter: { is: b(rn), not: { is: b(cn) }, zone: 'library' } }, to: { zone: 'library', position: 'bottom', order: 'random' } },
  ])) return null;
  return { clauses: [plain(`reveal the top ${numWord(count)} cards of your library. Put up to two noncreature artifact cards with total mana value less than or equal to the sacrificed artifact's mana value from among them onto the battlefield and the rest on the bottom of your library in a random order`, { standalone: true })], consumed: 4 };
}

/**
 * `revealMayPutAsEnchantment` (CR 701.20a, 608.2d, 122.1, 205.1b, 611.2a; Arbiter of the Ideal, eff.edhf36.revealTop.mayPutPermanentWithCounter.isEnchantmentToo): you reveal the top
 * card; if it is an artifact, creature or land card you may put it onto the battlefield with one counter of the kind on it, and that permanent is an enchantment too from then on.
 */
function revealMayPutAsEnchantment(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 2);
  const [r, f] = steps;
  const rn = named(r);
  if (steps.length !== 2 || rn === null || f?.op !== 'if' || f.then.length !== 1) return null;
  const m = f.then[0]!;
  if (m.op !== 'may' || m.do.length !== 2) return null;
  const mv = m.do[0]!;
  const mn = named(mv);
  if (mv.op !== 'move' || mn === null) return null;
  const kind = mv.to.zone === 'battlefield' && mv.to.counters?.length === 1 ? mv.to.counters[0]!.kind : undefined;
  if (typeof kind !== 'string' || !/^[a-z][a-z -]*$/.test(kind)) return null;
  if (!same(steps, [
    { op: 'reveal', who: YOU, what: { ref: 'topCards', player: YOU, count: 1 }, as: rn },
    { op: 'if', cond: { cond: 'matches', object: b(rn), filter: { types: ['Artifact', 'Creature', 'Land'], isCard: true } }, then: [{ op: 'may', who: YOU, do: [
      { op: 'move', what: b(rn), to: { zone: 'battlefield', controller: YOU, counters: [{ kind, count: 1 }] }, as: mn },
      { op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: b(mn), mods: [{ layer: 4, types: { add: ['Enchantment'] } }] }] },
    ] }] },
  ])) return null;
  return { clauses: [plain(`reveal the top card of your library. If it's an artifact, creature, or land card, you may put it onto the battlefield with ${/^[aeiou]/.test(kind) ? 'an' : 'a'} ${kind} counter on it. That permanent is an enchantment in addition to its other types`, { standalone: true })], consumed: 2 };
}

/**
 * `controllerSacrificesRevealsShared` (CR 701.21a, 608.2c, 701.20a, 205.2a; Reweave, eff.edhf36.targetControllerSacrifices.revealUntilSharedCardType.battlefield.shuffle): the
 * controller of the target permanent sacrifices it; if they do, they reveal cards until a permanent card that shares a card type with it, put that card onto the battlefield
 * under their control and shuffle.
 */
function controllerSacrificesRevealsShared(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 2);
  const [s, f] = steps;
  const sn = named(s);
  if (steps.length !== 2 || s?.op !== 'sacrificeChoice' || sn === null || f?.op !== 'if' || f.then.length !== 3) return null;
  const who = s.who as { ref?: string; object?: unknown };
  const id = who.ref === 'controllerOf' ? targetId(who.object, st, { kind: 'object', min: 1, max: 1, text: 'target permanent' }) : null;
  const u = f.then[0]!;
  if (id === null || u.op !== 'revealUntil' || typeof u.as !== 'string' || typeof u.revealed !== 'string') return null;
  const t = { ref: 'target', id };
  const c = { ref: 'controllerOf', object: t };
  if (!same(steps, [
    { op: 'sacrificeChoice', who: c, filter: { is: t }, count: 1, as: sn },
    { op: 'if', cond: { cond: 'did', step: sn }, then: [
      { op: 'revealUntil', who: c, filter: { types: PERMANENT, sharesWith: { with: t, quality: 'cardType' } }, as: u.as, revealed: u.revealed },
      { op: 'move', what: b(u.as), to: { zone: 'battlefield', controller: c } },
      { op: 'shuffle', who: c },
    ] },
  ])) return null;
  said(st, id);
  return { clauses: [plain("target permanent's controller sacrifices it. If the player does, they reveal cards from the top of their library until they reveal a permanent card that shares a card type with the sacrificed permanent, put that card onto the battlefield, then shuffle", { standalone: true })], consumed: 2 };
}

/**
 * `eachPlayerShufflesCreaturesReveals` (CR 701.24a, 108.3, 111.7, 701.20a, 101.4; Collision of Realms, eff.edhf36.eachPlayer.shufflesCreaturesOwned.revealsUntilCreature.battlefield.restBottom):
 * each player in turn shuffles the creatures they own into their library; one who shuffled a nontoken creature this way reveals cards until a creature card and puts the other
 * revealed cards on the bottom in a random order; then the creature cards revealed enter the battlefield together under their owners' control (CR 101.4: no one's card is
 * there for another's to see as it enters).
 */
function eachPlayerShufflesCreaturesReveals(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 2);
  const f = steps[0];
  if (steps.length !== 2 || f?.op !== 'forEach' || f.do.length !== 3 || typeof f.gather !== 'string') return null;
  const mn = named(f.do[0]);
  const c = f.do[2]!;
  const u = c.op === 'if' ? c.then[0] : undefined;
  if (mn === null || u?.op !== 'revealUntil' || u.as !== f.gather || typeof u.revealed !== 'string') return null;
  if (!same(steps, [
    { op: 'forEach', over: { ref: 'each', who: 'player' }, as: f.as, gather: f.gather, do: [
      { op: 'move', what: { ref: 'each', filter: { types: ['Creature'], owner: IT } }, to: { zone: 'library', owner: IT }, as: mn },
      { op: 'shuffle', who: IT },
      { op: 'if', cond: { cond: 'compare', left: { q: 'resultCount', step: mn, which: { token: false } }, op: '>=', right: 1 }, then: [
        { op: 'revealUntil', who: IT, filter: { types: ['Creature'] }, as: f.gather, revealed: u.revealed },
        { op: 'move', what: { ref: 'each', filter: { is: b(u.revealed), not: { is: b(f.gather) }, zone: 'library' } }, to: { zone: 'library', position: 'bottom', order: 'random' } },
      ] },
    ] },
    { op: 'move', what: { ref: 'each', filter: { is: b(f.gather), zone: 'library' } }, to: { zone: 'battlefield', controller: 'owner' } },
  ])) return null;
  return { clauses: [plain('each player shuffles all creatures they own into their library. Each player who shuffled a nontoken creature into their library this way reveals cards from the top of their library until they reveal a creature card, then puts that card onto the battlefield and the rest on the bottom of their library in a random order', { standalone: true })], consumed: 2 };
}

/**
 * `destroyXControllersReveal` (CR 701.8a, 107.3a, 608.2c, 701.20a, 406.1; Indomitable Creativity, eff.edhf36.destroyXTargets.controllersRevealUntilArtifactOrCreature.exile.battlefield.shuffle):
 * X target artifacts and creatures are destroyed; for each one destroyed its controller reveals cards until an artifact or creature card and exiles it; the exiled cards enter the
 * battlefield under their owners' control together, and those players shuffle.
 */
function destroyXControllersReveal(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 4);
  const [d, f, , g] = steps;
  const dn = named(d);
  if (steps.length !== 4 || d?.op !== 'destroy' || dn === null || f?.op !== 'forEach' || g?.op !== 'forEach' || typeof f.gather !== 'string' || f.do.length !== 2) return null;
  const id = targetId(d.what, st, { kind: 'object', filter: { types: ['Artifact', 'Creature'] }, min: { q: 'X' }, max: { q: 'X' }, text: 'x target artifacts and/or creatures' });
  const u = f.do[0]!;
  if (id === null || u.op !== 'revealUntil' || typeof u.as !== 'string') return null;
  if (!same(steps, [
    { op: 'destroy', what: { ref: 'target', id }, as: dn },
    { op: 'forEach', over: b(dn), as: f.as, do: [
      { op: 'revealUntil', who: { ref: 'controllerOf', object: b(f.as) }, filter: { types: ['Artifact', 'Creature'] }, as: u.as },
      { op: 'move', what: b(u.as), to: { zone: 'exile' }, as: f.gather },
    ], gather: f.gather },
    { op: 'move', what: { ref: 'each', filter: { is: b(f.gather), zone: 'exile' } }, to: { zone: 'battlefield', controller: 'owner' } },
    { op: 'forEach', over: b(dn), as: g.as, do: [{ op: 'shuffle', who: { ref: 'controllerOf', object: b(g.as) } }] },
  ])) return null;
  said(st, id);
  return { clauses: [plain('destroy X target artifacts and/or creatures. For each permanent destroyed this way, its controller reveals cards from the top of their library until an artifact or creature card is revealed and exiles that card. Those players put the exiled cards onto the battlefield, then shuffle', { standalone: true })], consumed: 4 };
}

export function foldEdhF36(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return revealPutArtifactsByTotal(list, i) ?? revealMayPutAsEnchantment(list, i) ?? controllerSacrificesRevealsShared(list, i, st) ?? eachPlayerShufflesCreaturesReveals(list, i) ?? destroyXControllersReveal(list, i, st);
}
