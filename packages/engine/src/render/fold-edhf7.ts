/**
 * edh-f-7 (group F): the folds of its templates (parser/templates/zz-cloud/edh-f-7.json), called from render/fold.ts#foldAtPlain. Each applies only when every part is exactly
 * what the idiom says. A new fold file never imports a value from render/fold.ts (an import cycle).
 *
 * `preventCombatByObjAndWhatItBlocks` (CR 615.1, 509.1g-h, 510.2; Sewers of Estark, eff.edhf7.prevent.combat.byObjAndWhatItBlocks): "prevent all combat damage that would be dealt
 * this combat by it and each creature it's blocking": two prevention effects of one duration, of the combat damage the object would deal and of the combat damage the creatures it
 * blocks would deal (a live filter: a prevention effect is not locked in, CR 611.2c).
 *
 * `mayFetchEldraziOutsideOrExile` (CR 400.11b, 406.3, 701.20a, 608.2c-d; Coax from the Blind Eternities, eff.edhf7.mayFetchEldraziOutsideOrExile.toHand): "You may reveal an Eldrazi card
 * you own from outside the game or choose a face-up Eldrazi card you own in exile. Put that card into your hand.": the shape of edh-zones-18's Karn fold (the player picks the source,
 * then the card) with the subtype Eldrazi and this round's own binding names.
 *
 * `returnFirstCardNextEnd` (CR 603.7, 400.7, 608.2c; Lifeline, eff.edhf7.return.firstCard.bf.owner.nextEnd): "return the first card to the battlefield under its owner's control at the
 * beginning of the next end step": the card of the dies event (the "first" creature, as opposed to the "another creature" of the condition) returns from the graveyard only (the guard).
 *
 * `returnOrExileThenReturnIfUnearth` (CR 608.2c, 702.84a, 400.7; Meticulous Excavation, eff.edhf7.return.hand.ifUnearthExileThenReturn): "Return target permanent you control to its
 * owner's hand. If it has unearth, instead exile it, then return that card to its owner's hand.": a permanent with unearth is exiled and the exiled card then goes to its owner's hand
 * (so unearth's own "exile it instead" has nothing to replace); any other permanent is returned to its owner's hand.
 *
 * `revealHandExileSameName` (CR 701.20a, 201.2, 608.2c, 608.2h; Hour of Glory, eff.edhf7.player.revealsHand.exilesSameNameAs): "its controller reveals their hand and exiles all cards
 * from it with the same name as that creature": the player reveals their hand, then every card of that hand that shares a name with the object is exiled.
 */
import type { EffectStep, ObjRef, PlayerRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

function preventCombatByObjAndWhatItBlocks(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'effect' || s.effects.length !== 2) return null;
  const o = (s.effects[0] as unknown as { replaces?: { source?: { is?: ObjRef } } }).replaces?.source?.is;
  const d = (s.duration as { d?: string } | undefined)?.d;
  if (o === undefined || (d !== 'endOfCombat' && d !== 'endOfTurn')) return null;
  const prevent = (source: unknown): unknown => ({ s: 'replace', replaces: { ev: 'damage', source, combat: true }, body: { b: 'prevent', amount: 'all' } });
  if (!same(s, { op: 'effect', duration: { d }, effects: [prevent({ is: o }), prevent({ types: ['Creature'], blockedByObject: o })] })) return null;
  const said = K.obj(o, st, 'object').text;
  return { clauses: [plain(`prevent all combat damage that would be dealt ${d === 'endOfCombat' ? 'this combat' : 'this turn'} by ${said} and each creature it's blocking`, { standalone: true })], consumed: 1 };
}

