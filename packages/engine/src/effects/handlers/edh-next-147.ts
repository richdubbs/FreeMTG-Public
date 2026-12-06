/**
 * edh-next-147 (must-finish round, group "other"): op handlers in a table of their own (design 5.2: `op:<op>` is a capability because it has a handler here AND a renderer).
 * Ops: putSticker (CR 123.3, 123.6; _____ Goblin: "you may put a name sticker on it"; edh-j-302: every kind of sticker, paying its ticket cost, CR 123.3c).
 */
import { charsOfObject } from '../../rules/characteristics';
import { performAction } from '../perform';
import { spendTickets } from '../../rules/counters';
import { nameWords, stickeredName, uniqueVowels } from '../../statics/stickers';
import type { ExecCtx, OpHandlers, StepResult } from '../api';
import type { PlayerSticker } from '../../types/state';
import type { PlayerId } from '../../types/ids';
import { STICKER_VOWELS_VAR } from '../eval';
import { resolveObjs, resolvePlayers } from '../refs';
import { did, NOTHING } from './zones-util';

export const EDH_N147_HANDLERS: OpHandlers = {
  /**
   * CR 123.3, 123.3a-b, 123.6b: the player chooses one of the name stickers they have access to (CR 123.2c) that is on no object they own, and puts it on the object: its
   * controller chooses after how many of the words of its name the sticker's words go (the beginning, after any number of words, CR 123.6b), and the new name is announced.
   * Nothing happens when the player does not own the object (CR 123.3b), it is no longer where the reference found it, or no sticker is left. The sticker's unique vowels
   * are kept for `{q:'stickerVowels'}` (CR 123.6e).
   */
  putSticker: (cx, step) => {
    cx.vars.set(STICKER_VOWELS_VAR, 0);
    const [p] = resolvePlayers(cx, step.who);
    const targets = resolveObjs(cx, step.on);
    if (p === undefined || targets.length !== 1) return NOTHING;
    return putStickerOn(cx, p, targets[0]!, step.sticker);
  },
  /**
   * CR 123.3, 123.3c (Roxi, Publicist to the Stars: "distribute up to two art stickers among one or two nonland permanents you own"): the player puts up to `max` stickers of the kind
   * one at a time, each on a permanent they choose among those the filter names that they own; they may stop at any time (up to). One sticker each, or two on one permanent, so never more
   * than two permanents for two stickers. Every sticker is put as `putSticker` puts it (a ticket cost is paid, CR 123.3c).
   */
  distributeStickers: (cx, step) => {
    const g = cx.g;
    cx.vars.set(STICKER_VOWELS_VAR, 0);
    const [p] = resolvePlayers(cx, step.who);
    if (p === undefined) return NOTHING;
    let n = 0;
    for (let i = 0; i < step.max; i++) {
      const have = g.player(p);
      const usedIds = new Set(Object.values(g.s.objects).filter((x) => x.owner === p).flatMap((x) => [...(x.nameStickers ?? []).map((st) => st.id), ...(x.kindStickers ?? []).map((st) => st.id)]));
      const tickets = have.counters.ticket ?? 0;
      if (!(have.stickers ?? []).some((st) => !usedIds.has(st.id) && (step.sticker === 'any' || (st.kind ?? 'name') === step.sticker) && (st.cost ?? 0) <= tickets)) break; // no sticker left to put (CR 123.3, 123.2c): nothing to ask
      const candidates = resolveObjs(cx, { ref: 'each', filter: step.among }).filter((h) => g.s.objects[h.id]?.owner === p);
      if (candidates.length === 0) break;
      const pick = g.choose({
        kind: 'chooseObjects', player: p, prompt: `Choose a permanent you own to put a${i === 0 ? '' : 'nother'} ${step.sticker} sticker on, or none to stop (${i + 1} of up to ${step.max}).`,
        options: candidates.map((h) => h.id), min: 0, max: 1, rules: ['CR 123.3'],
      }).ids;
      const chosen = candidates.find((h) => h.id === pick[0]);
      if (chosen === undefined) break;
      const r = putStickerOn(cx, p, chosen, step.sticker);
      if (r === NOTHING) break; // no sticker left to put (CR 123.3, 123.2c)
      n++;
    }
    return n > 0 ? did(n) : NOTHING;
  },
};

type ObjHandle = ReturnType<typeof resolveObjs>[number];

