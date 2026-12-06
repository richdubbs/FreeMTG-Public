/**
 * Day and night (CR 732.2b, 702.145e-f) and the older werewolves ("At the beginning of each upkeep, if a player cast two or more spells last turn,
 * transform"): at night, a second spell in the bot's own turn makes it day next turn and turns the night faces back over. The bot holds that spell when
 * its own night faces lose more by it than its opponents' do; one spell a turn still comes down.
 */
import { faceChars } from '@openmtg/engine';
import { controller, type Ctx } from './context';
import { cardValue } from './value';

const TWO_SPELLS = /if a player cast two or more spells last turn, transform/i;

/** The spells (not copies, CR 707.10) the player has cast this turn. */
function castThisTurn(ctx: Ctx, by: string): number {
  const turn = ctx.view.turn.number;
  return ctx.view.history.filter((e) => e.turn === turn && e.ev === 'cast' && e.facts['copy'] !== true && e.actor === by).length;
}

/** In the bot's own turn, one spell already cast: would a second one turn more of the bot's night faces back than its opponents'? */
export function keepsNight(ctx: Ctx): boolean {
  if (ctx.view.turn.activePlayer !== ctx.me) return false;
  // a nightbound face cares about the active player's spells at night (CR 732.2b); an older werewolf's back face about two spells by any one player
  if (castThisTurn(ctx, ctx.me) !== 1) return false;
  const daySoon = ctx.view.designations.dayNight === 'night';
  let net = 0;
  for (const id of ctx.view.zones.battlefield) {
    const o = ctx.view.objects[id];
    const def = o && ctx.view.defs[o.defId];
    if (!o || !def || o.face !== 1 || o.faceDown || def.faces.length !== 2) continue;
    const bound = daySoon && (ctx.chars(id)?.keywords ?? []).some((k) => k.keyword === 'nightbound');
    const older = TWO_SPELLS.test(def.faces[1]!.oracleText ?? '');
    if (!bound && !older) continue;
    const w = cardValue(faceChars(def, 1)) - cardValue(faceChars(def, 0));
    net += controller(ctx, id) === ctx.me ? w : -w;
  }
  return net > 0;
}