function mayFetchEldraziOutsideOrExile(list: EffectStep[], i: number): Folded | null {
  const a = list[i];
  if (a?.op !== 'may') return null;
  const you = { ref: 'you' };
  const shape = { op: 'may', who: you, do: [
    { op: 'chooseValue', who: you, what: 'option', options: ['outside', 'exile'], as: 'coaxSource', link: 'coaxSource' },
    { op: 'if', cond: { cond: 'chosen', link: 'coaxSource', equals: 'outside' },
      then: [{ op: 'fromOutside', who: you, filter: { subtypes: ['Eldrazi'] }, reveal: true }],
      else: [
        { op: 'chooseObjects', who: you, from: { ref: 'each', filter: { subtypes: ['Eldrazi'], isCard: true, owner: 'you', zone: 'exile', faceDown: false } }, min: 1, max: 1, as: 'coaxPick' },
        { op: 'move', what: { ref: 'bound', name: 'coaxPick' }, to: { zone: 'hand' } },
      ] },
  ] };
  if (!same(a, shape)) return null;
  return { clauses: [plain('you may reveal an eldrazi card you own from outside the game or choose a face-up eldrazi card you own in exile', { standalone: true }), plain('put that card into your hand', { standalone: true })], consumed: 1 };
}

function returnFirstCardNextEnd(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'delay') return null;
  const subject = { ref: 'event', role: 'subject' };
  const shape = { op: 'delay', when: { at: 'step', step: 'end', next: true },
    do: [{ op: 'move', what: subject, to: { zone: 'battlefield', controller: 'owner' }, guard: { cond: 'matches', object: subject, filter: { zone: 'graveyard' } } }] };
  if (!same(s, shape)) return null;
  const ev = st.trigger ?? [];
  if (ev.length !== 1 || ev[0]!.ev !== 'zoneChange' || (ev[0] as { from?: string; to?: string }).from !== 'battlefield' || (ev[0] as { to?: string }).to !== 'graveyard') return null;
  return { clauses: [plain("return the first card to the battlefield under its owner's control at the beginning of the next end step", { standalone: true })], consumed: 1 };
}

function returnOrExileThenReturnIfUnearth(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || s.else === undefined || s.else.length !== 1) return null;
  const back = s.else[0]!;
  if (back.op !== 'move') return null;
  const o = back.what;
  const shape = { op: 'if', cond: { cond: 'matches', object: o, filter: { keyword: 'unearth' } },
    then: [{ op: 'move', what: o, to: { zone: 'exile' }, as: 'excavated' }, { op: 'move', what: { ref: 'bound', name: 'excavated' }, to: { zone: 'hand' } }],
    else: [{ op: 'move', what: o, to: { zone: 'hand' } }] };
  if (!same(s, shape)) return null;
  const said = K.obj(o, st, 'object').text;
  return { clauses: [plain(`return ${said} to its owner's hand`, { standalone: true }), plain("if it has unearth, instead exile it, then return that card to its owner's hand", { standalone: true })], consumed: 1 };
}

function revealHandExileSameName(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'reveal' || b?.op !== 'move') return null;
  const who = a.who as PlayerRef;
  const o = ((b.what as { filter?: { sharesWith?: { with?: ObjRef } } }).filter?.sharesWith?.with);
  if (o === undefined) return null;
  const shape = [
    { op: 'reveal', who, what: { ref: 'each', filter: { zone: 'hand', owner: who } } },
    { op: 'move', what: { ref: 'each', filter: { zone: 'hand', owner: who, sharesWith: { with: o, quality: 'name' } } }, to: { zone: 'exile' } },
  ];
  if (!same([a, b], shape)) return null;
  const player = K.player(who, st, 'subject').text;
  const said = K.obj(o, st, 'object').text;
  return { clauses: [plain(`${player} reveals their hand and exiles all cards from it with the same name as ${said === 'it' ? 'that creature' : said}`, { standalone: true })], consumed: 2 };
}

export function foldEdhF7(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return preventCombatByObjAndWhatItBlocks(list, i, st) ?? mayFetchEldraziOutsideOrExile(list, i) ?? returnFirstCardNextEnd(list, i, st) ?? returnOrExileThenReturnIfUnearth(list, i, st) ?? revealHandExileSameName(list, i, st);
}
