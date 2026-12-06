/**
 * edh-j-367 (CR 611.3a, 613.7, 400.7; Titania's Song): a static ability's continuous effect marked `lingers` keeps applying until end of turn after its source left
 * the battlefield. The effect is stored as a lasting record of the controller the source had as it left, with the effect itself unchanged (its affected set is
 * still judged as the layers are applied, so a permanent that enters later is affected too).
 */
import type { Game } from './game';
import type { LastKnown } from '../types/state';
import type { ObjectId } from '../types/ids';

/** The source of a static ability left the battlefield: store each lingering effect of the abilities it had (`known.chars`, its last known information). */
export function startLingeringStatics(g: Game, id: ObjectId, known: LastKnown): void {
  const chars = known.chars;
  if (!chars || known.object.phasedOut) return;
  for (const a of chars.abilities) {
    const d = a.def;
    if (d.kind !== 'static' || d.condition !== undefined || d.otherwise !== undefined) continue;
    if ((d.zone ?? ['battlefield']).some((z) => z !== 'battlefield')) continue;
    for (const e of d.effects) {
      if (e.s !== 'continuous' || e.lingers?.d !== 'endOfTurn' || e.when !== undefined) continue;
      const { lingers: _l, ...rest } = e;
      const name = g.nameOf(id);
      g.s.continuousEffects.push({
        id: g.newEffectId(),
        source: null,
        sourceName: name,
        controller: chars.controller,
        timestamp: a.grantedAt !== undefined && a.grantedAt > known.object.timestamp ? a.grantedAt : known.object.timestamp, // CR 613.7a: the effect keeps the timestamp its static ability had, not a new one
        startedTurn: g.s.turn.number,
        duration: { d: 'endOfTurn' },
        effect: rest,
      });
      g.log(`${name}'s effect continues until end of turn`, { rules: ['CR 611.3a'], level: 'info' });
    }
  }
}
