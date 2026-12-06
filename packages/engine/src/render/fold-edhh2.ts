/**
 * edh-h-2 (Commander group F; code edhh2): the folds of its templates (parser/templates/zz-cloud/edh-h-2.json), called from render/steps.ts#foldHere.
 *
 * `ownerPutsChosenThirdFromTop` (CR 401.4, 400.3, 608.2c; eff.edhh2.thatPlayer.puts.obj.theirLibrary.thirdFromTop; Lost Hours): "You choose a nonland card from it. That player puts
 * that card into their library third from the top.": the card you chose from a player's hand (RefInfo.handOwner, steps-flow.ts#chooseObjects) goes into its owner's library, third from
 * the top. Oracle says the move with the hand's owner as its subject; a card in a hand goes to its owner's library whoever puts it there (CR 400.3), so the move needs no performer and
 * the wording of before ("put it into its owner's library third from the top") stays a reading (family owner-puts-chosen-card-nth-from-top). Only a plain move of that card to exactly
 * that place, the hand's owner a target player.
 *
 * `loseAllButLife` (CR 119.3, 607.2d, 107.1b; eff.edhh2.you.loseAllBut.life; Soulgorger Orgg): "you lose all but 1 life": you lose your life total minus that number (nothing when you
 * have that much or less), and the source keeps the life actually lost under the link lifeLostEntering for "the life you lost when it entered". Only that exact step; the only wording
 * (a life loss with a link has no other renderer, render/steps-life.ts).
 *
 * `playerChoosesHandCardsOnTop` (CR 401.4, 400.3, 608.2d; eff.edhh2.player.chooses.handCards.putsOnTop.anyOrder; Stunted Growth): "Target player chooses three cards from their hand
 * and puts them on top of their library in any order.": a target player's choice of exactly that many cards of their own hand, then those cards put on top of that player's library in
 * the order that player chooses. The wording of before ("target player puts three cards from their hand on top of their library in any order", whatever the renderer says for the two
 * steps) stays a reading; the choice said first is the same choice (family player-chooses-hand-cards-puts-on-top).
 *
 * `ownerShufflesRevealsUntilNamed` (CR 701.24a, 701.20a, 400.7, 608.2c; eff.edhh2.selfOwner.shufflesIt.ifDoes.revealsUntilNamed.putsBf.restGraveyard; Mirror-Mad Phantasm): "~'s owner
 * shuffles it into their library. If that player does, they reveal cards from the top of that library until a card named N is revealed. The player puts that card onto the battlefield
 * and all other cards revealed this way into their graveyard.": the permanent goes into its owner's library, which is shuffled; only if it ended there (`did` with `which`: a move a replacement effect sent elsewhere is not one), its owner reveals cards from the
 * top until a card with that name, which enters under its owner's control, and the other revealed cards go to that player's graveyard. Only that exact shape; the only wording.
 */
import type { EffectStep } from '../types/ability';
import { acting, fragment, plain, within } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { cloneState, withVariants, type RenderState } from './state';
import { alt, numWord } from './text';

function ownerPutsChosenThirdFromTop(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i];
  if (m?.op !== 'move' || m.what.ref !== 'bound' || m.guard !== undefined || m.until !== undefined || m.link !== undefined || m.remember !== undefined || m.as !== undefined) return null;
  if (JSON.stringify(m.to) !== '{"zone":"library","position":{"nth":3}}') return null;
  const owner = st.info.get(`b:${m.what.name}`)?.handOwner;
  if (owner === undefined || !/^\{"ref":"target","id":"t\d+"\}$/.test(owner)) return null;
  const [apart, said] = withVariants<{ imp: string; sub: string }>(st, [
    // the instruction as without this fold
    (v) => {
      const cm = K.clause(m, v);
      return { imp: within(cm, 'you'), sub: fragment(cm) };
    },
    (v) => {
      const who = K.player(JSON.parse(owner) as never, cloneState(v), 'subject').text;
      const text = `${who} puts ${K.obj(m.what, v, 'object').text} into their library third from the top`;
      return { imp: text, sub: text };
    },
  ]);
  return { clauses: [acting('you', alt(apart!.imp, said!.imp), alt(apart!.sub, said!.sub))], consumed: 1 };
}

function loseAllButLife(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const l = list[i];
  if (l?.op !== 'loseLife' || l.link !== 'lifeLostEntering' || l.guard !== undefined || l.as !== undefined || l.radiation !== undefined || JSON.stringify(l.who) !== '{"ref":"you"}') return null;
  const a = l.amount;
  if (typeof a !== 'object' || a.q !== 'math' || a.op !== '-' || a.args.length !== 2 || JSON.stringify(a.args[0]) !== '{"q":"life","of":{"ref":"you"}}' || typeof a.args[1] !== 'number') return null;
  const text = `lose all but ${K.qty(a.args[1], st)} life`;
  return { clauses: [acting('you', text, `you ${text}`)], consumed: 1 };
}

