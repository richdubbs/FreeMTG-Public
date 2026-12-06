/**
 * CMD2 (commander batch): cast triggers of the spell itself, "When you cast this spell, ..." (CR 113.6k, 601.2i, 603.2). Such an ability functions on the
 * stack: triggers/collect.ts collects the triggered abilities of spells whose `zone` includes 'stack' (the storm keyword's expansion, CR 702.40a, already
 * plays this way). `lower/trigger-zone.ts#offBattlefield` reads the zone (['stack']) and keeps the ability manual; this module says when it may be automated
 * instead, the way FAST5 T37 automates "When you cycle ~" (lower/ability.ts#triggered then requires the whole effect to be understood and no intervening "if").
 * Kept apart from trigger-zone.ts (owned by the graveyard-zone work, CR 113.6m) so that the two changes do not touch the same lines. Pure.
 */
import type { TriggerDef, ZoneName } from '../../types/ability';
import { castSelfAndBattlefieldEvents } from './trigger-zone';

// CMD2's reading of the text, kept for the other rounds that read a self trigger's text with it (p2-trigger-events-2's selfOffAndOnBattlefield, unmerged): copying
// or countering the spell and the mana spent to cast it are safe; any other mention of the spell, or a pronoun that may name it, is not
// Standard round 3, r3-trig: the end of the words is "not followed by a word character", not `\b`: "~" is no word character, so `\b` after it never matched
const CAST_SELF_SAFE = /\b(?:copy|counter) (?:it|~|this spell)(?![\w'~])|\bspent to cast (?:it|~|this spell)(?![\w'~])/gi;
const CAST_SELF_MENTION = /~|\b(?:it|its|itself|it's|this spell|this creature|this card|this permanent)\b/i;
/** Text outside quoted abilities: a granted ability functions on the object that gets it, not on this one (CR 113.6, 113.1c). */
const unquoted = (text: string): string => text.replace(/["“][^"”]*["”]/g, ' ');
/** CMD2's text test: does `rest` name the spell itself only to copy or counter it or to read the mana spent to cast it? */
export const castSelfTextSafe = (rest: string): boolean => !CAST_SELF_MENTION.test(unquoted(rest).replace(CAST_SELF_SAFE, ' '));

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const NESTED_ABILITY_KINDS: ReadonlySet<string> = new Set(['activated', 'triggered', 'static', 'keyword', 'mana', 'loyalty', 'chapter', 'manual']);

/**
 * p2-c-cast-zone-1 (CR 113.6k, 400.7, 707.10, 701.6a, 601.2h): does the lowered effect of a cast trigger name the spell itself only where that is read correctly from
 * the stack, where the ability functions: as what a `copy` or `counter` step acts on (the copy is of the spell, or of what it last was; countering it). The mana
 * spent to cast it (`{q:'manaSpent'}`) and how it was cast (`{cond:'wasCast'}`, "if it was kicked") name no object and read this spell. Any other `{ref:'self'}`,
 * `{ref:'event', role:'spell'}` (the cast event's spell is this spell) or `self` filter (the spell may have resolved into a permanent, a new object, by the time a later instruction would act on it) keeps the ability manual.
 * Replaces CMD2's reading of the text, which also refused every "it" ("search your library for a land card, put it onto the battlefield").
 */
export function castSelfProgramSafe(program: unknown): boolean {
  let safe = true;
  const walk = (v: unknown, parent: Rec | null, key: string | null): void => {
    if (!safe) return;
    if (Array.isArray(v)) { for (const x of v) walk(x, parent, key); return; }
    if (!isRec(v)) return;
    // an ability inside the effect (a token's "Sacrifice this creature: Add {C}.", a granted ability) names its own object as `self`, not this spell (CR 113.1c, 113.6)
    if (parent !== null && typeof v['kind'] === 'string' && NESTED_ABILITY_KINDS.has(v['kind'])) return;
    // the cast event's spell is this spell too ("return it to your hand": `{ref:'event', role:'spell'}`), as is the object itself (`{ref:'self'}`)
    // edh-next-50: the mana spent to cast the event's spell (this spell) names no object it acts on
    if (key === 'of' && parent !== null && parent['q'] === 'spellManaSpent' && v['ref'] === 'event' && v['role'] === 'spell') return;
    if (v['ref'] === 'self' || (v['ref'] === 'event' && v['role'] === 'spell')) {
      // a copy of the spell on the stack (not a token made from it: Osgood, Operation Double stays manual) or countering it
      // edh-next-97 (CR 707.2, 111.1, 603.7c; Osgood, Operation Double): or a token that is a copy of it, made as the ability resolves while the spell is still on the stack (or, if it was countered, from its last known information)
      const allowed = key === 'what' && parent !== null && ((parent['op'] === 'copy' && (parent['result'] === 'spell' || parent['result'] === 'token')) || parent['op'] === 'counter');
      // edh-e-128 (CR 614.1c, 113.6k; Gluttonous Hellkite): the counters the permanent this spell becomes enters with (`putCounters.intoSpell`, recorded on the spell on the stack)
      const entersWith = key === 'on' && v['ref'] === 'self' && parent !== null && parent['op'] === 'putCounters' && parent['intoSpell'] === true;
      // edh-b-19 (CR 400.7a, 611.2c, 613.1f; Thief of Existence: "If you do, ~ gains \"When this creature leaves the battlefield, ...\""): the object a lasting effect that changes
      // characteristics affects (`affects` of a `continuous` effect of an `effect` step): the effect fixes the spell on the stack as it begins, and the engine carries it to the
      // permanent the spell becomes (statics/spell-carry.ts, core/move-parts/spell-effects.ts); if the spell has left the stack, nothing is affected
      // (only an effect that adds abilities and does nothing else, layer 6 `add`: the form the card prints and the scenarios play; any other change of the spell stays manual)
      const addsOnly = (m: unknown): boolean => isRec(m) && m['layer'] === 6 && Array.isArray(m['add']) && Object.keys(m).every((k) => k === 'layer' || k === 'add');
      const gains = key === 'affects' && v['ref'] === 'self' && Object.keys(v).length === 1 && parent !== null && parent['s'] === 'continuous' && Array.isArray(parent['mods']) && parent['mods'].length > 0 && parent['mods'].every(addsOnly);
      // edh-j-164 (CR 601.2i, 400.7, 702.62a; Rory Williams: "exile it with three time counters on it"): the spell on the stack is moved to exile; it is the object the step moves, and what
      // follows reads the exiled card by its name (`as`), never the spell
      const exiles = key === 'what' && v['ref'] === 'event' && parent !== null && parent['op'] === 'move' && isRec(parent['to']) && parent['to']['zone'] === 'exile' && typeof parent['as'] === 'string';
      if (!allowed && !entersWith && !gains && !exiles) safe = false;
      return;
    }
    // edhe32 (CR 601.2i, 400.7; Show of Confidence): a count of the spells cast this turn "other than" this one (`spell: { not: { self: true } }` of a cast event's history, edh-cast-12's reading):
    // on the stack the ability's source IS this spell, which the history leaves out; it names no object the ability acts on
    if (v['ev'] === 'cast' && isRec(v['spell']) && isRec(v['spell']['not']) && Object.keys(v['spell']['not']).length === 1 && v['spell']['not']['self'] === true) {
      const { not: _not, ...spellRest } = v['spell'];
      walk({ ...v, spell: spellRest }, parent, key);
      return;
    }
    if (v['self'] === true || Object.keys(v).some((k) => k.startsWith('$'))) { safe = false; return; }
    for (const [k, x] of Object.entries(v)) walk(x, v, k);
  };
  walk(program, null, null);
  return safe;
}

/**
 * Is this the cast trigger of the spell itself in a form this parser automates: the one cast event by "you" ("When you cast this spell", optionally with a
 * "while" condition of the event)? `away` is what `offBattlefield` said about the trigger (the cast trigger of ~ functions on the stack: `zone` ['stack']). The
 * effect is judged once lowered (castSelfProgramSafe, p2-c-cast-zone-1), by lower/ability.ts#triggered's whole-effect check.
 */
export function castSelfAutomated(trigger: TriggerDef, away: { zone: ZoneName[]; castSelfAndBattlefield?: true } | null, _rest?: string): boolean {
  // edh-perms-13 (CR 113.6k; Cityscape Leveler): the cast event of the spell itself beside events of the permanent that happen on the battlefield only, under the same terms
  if (away?.castSelfAndBattlefield === true) {
    const both = castSelfAndBattlefieldEvents(trigger);
    if (both === null || trigger.batch === true || trigger.first !== undefined || trigger.while !== undefined) return false;
    const p = both.cast;
    if (p.ev !== 'cast' || p.player !== 'you' || p.spell === undefined || Object.entries(p.spell).some(([k, v]) => v !== undefined && k !== 'self')) return false;
    return !(p.orCopy === true || p.nth !== undefined || p.nthMatching !== undefined || p.via !== undefined);
  }
  if (away === null || away.zone.length !== 1 || away.zone[0] !== 'stack') return false;
  const [p] = trigger.on;
  if (trigger.on.length !== 1 || p === undefined || p.ev !== 'cast' || trigger.batch === true || trigger.first !== undefined || p.player !== 'you') return false;
  // edh-j-164 (CR 601.2a; Rory Williams): the spell itself cast from anywhere other than exile (`not: { castFrom: 'exile' }`)
  const notExile = isRec(p.spell?.not) && Object.keys(p.spell.not).length === 1 && p.spell.not['castFrom'] === 'exile';
  if (p.spell?.self !== true || Object.entries(p.spell).some(([k, v]) => v !== undefined && k !== 'self' && !(k === 'not' && notExile))) return false;
  return !(p.orCopy === true || p.nth !== undefined || p.nthMatching !== undefined || p.via !== undefined);
}