/** CR 123.3: the player `p` puts one sticker of the kind `wanted` on the object `h`; see `putSticker` above. */
function putStickerOn(cx: ExecCtx, p: PlayerId, h: ObjHandle, wanted: 'name' | 'art' | 'ability' | 'powerToughness' | 'any'): StepResult {
  {
    const g = cx.g;
    const step = { sticker: wanted };
    const o = g.s.objects[h.id];
    if (o === undefined || o.zone !== h.zone || o.kind === 'ability') return NOTHING;
    if (o.owner !== p) {
      g.log(`${g.player(p).name} can't put a sticker on ${g.nameOf(o.id)}, which they don't own.`, { rules: ['CR 123.3b'], level: 'info' });
      return NOTHING;
    }
    const player = g.player(p);
    // edh-j-302 (CR 123.3, 123.3a, 123.3c): a sticker the player has access to that is on no object they own, whose ticket cost they can pay; `sticker` names the kind ("a
    // power and toughness sticker") or any kind ("a sticker")
    const used = new Set(Object.values(g.s.objects).filter((x) => x.owner === p).flatMap((x) => [...(x.nameStickers ?? []).map((st) => st.id), ...(x.kindStickers ?? []).map((st) => st.id)]));
    const tickets = player.counters.ticket ?? 0;
    const free = (player.stickers ?? []).filter((st) => !used.has(st.id) && (step.sticker === 'any' || (st.kind ?? 'name') === step.sticker) && (st.cost ?? 0) <= tickets);
    if (free.length === 0) {
      g.log(`${player.name} has no sticker left to put on ${g.nameOf(o.id)}.`, { rules: ['CR 123.3', 'CR 123.3c', 'CR 123.2c'], level: 'info' });
      return NOTHING;
    }
    const label = (st: PlayerSticker): string => {
      const kind = st.kind ?? 'name';
      const cost = st.cost !== undefined && st.cost > 0 ? `, ticket cost ${st.cost}` : '';
      if (kind === 'name') return `${st.text} (name sticker, ${uniqueVowels(st.text)} unique vowel${uniqueVowels(st.text) === 1 ? '' : 's'}${cost})`;
      if (kind === 'powerToughness') return `${st.power ?? 0}/${st.toughness ?? 0} (power and toughness sticker${cost})`;
      return `${st.text} (${kind === 'art' ? 'art' : 'ability'} sticker${cost})`;
    };
    const pick = free.length === 1 ? [free[0]!.id] : g.choose({
      kind: 'chooseOption', player: p, prompt: `Choose a sticker to put on ${g.nameOf(o.id)}.`, min: 1, max: 1, rules: ['CR 123.3', 'CR 123.3a'],
      options: free.map((st) => ({ id: st.id, label: label(st) })),
    }).ids;
    const sticker = free.find((st) => st.id === pick[0]) ?? free[0]!;
    const kind = sticker.kind ?? 'name';
    const cost = sticker.cost ?? 0;
    if (cost > 0) { // CR 123.3c, 107.17a: the owner pays the ticket cost by removing that many ticket counters from themselves
      spendTickets(g, p, cost);
    }
    if (kind !== 'name') {
      o.kindStickers = [...(o.kindStickers ?? []), {
        id: sticker.id, kind, stamp: g.newTimestamp(),
        ...(kind === 'powerToughness' ? { power: sticker.power ?? 0, toughness: sticker.toughness ?? 0 } : {}),
        ...(kind === 'ability' ? { abilities: sticker.abilities ?? [] } : {}),
      }];
      performAction(g, { verb: 'putSticker', actor: p, objectId: o.id, sticker: kind }); // CR 123.3: "whenever you put an ability sticker on a creature"
      g.log(`${player.name} puts the ${kind === 'art' ? 'art' : kind === 'ability' ? 'ability' : 'power and toughness'} sticker "${label(sticker)}" on ${g.nameOf(o.id)}${cost > 0 ? ` and pays ${cost} ticket${cost === 1 ? '' : 's'}` : ''}.`, { rules: ['CR 123.3', 'CR 123.3c', kind === 'art' ? 'CR 123.9' : kind === 'ability' ? 'CR 123.7' : 'CR 123.8'], level: 'action' });
      return did(1);
    }
    const name = charsOfObject(g.s, o).name;
    const n = nameWords(name);
    const positions = Array.from({ length: n + 1 }, (_, at) => at);
    const chooser = o.zone === 'battlefield' || o.zone === 'stack' ? o.controller : o.owner;
    const at = positions.length === 1 ? 0 : Number(g.choose({
      kind: 'chooseOption', player: chooser, prompt: `Where in the name of ${name} does "${sticker.text}" go?`, min: 1, max: 1, rules: ['CR 123.6b'],
      options: positions.map((k) => ({ id: String(k), label: stickeredName(name, sticker.text, k) })),
    }).ids[0] ?? 0);
    o.nameStickers = [...(o.nameStickers ?? []), { id: sticker.id, text: sticker.text, at: Number.isInteger(at) && at >= 0 && at <= n ? at : 0 }];
    cx.vars.set(STICKER_VOWELS_VAR, uniqueVowels(sticker.text));
    performAction(g, { verb: 'putSticker', actor: p, objectId: o.id, sticker: 'name' }); // edh-j-9 (CR 123.3): "whenever you put a sticker on a permanent"
    g.log(`${player.name} puts the name sticker "${sticker.text}" on ${name}: it is now named ${charsOfObject(g.s, o).name}${cost > 0 ? `; they pay ${cost} ticket${cost === 1 ? '' : 's'}` : ''}.`, { rules: ['CR 123.3', 'CR 123.6', 'CR 123.6b'], level: 'action' });
    return did(1);
  }
}