function playerChoosesHandCardsOnTop(list: EffectStep[], i: number, st: RenderState, deps: FoldDeps): Folded | null {
  const c = list[i];
  const m = list[i + 1];
  if (c?.op !== 'chooseObjects' || m?.op !== 'move' || c.as === undefined || c.guard !== undefined || m.guard !== undefined || m.as !== undefined || m.until !== undefined) return null;
  if (c.who.ref !== 'target' || typeof c.min !== 'number' || c.min < 2 || c.max !== c.min || c.from.ref !== 'each') return null;
  if (Object.keys(c).filter((k) => (c as unknown as Record<string, unknown>)[k] !== undefined).sort().join(',') !== 'as,from,max,min,op,who') return null;
  if (JSON.stringify(c.from.filter) !== JSON.stringify({ zone: 'hand', owner: c.who })) return null;
  if (JSON.stringify(m.what) !== JSON.stringify({ ref: 'bound', name: c.as }) || JSON.stringify(m.to) !== JSON.stringify({ zone: 'library', position: 'top', order: 'chosen', owner: c.who })) return null;
  const probe = deps.foldAt(list, i, cloneState(st)); // (on a copy: a fold that does not apply leaves the state as it was)
  if (probe === null || probe.consumed !== 2 || probe.clauses.length !== 1) return null;
  const [before, said] = withVariants<Folded | string | null>(st, [
    (v) => deps.foldAt(list, i, v), // the two steps as without this fold
    (v) => `${K.player(c.who, v, 'subject').text} chooses ${numWord(c.min as number)} cards from their hand and puts them on top of their library in any order`,
  ]) as [Folded | null, string];
  const only = before?.clauses[0];
  if (before === null || before.consumed !== 2 || before.clauses.length !== 1 || only === undefined) return null;
  return { clauses: [{ ...only, imp: alt(only.imp, said), sub: alt(only.sub, said) }], consumed: 2 };
}

const OWNER = { ref: 'ownerOf', object: { ref: 'self' } };

function ownerShufflesRevealsUntilNamed(list: EffectStep[], i: number): Folded | null {
  const m = list[i];
  const sh = list[i + 1];
  const f = list[i + 2];
  if (m?.op !== 'move' || sh?.op !== 'shuffle' || f?.op !== 'if' || m.as === undefined || f.then.length !== 3) return null;
  const r = f.then[0]!;
  if (r.op !== 'revealUntil' || r.as === undefined || r.revealed === undefined || typeof r.filter.name !== 'string') return null;
  const want = [
    { op: 'move', what: { ref: 'self' }, to: { zone: 'library', owner: OWNER }, as: m.as },
    { op: 'shuffle', who: OWNER },
    { op: 'if', cond: { cond: 'did', step: m.as, which: {} }, then: [
      { op: 'revealUntil', who: OWNER, filter: { name: r.filter.name }, as: r.as, revealed: r.revealed },
      { op: 'move', what: { ref: 'bound', name: r.as }, to: { zone: 'battlefield', controller: 'owner' } },
      { op: 'move', what: { ref: 'each', filter: { is: { ref: 'bound', name: r.revealed }, not: { is: { ref: 'bound', name: r.as } }, zone: 'library' } }, to: { zone: 'graveyard' } },
    ] },
  ];
  if (JSON.stringify(sortKeys([m, sh, f])) !== JSON.stringify(sortKeys(want))) return null;
  const text = `~'s owner shuffles it into their library. If that player does, they reveal cards from the top of that library until a card named ${r.filter.name} is revealed. The player puts that card onto the battlefield and all other cards revealed this way into their graveyard`;
  return { clauses: [plain(text, { standalone: true })], consumed: 3 };
}

/** A copy with every object's keys sorted and undefined values dropped (two values are the same JSON whatever order their keys were written in). */
function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v === null || typeof v !== 'object') return v;
  const o = v as Record<string, unknown>;
  return Object.fromEntries(Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => [k, sortKeys(o[k])]));
}

/** What the folds of this round take from render/steps.ts (the renderer of the steps as without them; this file imports no value from render/fold.ts). */
export interface FoldDeps { foldAt: (list: EffectStep[], i: number, st: RenderState) => Folded | null }

export function foldEdhH2(list: EffectStep[], i: number, st: RenderState, deps: FoldDeps): Folded | null {
  return ownerPutsChosenThirdFromTop(list, i, st) ?? loseAllButLife(list, i, st) ?? playerChoosesHandCardsOnTop(list, i, st, deps) ?? ownerShufflesRevealsUntilNamed(list, i);
}
