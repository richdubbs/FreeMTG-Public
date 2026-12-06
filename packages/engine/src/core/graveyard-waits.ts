/**
 * Why a card in a player's own graveyard that has a way to be cast or used from there (flashback, escape, retrace, jump-start, disturb, unearth, embalm, an
 * effect's permission: CR 601.3, 602.2, 702.34a) is not offered right now: a sorcery-speed cast during combat (CR 307.1), an ability "only as a sorcery"
 * (CR 602.5d), a cost that can't be paid. Read only (the board's graveyard viewer shows the reason under the card). A card with no such way is left out: its
 * denials only say that nothing lets it be cast from there.
 */
import { activationDenial } from '../actions/activate';
import { adventurerOf, castCheck, castMethods } from '../actions/cast';
import { activatedAbilities, activatesFrom } from '../rules/abilities';
import { readingStable } from '../rules/characteristics';
import { sorceryTiming } from '../rules/timing';
import type { ObjectId, PlayerId } from '../types/ids';
import type { GameState } from '../types/state';
import { listLegalActions } from './legal';
import { foretoldTurn } from './special/foretell';
import { plottedTurn } from './special/plot';

/** Denials that only say the card has no way to be cast from its zone (CR 601.3), not why an existing way waits. */
const NO_WAY = (rules: readonly string[], message: string): boolean => rules.includes('CR 601.3e') || /^Unknown way to cast/.test(message)
  || /^You can only cast cards from your hand unless/.test(message) || message === "You can't cast that card.";

export function graveyardWaits(view: Omit<GameState, 'rng' | 'suspended' | 'seed' | 'turnActions'>, player: PlayerId): Map<ObjectId, string> {
  const s = view as GameState;
  const out = new Map<ObjectId, string>();
  const ids = s.zones.graveyard[player] ?? [];
  if (ids.length === 0) return out;
  return readingStable(s, () => {
    const offered = new Set(listLegalActions(s, player).flatMap((a) => (a.object !== undefined ? [a.object] : [])));
    for (const id of ids) {
      const o = s.objects[id];
      const def = o && s.defs[o.defId];
      if (!o || !def || o.kind !== 'card' || offered.has(id)) continue;
      let why = castWait(s, player, id, def.faces.length);
      if (why === undefined) {
        for (const info of activatedAbilities(s, o)) {
          if (info.def.isMana === true || !activatesFrom(info.def, 'graveyard')) continue;
          const d = activationDenial(s, player, o, info);
          if (d) {
            why = d.message;
            break;
          }
        }
      }
      if (why !== undefined) out.set(id, why);
    }
    return out;
  });
}

/** The first reason one of the ways to cast card `id` from where it is can't be used now, skipping the denials that only say there is no such way. */
function castWait(s: GameState, player: PlayerId, id: ObjectId, faces: number): string | undefined {
  for (let face = 0; face < faces; face++) {
    for (const method of [undefined, ...castMethods(s, id, face, player)]) {
      const r = castCheck(s, player, id, face, method);
      if ('denial' in r && !NO_WAY(r.denial.rules, r.denial.message)) return r.denial.message;
    }
  }
  return undefined;
}

/**
 * Why a card in exile that `player` may cast from there is not offered right now: foretold or plotted this turn (CR 702.143a, 702.170d: "on a later turn"), a
 * plotted card outside its owner's main phase with an empty stack (CR 702.170d), a card on an adventure or one an effect lets the player play whose timing or
 * cost doesn't allow it now (CR 716.3d, 601.3, 601.2h). Read only (the board's exile viewer shows the reason under the card). A card with no way to be cast
 * from exile is left out.
 */
export function exileWaits(view: Omit<GameState, 'rng' | 'suspended' | 'seed' | 'turnActions'>, player: PlayerId): Map<ObjectId, string> {
  const s = view as GameState;
  const out = new Map<ObjectId, string>();
  const ids = s.zones.exile.filter((id) => {
    const o = s.objects[id];
    return o !== undefined && o.kind === 'card' && (o.owner === player || (o.chosen?.onAdventure === true && adventurerOf(o) === player));
  });
  if (ids.length === 0) return out;
  return readingStable(s, () => {
    const offered = new Set(listLegalActions(s, player).flatMap((a) => (a.object !== undefined ? [a.object] : [])));
    for (const id of ids) {
      const o = s.objects[id]!;
      const def = s.defs[o.defId];
      if (!def || offered.has(id)) continue;
      const foretold = o.owner === player ? foretoldTurn(o) : undefined;
      const plotted = o.owner === player && !o.faceDown ? plottedTurn(o) : undefined;
      const why = foretold === s.turn.number ? 'It was foretold this turn: it can be cast on a later turn.'
        : plotted === s.turn.number ? 'It was plotted this turn: it can be cast on a later turn, during your main phase.'
        : plotted !== undefined ? sorceryTiming(s, player, 'cast a plotted card', 'CR 702.170d')?.message ?? castWait(s, player, id, def.faces.length)
        : castWait(s, player, id, def.faces.length);
      if (why !== undefined) out.set(id, why);
    }
    return out;
  });
}
