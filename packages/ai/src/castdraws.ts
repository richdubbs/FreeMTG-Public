/**
 * The bot's own "whenever you cast [or copy] a spell, draw a card" triggers (magecraft, Archmage Emeritus; CR 603.2, 707.10) count as draws of the spell
 * it casts: each such trigger draws once for the cast, and once more for each copy the spell makes when it also triggers on copies (a "copy target
 * instant or sorcery spell" such as Twincast, or storm's copies, CR 702.40a). With the spell's own draws, a cast that would leave the library too thin
 * (CR 121.4, 704.5b: drawing from an empty library loses the game) is not made.
 */
import { faceChars, type AbilityDef, type ObjectId } from '@openmtg/engine';
import { battlefield, safeToDraw, type Ctx } from './context';
import { ownDraws, possibleDraws, programOf, summarize } from './intent';
import { spellAbilityOf } from './source';

interface CastTrigger { types?: string[]; notTypes?: string[]; orCopy: boolean; draws: number }

/** The bot's permanents' cast triggers that make it draw (no condition, no choice). */
function drawTriggers(ctx: Ctx): CastTrigger[] {
  const out: CastTrigger[] = [];
  for (const id of battlefield(ctx, ctx.me)) {
    for (const ab of ctx.chars(id)?.abilities ?? []) {
      const a = ab.def as AbilityDef;
      if (a.kind !== 'triggered' || (a as { interveningIf?: unknown }).interveningIf !== undefined || (a as { optional?: boolean }).optional === true) continue;
      const on = a.trigger.on as readonly { ev: string; player?: string; spell?: { types?: string[]; notTypes?: string[] }; orCopy?: boolean }[];
      const cast = on.find((e) => e.ev === 'cast' && e.player === 'you');
      if (!cast) continue;
      const draws = ownDraws(summarize(a.effect));
      if (draws > 0) out.push({ types: cast.spell?.types, notTypes: cast.spell?.notTypes, orCopy: cast.orCopy === true, draws });
    }
  }
  return out;
}

const fits = (types: readonly string[], t: CastTrigger): boolean =>
  (!t.types || t.types.length === 0 || types.some((x) => t.types!.includes(x))) && !(t.notTypes ?? []).some((x) => types.includes(x));

/** The copies casting `card` makes of a spell of the same kinds: one for a "copy target spell", storm's count for a storm spell. */
function copiesMade(ctx: Ctx, card: ObjectId, face: number): number {
  const def = ctx.view.defs[ctx.view.objects[card]?.defId ?? ''];
  const abilities = def?.faces[face]?.abilities ?? [];
  if (abilities.some((a) => a.kind === 'keyword' && (a as { keyword?: string }).keyword === 'storm')) {
    return ctx.state.players.reduce((n, p) => n + (p.turnStats?.spellsCast ?? 0), 0);
  }
  const ab = spellAbilityOf(def, face);
  return ab !== undefined && ab.kind !== 'manual' && summarize(programOf(ab)).uses.some((u) => u.kind === 'copySpell') ? 1 : 0;
}

/** Whether casting `card` (face `face`) would draw the bot's library down past the safety margin, its cast triggers included. */
export function castDecksSelf(ctx: Ctx, card: ObjectId, face: number): boolean {
  const triggers = drawTriggers(ctx);
  if (triggers.length === 0) return false;
  const def = ctx.view.defs[ctx.view.objects[card]?.defId ?? ''];
  if (!def) return false;
  const types = faceChars(def, face).types;
  const copies = copiesMade(ctx, card, face);
  let draws = 0;
  for (const t of triggers) {
    if (fits(types, t)) draws += t.draws; // the cast
    // the copies are of an instant or sorcery spell (the copied spell, or the storm spell itself)
    if (t.orCopy && copies > 0 && fits(['Instant', 'Sorcery'], t)) draws += t.draws * copies;
  }
  if (draws === 0) return false;
  const ab = spellAbilityOf(def, face);
  const own = ab !== undefined && ab.kind !== 'manual' ? possibleDraws(summarize(programOf(ab))) : 0;
  return !safeToDraw(ctx, draws + own);
}
